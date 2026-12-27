import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { MemoryStore } from '../src/store.js';
import { createPendingStore, PENDING_ID_RE } from '../src/pending.js';
import { createSkillLibrary } from '../src/skills.js';
import { createSettingsStore } from '../src/settings.js';
import { cleanNodeLabel } from '../src/graph.js';
import { createWebApi, isLoopbackRequest, buildRoutes, registerWebPanel } from '../src/web.js';
import {
  count as countSuggestions,
  drop as dropSuggestion,
  enqueue,
  list as listSuggestions,
  take as takeSuggestion,
} from '../src/suggestions.js';

function fixture(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-'));
  const store = new MemoryStore({ dir, ...opts });
  const pending = createPendingStore(path.join(dir, 'pending'));
  return { dir, store, pending, api: createWebApi({ store, pending }) };
}

function fakeRequest(overrides = {}) {
  return {
    socket: { remoteAddress: '127.0.0.1' },
    headers: { host: '127.0.0.1:9072', ...(overrides.headers ?? {}) },
    ...overrides,
  };
}

test('state 返回两库条目、用量与空 pending', () => {
  const { store, api } = fixture();
  store.add('memory', 'Repo lives at E:\\dsh\\work');
  store.add('user', 'User prefers concise replies');

  const state = api.state();
  assert.equal(state.ok, true);
  assert.deepEqual(state.targets.memory.entries, ['Repo lives at E:\\dsh\\work']);
  assert.deepEqual(state.targets.user.entries, ['User prefers concise replies']);
  assert.equal(state.targets.memory.used, 'Repo lives at E:\\dsh\\work'.length);
  assert.match(state.targets.user.usage, /^\d+% — \d+\/1,375 chars$/);
  assert.deepEqual(state.pending, []);
});

test('write 支持 add / patch / remove，并回带最新 state', () => {
  const { store, api } = fixture();

  const added = api.write({ target: 'memory', action: 'add', content: 'alpha beta' });
  assert.equal(added.ok, true);
  assert.deepEqual(added.state.targets.memory.entries, ['alpha beta']);

  const patched = api.write({ target: 'memory', action: 'patch', old_text: 'beta', content: 'gamma' });
  assert.equal(patched.ok, true);
  assert.deepEqual(store.entries('memory'), ['alpha gamma']);

  const removed = api.write({ target: 'memory', action: 'remove', old_text: 'alpha gamma' });
  assert.equal(removed.ok, true);
  assert.deepEqual(store.entries('memory'), []);
});

test('write 的非法输入返回 ok:false 且不动数据', () => {
  const { store, api } = fixture();
  store.add('memory', 'keep me');

  assert.equal(api.write({ target: 'memory', action: 'add', content: '   ' }).ok, false);
  assert.equal(api.write({ target: 'memory', action: 'patch', old_text: 'keep' }).ok, false);
  assert.equal(api.write({ target: 'memory', action: 'remove' }).ok, false);
  assert.equal(api.write({ target: 'memory', action: 'frobnicate' }).ok, false);
  assert.equal(api.write({ target: 'nope', action: 'add', content: 'x' }).ok, false);
  assert.deepEqual(store.entries('memory'), ['keep me']);
});

test('pending：批准后按 pin 的条目重放，记录被删掉', () => {
  const { store, pending, api } = fixture();
  store.add('user', 'User prefers long answers');

  const record = {
    target: 'user',
    action: 'patch',
    old_text: 'long answers',
    content: 'concise replies',
    matched_entry: 'User prefers long answers',
  };
  const { id, record: saved } = pending.save(record);
  assert.equal(api.pendingDecision({ id, decision: 'apply' }).ok, true);
  assert.deepEqual(store.entries('user'), ['User prefers concise replies']);
  assert.equal(pending.list().length, 0);
  assert.ok(PENDING_ID_RE.test(saved.id));
});

test('state：pin 的条目已变 → pending 条目带 stale 标记，面板据此只允许丢弃', () => {
  const { store, pending, api } = fixture();
  store.add('user', 'User prefers long answers');
  const { id } = pending.save({
    target: 'user',
    action: 'remove',
    old_text: 'User prefers long answers',
    matched_entry: 'User prefers long answers',
  });
  assert.equal(api.state().pending[0].stale, false, 'fresh 记录不该被判 stale');
  store.patch('user', 'long answers', 'short answers');
  const staleItem = api.state().pending.find((item) => item.id === id);
  assert.equal(staleItem.stale, true);
  assert.match(String(staleItem.stale_reason), /long answers/);
});

