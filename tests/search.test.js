import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { MemoryStore, ENTRY_DELIMITER } from '../src/store.js';
import { tokenize, searchMemory, searchMemoryHybrid } from '../src/search.js';
import { toolDefinition } from '../src/tool.js';
import { createTracks } from '../src/tracks.js';

function freshStore(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memsearch-'));
  return new MemoryStore({ dir, ...opts });
}

test('tokenize 切分中英文与路径', () => {
  assert.deepEqual(tokenize('Repo lives at E:\\dsh\\work, ok?'), ['repo', 'lives', 'at', 'e', 'dsh', 'work', 'ok']);
  assert.deepEqual(tokenize('记忆 选择性 很重要'), ['记忆', '选择性', '很重要']);
});

test('searchMemory：子串命中排在最前，空查询返回空', () => {
  const store = freshStore();
  store.add('memory', 'User prefers concise replies');
  store.add('memory', 'Repo lives at E:\\dsh\\work');
  store.add('memory', 'Deploys go through the staging proxy');

  assert.deepEqual(searchMemory(store, '   '), []);
  const hits = searchMemory(store, 'dsh\\work');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].entry, 'Repo lives at E:\\dsh\\work');
  assert.ok(hits[0].score >= 2);
});

test('searchMemory：词元命中可以匹配多个轨道，target 过滤生效', () => {
  const store = freshStore({ targets: ['memory', 'user', 'project'], files: { project: 'PROJECT.md' } });
  store.add('memory', 'config lives in dsh home');
  store.add('project', 'config lives in dsh home / per-project log');

  const all = searchMemory(store, 'config home');
  assert.equal(all.length, 2);
  assert.deepEqual(new Set(all.map((hit) => hit.target)), new Set(['memory', 'project']));

  const onlyProject = searchMemory(store, 'config home', { target: 'project' });
  assert.equal(onlyProject.length, 1);
  assert.equal(onlyProject[0].target, 'project');
});

test('searchMemory：limit 截断，排序稳定（同分按长度升序）', () => {
  const store = freshStore();
  store.add('memory', 'proxy setting');
  store.add('memory', 'proxy setting alpha beta gamma');
  store.add('memory', 'proxy setting alpha');

  const hits = searchMemory(store, 'proxy setting', { limit: 2 });
  assert.equal(hits.length, 2);
  assert.equal(hits[0].entry, 'proxy setting');
  // 同分时短条目优先，结果确定
  assert.ok(hits[0].entry.length <= hits[1].entry.length);
});

test('memory 工具的 search 动作：正常返回、空 query 报错、非法 target/limit 报错', () => {
  const store = freshStore();
  store.add('memory', 'User prefers concise replies');
  const tool = toolDefinition({ store });

  assert.equal(tool.name, 'memory');
  assert.ok(tool.parameters.properties.action.enum.includes('search'), 'search 在 action enum 里');
  const ok = tool.execute({ action: 'search', query: 'concise' });
  assert.equal(ok.success, true);
  assert.equal(ok.count, 1);
  assert.equal(ok.matches[0].entry, 'User prefers concise replies');

  const empty = tool.execute({ action: 'search', query: '  ' });
  assert.equal(empty.success, false);
  assert.match(empty.error, /query is required/);

  const badTarget = tool.execute({ action: 'search', query: 'x', target: 'nope' });
  assert.equal(badTarget.success, false);
  assert.match(badTarget.error, /Unknown target/);

  const badLimit = tool.execute({ action: 'search', query: 'x', limit: 99 });
  assert.equal(badLimit.success, false);
  assert.match(badLimit.error, /limit must be an integer/);
});

test('memory 工具的 search 动作：未命中给出可执行提示', () => {
  const store = freshStore();
  store.add('memory', 'User prefers concise replies');
  const tool = toolDefinition({ store });
  const miss = tool.execute({ action: 'search', query: 'nosuchword' });
  assert.equal(miss.success, true);
  assert.equal(miss.count, 0);
  assert.match(miss.note, /No match/);
});

test('0.18.0：中文换词序 / 非连续子串可通过 CJK bigram + BM25 命中', () => {
  const store = freshStore();
  store.add('memory', '本机记忆目录落在全局 ~/.dsh/memories，与 Windows 端独立');
  store.add('memory', '前端构建默认使用 pnpm');

  const hits = searchMemory(store, '全局 独立 记忆目录');
  assert.equal(hits.length, 1);
  assert.match(hits[0].entry, /全局/);
});