test('pending：条目在提案后被改过 → stale 拒绝，记录保留', () => {
  const { store, pending, api } = fixture();
  store.add('user', 'User prefers long answers');
  const { id } = pending.save({
    target: 'user',
    action: 'remove',
    old_text: 'User prefers long answers',
    matched_entry: 'User prefers long answers',
  });
  // 提案之后主会话又改了这条
  store.patch('user', 'long answers', 'short answers');

  const result = api.pendingDecision({ id, decision: 'apply' });
  assert.equal(result.ok, false);
  assert.match(String(result.error), /stale|no longer/i);
  assert.deepEqual(store.entries('user'), ['User prefers short answers']);
  assert.equal(pending.list().length, 1);

  // discard 可以清掉它
  assert.equal(api.pendingDecision({ id, decision: 'discard' }).ok, true);
  assert.equal(pending.list().length, 0);
});

test('pending：缺 pin 的旧记录拒绝执行（fail-closed）', () => {
  const { store, pending, api } = fixture();
  store.add('memory', 'keep me');
  const { id } = pending.save({ target: 'memory', action: 'remove', old_text: 'keep me' });

  const result = api.pendingDecision({ id, decision: 'apply' });
  assert.equal(result.ok, false);
  assert.match(String(result.error), /predates entry pinning/i);
  assert.deepEqual(store.entries('memory'), ['keep me']);
});

test('未知 pending id 返回错误', () => {
  const { api } = fixture();
  assert.equal(api.pendingDecision({ id: 'nothere', decision: 'apply' }).ok, false);
});

test('isLoopbackRequest：回环放行，转发头/跨站/非回环地址拒绝', () => {
  assert.equal(isLoopbackRequest(fakeRequest()), true);
  assert.equal(isLoopbackRequest(fakeRequest({ socket: { remoteAddress: '::1' } })), true);
  assert.equal(isLoopbackRequest(fakeRequest({ socket: { remoteAddress: '10.0.0.5' } })), false);
  assert.equal(isLoopbackRequest(fakeRequest({ headers: { host: '127.0.0.1:9072', 'x-forwarded-for': '1.2.3.4' } })), false);
  assert.equal(isLoopbackRequest(fakeRequest({ headers: { host: 'evil.example', origin: 'http://evil.example' } })), false);
  assert.equal(
    isLoopbackRequest(fakeRequest({ headers: { host: '127.0.0.1:9072', 'sec-fetch-site': 'cross-site' } })),
    false,
  );
  assert.equal(
    isLoopbackRequest(fakeRequest({ headers: { host: '127.0.0.1:9072', origin: 'http://127.0.0.1:9072' } })),
    true,
  );
});

function fakeResponse() {
  return {
    statusCode: undefined,
    headers: undefined,
    body: '',
    writeHead(status, responseHeaders) {
      this.statusCode = status;
      this.headers = responseHeaders;
    },
    end(body) {
      this.body = body;
    },
  };
}

function rawRequest({ method = 'GET', headers = {}, body = '' } = {}) {
  return {
    method,
    socket: { remoteAddress: '127.0.0.1' },
    headers: { host: '127.0.0.1:9072', ...headers },
    async *[Symbol.asyncIterator]() {
      if (body) yield Buffer.from(body);
    },
  };
}

async function callRoute(route, request) {
  const res = fakeResponse();
  await route.handler(request, res);
  return { res, payload: res.body ? JSON.parse(res.body) : null };
}

function postRoute(api, name) {
  const route = buildRoutes(api).find((item) => item.path === `/api/dsh-memory-notes/${name}`);
  assert.ok(route, `route ${name} exists`);
  return route;
}

test('POST 缺 content-type → 415', async () => {
  const { api } = fixture();
  const { res, payload } = await callRoute(
    postRoute(api, 'write'),
    rawRequest({
      method: 'POST',
      body: JSON.stringify({ target: 'memory', action: 'add', content: 'x' }),
    }),
  );
  assert.equal(res.statusCode, 415);
  assert.equal(payload.ok, false);
  assert.match(payload.error, /content-type/);
});

test('POST text/plain → 415', async () => {
  const { api } = fixture();
  const { res, payload } = await callRoute(
    postRoute(api, 'write'),
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ target: 'memory', action: 'add', content: 'x' }),
    }),
  );
  assert.equal(res.statusCode, 415);
  assert.equal(payload.ok, false);
});

test('POST application/json; charset=utf-8 正常写入', async () => {
  const { store, api } = fixture();
  const { res, payload } = await callRoute(
    postRoute(api, 'write'),
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'Application/JSON; charset=utf-8' },
      body: JSON.stringify({ target: 'memory', action: 'add', content: 'hello' }),
    }),
  );
  assert.equal(res.statusCode, 200);
  assert.equal(payload.ok, true);
  assert.deepEqual(store.entries('memory'), ['hello']);
});

test('registerWebPanel 通过 ctx.effect 注册路由，dispose 时调用每个 disposer', () => {
  const { store, pending } = fixture();
  const registered = [];
  const disposed = [];
  let effectLabel;
  let cleanup;

  const webCtx = {
    webServer: {
      register(route) {
        registered.push(route);
        return () => disposed.push(route.path);
      },
    },
    connection: { requestRejection: () => undefined },
    effect(fn, label) {
      effectLabel = label;
      cleanup = fn();
      return cleanup;
    },
  };

  const ctx = {
    inject(services, callback) {
      assert.deepEqual(services, ['webServer', 'connection']);
      callback(webCtx);
    },
  };

  registerWebPanel(ctx, { store, pending });
  assert.match(String(effectLabel), /web routes/);
  assert.equal(registered.length, 23);
  assert.equal(disposed.length, 0);

  cleanup();
  assert.deepEqual(disposed.sort(), [
    '/api/dsh-memory-notes/engine',
    '/api/dsh-memory-notes/gateway',
    '/api/dsh-memory-notes/graph',
    '/api/dsh-memory-notes/heartbeat',
    '/api/dsh-memory-notes/import',
    '/api/dsh-memory-notes/pending',
    '/api/dsh-memory-notes/pin',
    '/api/dsh-memory-notes/schedules',
    '/api/dsh-memory-notes/schedules/delete',
    '/api/dsh-memory-notes/schedules/pick',
    '/api/dsh-memory-notes/schedules/run',
    '/api/dsh-memory-notes/schedules/runs',
    '/api/dsh-memory-notes/schedules/save',
    '/api/dsh-memory-notes/schedules/stop',
    '/api/dsh-memory-notes/search',
    '/api/dsh-memory-notes/settings',
    '/api/dsh-memory-notes/skills',
    '/api/dsh-memory-notes/soul',
    '/api/dsh-memory-notes/state',
    '/api/dsh-memory-notes/suggestions',
    '/api/dsh-memory-notes/sync',
    '/api/dsh-memory-notes/turns',
    '/api/dsh-memory-notes/write',
  ]);
});

function suggestionFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-suggestions-'));
  const store = new MemoryStore({ dir });
  const pending = createPendingStore(path.join(dir, 'pending'));
  const suggestions = {
    enqueue: (record) => enqueue(dir, record),
    list: () => listSuggestions(dir),
    take: (id) => takeSuggestion(dir, id),
    drop: (id) => dropSuggestion(dir, id),
    count: () => countSuggestions(dir),
  };
  const api = createWebApi({
    store,
    pending,
    suggestions,
    review: () => ({ due: true, turns_since: 3, interval: 10, mode: 'suggest' }),
  });
  return { dir, store, pending, suggestions, api };
}

test('state 带 suggestions（最近 20）与 review 状态', () => {
  const { api, dir } = suggestionFixture();
  enqueue(dir, { target: 'memory', text: 'queued fact', source: 'review' });
  const state = api.state();
  assert.equal(state.ok, true);
  assert.equal(state.suggestions.length, 1);
  assert.equal(state.suggestions[0].text, 'queued fact');
  assert.equal(state.suggestions[0].target, 'memory');
  assert.deepEqual(state.review, { due: true, turns_since: 3, interval: 10, mode: 'suggest' });
});