test('0.18.0：全历史 daily/*.md 检索、since/until 过滤与时间衰减', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memdaily-'));
  const tracks = createTracks({ dir, cwd: '/tmp/proj-a' });
  const store = new MemoryStore({ dir, ...tracks.limits, files: tracks.files, targets: tracks.targets });

  const dailyDir = path.join(dir, 'daily');
  fs.mkdirSync(dailyDir, { recursive: true });
  fs.writeFileSync(path.join(dailyDir, '2026-11-20.md'), '排查了网关鉴权超时问题', 'utf8');
  fs.writeFileSync(path.join(dailyDir, '2026-11-29.md'), '排查了网关鉴权超时问题', 'utf8');
  fs.writeFileSync(path.join(dailyDir, '2026-09-01.md'), '排查了网关鉴权超时问题（超旧）', 'utf8');

  const now = new Date('2026-12-01T12:00:00Z');
  // 默认 30 天窗口：命中 11-29 与 11-20，忽略 09-01，且 11-29 因时间衰减得分高于 11-20
  const recent = searchMemory(store, '网关鉴权超时', { target: 'daily', now });
  assert.equal(recent.length, 2);
  assert.equal(recent[0].date, '2026-11-29');
  assert.equal(recent[1].date, '2026-11-20');
  assert.ok(recent[0].score > recent[1].score);

  // 显式 since/until 可查到更早的历史文件
  const old = searchMemory(store, '网关鉴权', {
    target: 'daily',
    since: '2026-08-01',
    until: '2026-09-30',
    now,
  });
  assert.equal(old.length, 1);
  assert.equal(old[0].date, '2026-09-01');
});

test("0.18.0：scope:'all' 跨项目检索 key/project 并附带 project 标签", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memscope-'));
  const tracksA = createTracks({ dir, cwd: '/tmp/alpha-service' });
  const storeA = new MemoryStore({ dir, ...tracksA.limits, files: tracksA.files, targets: tracksA.targets });
  storeA.add('project', 'alpha 服务修复了 Redis 连接池泄漏');

  const tracksB = createTracks({ dir, cwd: '/tmp/beta-worker' });
  const storeB = new MemoryStore({ dir, ...tracksB.limits, files: tracksB.files, targets: tracksB.targets });
  storeB.add('project', 'beta 任务修复了 Redis 连接池泄漏');

  // 默认 scope:'current' 只搜当前项目
  const onlyA = searchMemory(storeA, 'Redis 连接池', { target: 'project' });
  assert.equal(onlyA.length, 1);
  assert.match(onlyA[0].entry, /alpha/);

  // scope:'all' 跨项目搜到两个，并带 project label
  const both = searchMemory(storeA, 'Redis 连接池', { target: 'project', scope: 'all' });
  assert.equal(both.length, 2);
  assert.deepEqual(new Set(both.map((h) => h.project)), new Set(['alpha-service', 'beta-worker']));
});

test('0.18.0：searchMemoryHybrid RRF 融合与 embedder 失败降级', async () => {
  const store = freshStore();
  store.add('memory', 'Use pnpm for workspace scripts');
  store.add('memory', 'Deploy behind corporate TLS proxy');

  // 模拟向量器把第二条排到语义最相关（即使查询词是同义词）
  const embedder = async (texts) =>
    texts.map((t, i) => {
      if (i === 0) return [0, 1]; // query
      return t.includes('proxy') ? [0, 0.99] : [1, 0];
    });

  const hybrid = await searchMemoryHybrid(store, 'gateway network', { embedder, limit: 2 });
  assert.equal(hybrid.length, 1);
  assert.match(hybrid[0].entry, /proxy/);

  // embedder 抛错时无缝降级为纯 BM25
  const fallback = await searchMemoryHybrid(store, 'pnpm', {
    embedder: async () => {
      throw new Error('network down');
    },
  });
  assert.equal(fallback.length, 1);
  assert.match(fallback[0].entry, /pnpm/);
});

test('0.18.0：memory 工具 search 参数校验（since/until/scope）', () => {
  const store = freshStore();
  store.add('memory', `one${ENTRY_DELIMITER}two`.replace(ENTRY_DELIMITER, ' '));
  const tool = toolDefinition({ store });

  const badSince = tool.execute({ action: 'search', query: 'one', since: '2026/12/01' });
  assert.equal(badSince.success, false);
  assert.match(badSince.error, /YYYY-MM-DD/);

  const badScope = tool.execute({ action: 'search', query: 'one', scope: 'mars' });
  assert.equal(badScope.success, false);
  assert.match(badScope.error, /scope must be/);
});