test('suggestions accept：写入对应 store 后删除建议', () => {
  const { api, store, dir } = suggestionFixture();
  const { record } = enqueue(dir, { target: 'user', text: 'prefers concise replies', source: 'review' });
  const res = api.suggestionsDecision({ id: record.id, decision: 'accept' });
  assert.equal(res.ok, true);
  assert.equal(res.accepted_suggestion, record.id);
  assert.deepEqual(store.entries('user'), ['prefers concise replies']);
  assert.equal(res.state.suggestions.length, 0);
  assert.equal(countSuggestions(dir), 0);
});

test('suggestions discard：只删建议，不写存储', () => {
  const { api, store, dir } = suggestionFixture();
  const { record } = enqueue(dir, { target: 'memory', text: 'do not keep', source: 'review' });
  const res = api.suggestionsDecision({ id: record.id, decision: 'discard' });
  assert.equal(res.ok, true);
  assert.equal(res.discarded_suggestion, record.id);
  assert.deepEqual(store.entries('memory'), []);
  assert.equal(countSuggestions(dir), 0);
});

test('suggestions accept 失败（内容含 §）时保留建议', () => {
  const { api, store, dir } = suggestionFixture();
  const { record } = enqueue(dir, { target: 'memory', text: 'bad\n§\nentry', source: 'review' });
  const res = api.suggestionsDecision({ id: record.id, decision: 'accept' });
  assert.equal(res.ok, false);
  assert.match(String(res.error), /§/);
  assert.deepEqual(store.entries('memory'), []);
  assert.equal(countSuggestions(dir), 1);
});

test('suggestions 未知 id / 非法 decision 返回 ok:false', () => {
  const { api, dir } = suggestionFixture();
  assert.equal(api.suggestionsDecision({ id: 'missing', decision: 'accept' }).ok, false);
  const { record } = enqueue(dir, { target: 'memory', text: 'x', source: 'review' });
  assert.equal(api.suggestionsDecision({ id: record.id, decision: 'maybe' }).ok, false);
  assert.equal(countSuggestions(dir), 1);
});

test('layered 记忆：state 暴露全部五轨（key/project/daily）', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-layered-'));
  const store = new MemoryStore({
    dir,
    targets: ['memory', 'user', 'key', 'project', 'daily'],
    files: {
      key: path.join(dir, 'projects', 'abc123', 'KEY.md'),
      project: path.join(dir, 'projects', 'abc123', 'PROJECT.md'),
      daily: () => path.join(dir, 'daily', '2026-10-26.md'),
    },
  });
  const pending = createPendingStore(path.join(dir, 'pending'));
  const api = createWebApi({ store, pending });
  store.add('key', 'key entry [branch:main]');
  store.add('daily', 'daily entry');
  store.add('project', 'project entry');

  const state = api.state();
  assert.deepEqual(Object.keys(state.targets).sort(), ['daily', 'key', 'memory', 'project', 'user']);
  assert.deepEqual(state.targets.key.entries, ['key entry [branch:main]']);
  assert.deepEqual(state.targets.daily.entries, ['daily entry']);
  assert.deepEqual(state.targets.project.entries, ['project entry']);
});

/* --------------------- 0.8.0：面板路由 token 鉴权 --------------------- */

function authorizedRoutes(api, rejection) {
  return buildRoutes(api, {
    authorize(req, res) {
      if (rejection === undefined) return false;
      res.statusCode = rejection;
      res.end();
      return true;
    },
  });
}

test('authorize 返回拒绝时路由被拦下，store 不变', async () => {
  const { store, api } = fixture();
  store.add('memory', 'keep');
  const route = authorizedRoutes(api, 401).find((item) => item.path.endsWith('/write'));

  const { res } = await callRoute(
    route,
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ target: 'memory', action: 'add', content: 'hacked' }),
    }),
  );
  assert.equal(res.statusCode, 401);
  assert.deepEqual(store.entries('memory'), ['keep']);
});

test('authorize 放行时路由正常返回 200', async () => {
  const { api } = fixture();
  const route = authorizedRoutes(api, undefined).find((item) => item.path.endsWith('/state'));
  const { res, payload } = await callRoute(route, rawRequest({ method: 'GET' }));
  assert.equal(res.statusCode, 200);
  assert.equal(payload.ok, true);
});

test('registerWebPanel 无 connection 服务时 fail-open（不阻断）', async () => {
  const { store, pending } = fixture();
  const registered = [];
  const webCtx = {
    webServer: {
      register(route) {
        registered.push(route);
        return () => {};
      },
    },
    effect(fn) {
      fn();
    },
  };
  const ctx = {
    inject(_services, callback) {
      callback(webCtx);
    },
  };
  registerWebPanel(ctx, { store, pending });
  assert.equal(registered.length, 23);
  const stateRoute = registered.find((route) => route.path.endsWith('/state'));
  const { res, payload } = await callRoute(stateRoute, rawRequest({ method: 'GET' }));
  assert.equal(res.statusCode, 200);
  assert.equal(payload.ok, true);
});

test('pending batch 摘要带 operations 预览（每条截 120 字符）', () => {
  const { store, pending, api } = fixture();
  store.add('memory', 'alpha beta');
  const long = 'x'.repeat(400);
  pending.save({
    target: 'memory',
    action: 'batch',
    operations: [
      { action: 'patch', old_text: 'beta', content: long, matched_entry: 'alpha beta' },
      { action: 'remove', old_text: 'alpha beta', matched_entry: 'alpha beta' },
    ],
  });
  const item = api.state().pending[0];
  assert.equal(item.action, 'batch');
  assert.equal(item.operation_count, 2);
  assert.equal(item.operations.length, 2);
  assert.equal(item.operations[0].action, 'patch');
  assert.equal(item.operations[0].old_text, 'beta');
  assert.ok(item.operations[0].content.length <= 120);
  assert.match(item.operations[0].content, /…$/);
  assert.equal(item.operations[1].action, 'remove');
});

/* ---------------------- 0.9.0：同步路由与疑似重复 ---------------------- */

function syncRoute(api) {
  const routes = buildRoutes(api).filter((item) => item.path === '/api/dsh-memory-notes/sync');
  assert.equal(routes.length, 1, 'sync 同路径只注册一条路由（按 method 分派）');
  return routes[0];
}

test('GET /sync 导出 bundle，POST /sync 合并远端条目', async () => {
  const { store, api } = fixture();
  store.add('memory', 'local fact');

  const route = syncRoute(api);
  const exported = await callRoute(route, rawRequest({ method: 'GET' }));
  assert.equal(exported.res.statusCode, 200);
  assert.equal(exported.payload.ok, true);
  assert.equal(exported.payload.bundle.format, 'dsh-memory-notes/v1');
  assert.deepEqual(exported.payload.bundle.targets.memory, ['local fact']);

  const body = JSON.stringify({
    format: 'dsh-memory-notes/v1',
    device_id: 'dev-remote',
    targets: { memory: ['local fact', 'remote fact'] },
  });
  const merged = await callRoute(
    route,
    rawRequest({ method: 'POST', headers: { 'content-type': 'application/json' }, body }),
  );
  assert.equal(merged.res.statusCode, 200);
  assert.equal(merged.payload.ok, true);
  assert.equal(merged.payload.added, 1);
  assert.deepEqual(store.load('memory').sort(), ['local fact', 'remote fact']);
  assert.equal(merged.payload.state.targets.memory.entries.length, 2);
});

test('GET /sync 未通过鉴权时被拦截', async () => {
  const { api } = fixture();
  const authorize = (req, res) => {
    res.statusCode = 401;
    res.end();
    return true;
  };
  const routes = buildRoutes(api, { authorize });
  const route = routes.find((item) => item.path === '/api/dsh-memory-notes/sync');
  const { res } = await callRoute(route, rawRequest({ method: 'GET' }));
  assert.equal(res.statusCode, 401);
});

test('state 带 conflicts：高度相似的两条并列时给出提示', () => {
  // 0.10.0 起 add 会拦近似重复（0.75），这里关掉写入门，只验证 conflicts 提示链路。
  const { store, api } = fixture({ addSimilarityLimit: 0 });
  store.add('memory', 'config lives in dsh home');
  store.add('memory', 'config lives in dsh home directory');
  store.add('memory', 'unrelated fact about hermes gateway');

  const state = api.state();
  assert.equal(state.conflicts.length >= 1, true);
  const pair = state.conflicts[0];
  assert.equal(pair.target, 'memory');
  assert.equal(pair.similarity >= 0.8, true);
  assert.match(pair.a + pair.b, /config lives in dsh home/);
});

/* ------------------------- 0.14.0：只读检索接口 ------------------------- */

test('search：命中条目带 target，空查询与不存在的 target 过滤返回空', () => {
  const { store, api } = fixture();
  store.add('memory', 'alpha beta');

  const hit = api.search({ q: 'alpha' });
  assert.equal(hit.ok, true);
  assert.equal(hit.results[0].target, 'memory');
  assert.equal(hit.results[0].entry, 'alpha beta');
  assert.deepEqual(api.search({ q: '   ' }).results, []);
  assert.deepEqual(api.search({ q: 'alpha', target: 'user' }).results, []);
});

test('GET /search 返回检索结果，POST 返回 405', async () => {
  const { store, api } = fixture();
  store.add('memory', 'alpha beta');
  const build = (authorize) =>
    buildRoutes(api, { authorize }).find((item) => item.path === '/api/dsh-memory-notes/search');
  const route = build(() => false);
  assert.ok(route, 'search route exists');

  const getRequest = rawRequest({ method: 'GET' });
  getRequest.url = '/api/dsh-memory-notes/search?q=alpha';
  const found = await callRoute(route, getRequest);
  assert.equal(found.res.statusCode, 200);
  assert.equal(found.payload.ok, true);
  assert.equal(found.payload.results[0].target, 'memory');

  const postRequest = rawRequest({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  postRequest.url = '/api/dsh-memory-notes/search?q=alpha';
  const rejected = await callRoute(route, postRequest);
  assert.equal(rejected.res.statusCode, 405);
  assert.equal(rejected.payload.ok, false);
  assert.match(rejected.payload.error, /GET only/);
});

/* --------------------------- 技能面板路由 --------------------------- */

function skillFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-skills-'));
  const store = new MemoryStore({ dir: path.join(dir, 'memories') });
  const pending = createPendingStore(path.join(dir, 'pending'));
  const library = createSkillLibrary({
    dir: path.join(dir, 'skills'),
    usageFile: path.join(dir, 'skill-usage.json'),
    strictReadBeforeWrite: false,
  });
  const api = createWebApi({ store, pending, library });
  return { dir, store, pending, library, api };
}

function skillsRoute(api, authorize) {
  const routes = buildRoutes(api, { authorize }).filter((item) => item.path === '/api/dsh-memory-notes/skills');
  assert.equal(routes.length, 1, 'skills 同路径只注册一条路由（按 method 分派）');
  return routes[0];
}

function postSkills(route, body) {
  return callRoute(
    route,
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

test('GET /skills 返回技能列表、描述、用量与目录', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'alpha-skill', description: '第一个技能', body: 'alpha body' });
  library.create({ name: 'beta-skill', description: '第二个技能', body: 'beta body' });
  library.pin('beta-skill', true);
  library.setUsage('alpha-skill', { use_count: 3, patch_count: 2 });

  const { res, payload } = await callRoute(skillsRoute(api), rawRequest({ method: 'GET' }));
  assert.equal(res.statusCode, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.count, 2);
  assert.equal(payload.dir, library.dir);

  const alpha = payload.skills.find((skill) => skill.name === 'alpha-skill');
  assert.equal(alpha.description, '第一个技能');
  assert.equal(alpha.state, 'active');
  assert.equal(alpha.pinned, false);
  assert.equal(alpha.use_count, 3);
  assert.equal(alpha.patch_count, 2);
  assert.match(String(alpha.last_activity), /^\d{4}-\d{2}-\d{2}T/);
  assert.match(alpha.path, /SKILL\.md$/);

  const beta = payload.skills.find((skill) => skill.name === 'beta-skill');
  assert.equal(beta.pinned, true);
});

test('GET /skills 在 library 缺省时返回 skills are disabled', async () => {
  const { api } = fixture();
  const { payload } = await callRoute(skillsRoute(api), rawRequest({ method: 'GET' }));
  assert.deepEqual(payload, { ok: false, error: 'skills are disabled' });
});

test('POST /skills read 返回 SKILL.md 全文', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'deploy-check', description: '上线前自检', body: '## 步骤\n1. 跑测试' });

  const { res, payload } = await postSkills(skillsRoute(api), { action: 'read', name: 'deploy-check' });
  assert.equal(res.statusCode, 200);
  assert.equal(payload.ok, true);
  assert.match(payload.text, /^---/);
  assert.match(payload.text, /## 步骤/);
});

test('POST /skills pin / unpin 写入 skill-usage.json 的 pinned', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'deploy-check', description: '上线前自检', body: 'x' });
  const route = skillsRoute(api);

  const pinned = await postSkills(route, { action: 'pin', name: 'deploy-check' });
  assert.equal(pinned.payload.ok, true);
  assert.equal(library.usage()['deploy-check'].pinned, true);

  const unpinned = await postSkills(route, { action: 'unpin', name: 'deploy-check' });
  assert.equal(unpinned.payload.ok, true);
  assert.equal(library.usage()['deploy-check'].pinned, false);
});

test('POST /skills delete 缺 absorbed_into 时报错且不删技能', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'old-way', description: '老办法', body: 'x' });

  const { payload } = await postSkills(skillsRoute(api), { action: 'delete', name: 'old-way' });
  assert.equal(payload.ok, false);
  assert.match(String(payload.error), /absorbed_into/);
  assert.equal(fs.existsSync(path.join(library.dir, 'old-way')), true);
});

test('POST /skills delete 透传 absorbed_into 并删除技能', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'old-way', description: '老办法', body: 'x' });

  const { payload } = await postSkills(skillsRoute(api), {
    action: 'delete',
    name: 'old-way',
    absorbed_into: 'new-way',
  });
  assert.equal(payload.ok, true);
  assert.equal(payload.absorbed_into, 'new-way');
  assert.equal(fs.existsSync(path.join(library.dir, 'old-way')), false);
});

test('GET /skills 未通过鉴权时返回 401，PUT 返回 405', async () => {
  const { api } = skillFixture();
  const deny = (_req, res) => {
    res.statusCode = 401;
    res.end();
    return true;
  };
  const denied = await callRoute(skillsRoute(api, deny), rawRequest({ method: 'GET' }));
  assert.equal(denied.res.statusCode, 401);

  const badMethod = await callRoute(skillsRoute(api), rawRequest({ method: 'PUT' }));
  assert.equal(badMethod.res.statusCode, 405);
});

test('POST /skills disable / enable 走 .disabled/ 隔离且可恢复', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'temp-skill', description: '临时技能', body: 'hello' });
  const route = skillsRoute(api);

  const dis = await postSkills(route, { action: 'disable', name: 'temp-skill' });
  assert.equal(dis.payload.ok, true);
  assert.equal(dis.payload.disabled, true);
  assert.equal(fs.existsSync(path.join(library.dir, 'temp-skill')), false);
  assert.equal(fs.existsSync(path.join(library.dir, '.disabled', 'temp-skill', 'SKILL.md')), true);

  const listAfterDis = await callRoute(route, rawRequest({ method: 'GET' }));
  const item = listAfterDis.payload.skills.find((s) => s.name === 'temp-skill');
  assert.equal(item.disabled, true);
  assert.equal(item.state, 'disabled');

  const en = await postSkills(route, { action: 'enable', name: 'temp-skill' });
  assert.equal(en.payload.ok, true);
  assert.equal(en.payload.disabled, false);
  assert.equal(fs.existsSync(path.join(library.dir, 'temp-skill', 'SKILL.md')), true);
});

test('POST /skills save 自动存快照，restore 可回滚上一版', async () => {
  const { library, api } = skillFixture();
  library.create({ name: 'edit-me', description: '可编辑', body: 'v1 body' });
  const route = skillsRoute(api);

  const saved = await postSkills(route, {
    action: 'save',
    name: 'edit-me',
    text: '---\nname: edit-me\ndescription: 可编辑\n---\n\nv2 body\n',
  });
  assert.equal(saved.payload.ok, true);
  assert.equal(saved.payload.history.length, 1);

  const snapId = saved.payload.history[0].id;
  const restored = await postSkills(route, { action: 'restore', name: 'edit-me', history_id: snapId });
  assert.equal(restored.payload.ok, true);
  assert.match(restored.payload.text, /v1 body/);
});

test('GET/POST /settings 热配置落盘、边界钳制与恢复默认', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-settings-'));
  const store = new MemoryStore({ dir: path.join(dir, 'memories') });
  const pending = createPendingStore(path.join(dir, 'pending'));
  let observed = null;
  const settings = createSettingsStore(path.join(dir, 'memories'), { memoryCharLimit: 3200 }, { onChange: (n) => { observed = n; } });
  const api = createWebApi({ store, pending, settings });
  const route = buildRoutes(api).find((r) => r.path === '/api/dsh-memory-notes/settings');
  assert.ok(route);

  const got = await callRoute(route, rawRequest({ method: 'GET' }));
  assert.equal(got.payload.ok, true);
  assert.equal(got.payload.settings.memoryCharLimit, 3200);

  const saved = await callRoute(
    route,
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ settings: { memoryCharLimit: 4500, decayHalfLifeDays: 14, soulEnabled: false } }),
    }),
  );
  assert.equal(saved.payload.ok, true);
  assert.equal(saved.payload.settings.memoryCharLimit, 4500);
  assert.equal(saved.payload.settings.decayHalfLifeDays, 14);
  assert.equal(saved.payload.settings.soulEnabled, false);
  assert.equal(observed.memoryCharLimit, 4500);

  const reset = await callRoute(
    route,
    rawRequest({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    }),
  );
  assert.equal(reset.payload.ok, true);
  assert.equal(reset.payload.settings.memoryCharLimit, 3200);
  assert.equal(reset.payload.settings.soulEnabled, true);
});

test('cleanNodeLabel 剥离 Markdown 符号并干净截断', () => {
  assert.equal(cleanNodeLabel('**普瑞塞斯**档案已迁到 `E:\\dsh`', 20), '普瑞塞斯档案已迁到 E:\\dsh');
  assert.equal(cleanNodeLabel('# 博士 - 称呼：**博士**', 18), '博士 - 称呼：博士');
});

test('DSH 0.4.0 适配：package.json 声明 engines.dsh 且 registerWebPanel 优先走 connection.admit', async () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(String(pkg.engines?.dsh || ''), /<0\.5\.0/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-admit-'));
  const store = new MemoryStore({ dir });
  const pending = createPendingStore(path.join(dir, 'pending'));
  const registered = [];
  let admitDecision = { rejection: 401 };
  const fakeCtx = {
    inject(_deps, cb) {
      cb({
        webServer: {
          register(route) {
            registered.push(route);
            return () => {};
          },
        },
        connection: {
          admit() {
            return admitDecision;
          },
        },
      });
    },
  };
  registerWebPanel(fakeCtx, { store, pending });
  const stateRoute = registered.find((r) => r.path === '/api/dsh-memory-notes/state');
  assert.ok(stateRoute);

  const denied = await callRoute(stateRoute, rawRequest({ method: 'GET' }));
  assert.equal(denied.res.statusCode, 401);

  admitDecision = Promise.resolve({ allowed: false });
  assert.equal((await callRoute(stateRoute, rawRequest({ method: 'GET' }))).res.statusCode, 403);
  admitDecision = { status: 200 };
  assert.equal((await callRoute(stateRoute, rawRequest({ method: 'GET' }))).payload.ok, true);
  admitDecision = {};
  const allowed = await callRoute(stateRoute, rawRequest({ method: 'GET' }));
  assert.equal(allowed.res.statusCode, 200);
  assert.equal(allowed.payload.ok, true);
});

test('DSH 0.3.0 / 0.4.0 适配：inject 使用数组签名且 admit 抛 connection.authentication / connection:authentication 错时平滑降级', async () => {
  for (const errMsg of [
    'cannot get property "connection.authentication" without inject',
    'cannot get property "connection:authentication" without inject',
  ]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-web-auth-fallback-'));
    const store = new MemoryStore({ dir });
    const pending = createPendingStore(path.join(dir, 'pending'));
    const registered = [];
    let capturedDeps = null;
    const fakeCtx = {
      inject(deps, cb) {
        capturedDeps = deps;
        cb({
          webServer: {
            register(route) {
              registered.push(route);
              return () => {};
            },
          },
          connection: {
            admit() {
              throw new Error(errMsg);
            },
          },
        });
      },
    };
    registerWebPanel(fakeCtx, { store, pending });
    assert.deepEqual(capturedDeps, ['webServer', 'connection']);
    const stateRoute = registered.find((r) => r.path === '/api/dsh-memory-notes/state');
    const res = await callRoute(stateRoute, rawRequest({ method: 'GET' }));
    assert.equal(res.res.statusCode, 200);
    assert.equal(res.payload.ok, true);
  }
});
