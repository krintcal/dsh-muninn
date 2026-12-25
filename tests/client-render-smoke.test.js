import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

import { assembleClient, validateTokenReferences } from '../scripts/build-client.mjs';
import { createReflector } from '../src/reflect.js';
import { createSettingsStore } from '../src/settings.js';
import { openMemoryDb } from '../src/db.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const CLIENT_PATH = path.join(ROOT, 'client.js');

test('client.js matches src/client/*.js assembly and has zero invalid T.* token references', () => {
  const disk = fs.readFileSync(CLIENT_PATH, 'utf8').replace(/\r\n/g, '\n');
  const built = assembleClient();
  assert.equal(disk, built, 'client.js must stay in sync with src/client/*.js (run `npm run build:client`)');
  const keys = validateTokenReferences(disk);
  assert.ok(keys.has('color') && keys.has('space') && keys.has('font'));
});

test('PanelErrorBoundary isolates throwing child views and exposes recovery UI', async () => {
  const loaded = [];
  globalThis.window = { __ModuleLoader__: { load: (b) => loaded.push(b) }, addEventListener() {}, removeEventListener() {} };
  await import(`${pathToFileURL(CLIENT_PATH).href}?eb=${Date.now()}`);
  const bundle = loaded[0];

  class FakeComponent {
    constructor(props) {
      this.props = props;
      this.state = {};
    }
    setState(patch) {
      this.state = { ...this.state, ...(typeof patch === 'function' ? patch(this.state) : patch) };
    }
  }
  const react = {
    Component: FakeComponent,
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== true) }),
    useState: (i) => [typeof i === 'function' ? i() : i, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useRef: (v) => ({ current: v }),
  };
  const exp = bundle.factory((n) => (n === 'react' ? react : { jsx: react.createElement, jsxs: react.createElement, Fragment: 'Fragment' }));
  const { PanelErrorBoundary } = exp.__test;
  assert.equal(typeof PanelErrorBoundary, 'function');

  let resetCalled = false;
  const inst = new PanelErrorBoundary({ label: '条目', resetKey: 'memory', onReset: () => { resetCalled = true; }, children: 'ok-child' });
  assert.equal(inst.render(), 'ok-child');

  const derived = PanelErrorBoundary.getDerivedStateFromError(new TypeError('boom'));
  inst.setState(derived);
  const fallback = inst.render();
  assert.equal(fallback.props['data-dmn-error-boundary'], '条目');

  const textOf = (n) => (n == null || typeof n === 'boolean' ? '' : typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join(' ') : textOf(n.children));
  const txt = textOf(fallback);
  assert.match(txt, /渲染遇到异常/);
  assert.match(txt, /boom/);
  assert.match(txt, /重新渲染/);
  assert.match(txt, /返回导图/);

  // Simulate clicking 返回导图
  const findBtn = (n, label) => {
    if (!n || typeof n !== 'object') return null;
    if (Array.isArray(n)) return n.map((c) => findBtn(c, label)).find(Boolean) || null;
    if (n.type === 'button' && textOf(n).trim() === label) return n;
    return findBtn(n.children, label);
  };
  const backBtn = findBtn(fallback, '返回导图');
  assert.ok(backBtn);
  backBtn.props.onClick();
  assert.equal(resetCalled, true);
  assert.equal(inst.state.error, null);
});

test('all main PanelPage views render cleanly in both empty and over-quota (>100%) states', async () => {
  const origSetInterval = globalThis.setInterval;
  const origClearInterval = globalThis.clearInterval;
  globalThis.setInterval = () => 0;
  globalThis.clearInterval = () => {};
  try {
  const loaded = [];
  globalThis.window = { __ModuleLoader__: { load: (b) => loaded.push(b) }, addEventListener() {}, removeEventListener() {} };
  globalThis.document = {
    getElementById: () => null,
    createElement: () => ({ textContent: '', setAttribute() {}, addEventListener() {}, append() {}, remove() {} }),
    head: { appendChild() {} },
    addEventListener() {},
    removeEventListener() {},
    visibilityState: 'visible',
  };
  await import(`${pathToFileURL(CLIENT_PATH).href}?smoke=${Date.now()}`);
  const bundle = loaded[0];

  const scenarios = [
    {
      name: 'empty',
      state: {
        ok: true,
        targets: {
          memory: { entries: [], usage: '0 / 2200', used: 0, limit: 2200, percent: 0 },
          user: { entries: [], usage: '0 / 1375', used: 0, limit: 1375, percent: 0 },
        },
        pending: [],
        suggestions: [],
        reviews: [],
        writes: [],
        conflicts: [],
      },
    },
    {
      name: 'over-quota',
      state: {
        ok: true,
        targets: {
          memory: {
            entries: ['一条超过存储配额的长记忆用于触发超额徽章回归测试。'],
            usage: '2980 / 2200',
            used: 2980,
            limit: 2200,
            percent: 135,
          },
          user: {
            entries: ['用户偏好简洁结构化回答。'],
            usage: '1500 / 1375',
            used: 1500,
            limit: 1375,
            percent: 109,
          },
        },
        pending: [],
        suggestions: [{ id: 's1', target: 'memory', content: '测试建议', createdAt: '2026-12-25T00:00:00Z' }],
        reviews: [],
        writes: [],
        conflicts: [],
      },
    },
  ];

  for (const sc of scenarios) {
    globalThis.fetch = async (url) => {
      const u = String(url);
      let payload = { ok: true };
      if (u.includes('/state')) payload = sc.state;
      else if (u.includes('/graph')) payload = { ok: true, nodes: [], edges: [] };
      else if (u.includes('/soul')) payload = { ok: true, soul: { content: '# Soul', enabled: true, limit: 3000, history: [] } };
      else if (u.includes('/engine')) payload = { ok: true, stats: { facts: 1, sessions: 0, messages: 0, embeddings: 1, checkpoints: 0 }, config: { embedMode: 'local' }, ruminate: { runCount: 0, running: false, history: [] } };
      else if (u.includes('/settings')) payload = { ok: true, settings: { ruminateEnabled: true, ruminateEngineMode: 'ai' } };
      else if (u.includes('/skills')) payload = { ok: true, skills: [] };
      else if (u.includes('/gateway')) payload = { ok: true, channels: {} };
      else if (u.includes('/heartbeat')) payload = { ok: true, status: { enabled: false }, logs: [] };
      else if (u.includes('/schedules')) payload = { ok: true, jobs: [], runs: [] };
      return { ok: true, status: 200, json: async () => payload, text: async () => JSON.stringify(payload), headers: { get: () => null } };
    };

    const hookStore = new Map();
    let curPath = 'root';
    let hi = 0;
    const effects = [];
    const react = {
      createElement: (type, props, ...children) => ({
        type,
        props: props ?? {},
        children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== true),
      }),
      useState(init) {
        if (!hookStore.has(curPath)) hookStore.set(curPath, []);
        const h = hookStore.get(curPath);
        const i = hi++;
        if (!(i in h)) h[i] = typeof init === 'function' ? init() : init;
        return [h[i], (v) => { h[i] = typeof v === 'function' ? v(h[i]) : v; }];
      },
      useEffect(fn, deps) {
        if (!hookStore.has(curPath)) hookStore.set(curPath, []);
        const h = hookStore.get(curPath);
        const i = hi++;
        const prev = h[i];
        if (!prev || !deps || !prev.deps || deps.some((d, idx) => !Object.is(d, prev.deps[idx]))) {
          h[i] = { deps };
          effects.push(fn);
        }
      },
      useMemo(fn, deps) {
        if (!hookStore.has(curPath)) hookStore.set(curPath, []);
        const h = hookStore.get(curPath);
        const i = hi++;
        const prev = h[i];
        if (!prev || !deps || !prev.deps || deps.some((d, idx) => !Object.is(d, prev.deps[idx]))) {
          h[i] = { deps, v: fn() };
        }
        return h[i].v;
      },
      useCallback(fn, deps) {
        return react.useMemo(() => fn, deps);
      },
      useRef(init) {
        if (!hookStore.has(curPath)) hookStore.set(curPath, []);
        const h = hookStore.get(curPath);
        const i = hi++;
        if (!(i in h)) h[i] = { current: init };
        return h[i];
      },
    };
    const render = (node, p) => {
      if (node == null || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') return node;
      if (Array.isArray(node)) return node.map((c, idx) => render(c, `${p}.${idx}`));
      if (typeof node.type === 'function') {
        const pp = curPath;
        const pi = hi;
        curPath = `${p}:${node.type.name || 'Fn'}`;
        hi = 0;
        const out = node.type({ ...(node.props || {}), children: node.children });
        curPath = pp;
        hi = pi;
        return render(out, `${p}>`);
      }
      return { type: node.type, props: node.props || {}, children: (node.children || []).map((c, idx) => render(c, `${p}.${idx}`)) };
    };
    const textOf = (n) => (n == null || typeof n === 'boolean' ? '' : typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : textOf(n.children));
    const click = (n, label) => {
      if (!n || typeof n !== 'object') return false;
      if (Array.isArray(n)) return n.some((c) => click(c, label));
      if ((n.type === 'button' || n.props?.role === 'tab') && textOf(n).trim() === label && typeof n.props?.onClick === 'function') {
        n.props.onClick({ preventDefault() {}, stopPropagation() {} });
        return true;
      }
      return click(n.children, label);
    };

    const regs = [];
    bundle.factory((n) => (n === 'react' ? react : { jsx: react.createElement, jsxs: react.createElement, Fragment: 'Fragment' })).apply({
      slots: { inject: (_, f) => f(), register: (d, c) => { regs.push({ d, c }); return () => {}; } },
      effect() {},
      get() {},
    });
    const Main = regs.find((x) => x.d.name === 'main').c;
    let tree = render(react.createElement(Main, {}), 'root');
    for (let r = 0; r < 3; r += 1) {
      for (const f of effects.splice(0)) f();
      await new Promise((res) => setTimeout(res, 10));
      tree = render(react.createElement(Main, {}), 'root');
    }

    for (const tab of ['条目', 'SOUL', '技能', '连接', '心跳', '设置', '导图']) {
      click(tree, tab);
      tree = render(react.createElement(Main, {}), 'root');
      for (let r = 0; r < 2; r += 1) {
        for (const f of effects.splice(0)) f();
        await new Promise((res) => setTimeout(res, 10));
        tree = render(react.createElement(Main, {}), 'root');
      }
      const renderedText = textOf(tree);
      assert.ok(renderedText.length > 0, `[${sc.name}] tab ${tab} rendered empty`);
      if (sc.name === 'over-quota' && tab === '条目') {
        assert.match(renderedText, /超额/, 'over-quota state must render 超额 badge without crashing');
      }
    }
  }
  } finally {
    globalThis.setInterval = origSetInterval;
    globalThis.clearInterval = origClearInterval;
  }
});

test('reflector respects ruminateEngineMode: ai (hostReflect tier) vs local', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-reflect-mode-'));
  const db = openMemoryDb(dir);
  db.upsertFact({ track: 'user', category: 'user', content: '用户偏好简洁直接的技术回答。', source: 'test' });
  db.upsertFact({ track: 'memory', category: 'memory', content: '修改 client.js 后必须执行 build:client 校验。', source: 'test' });
  const settingsStore = createSettingsStore(dir, { ruminateEngineMode: 'ai' });

  let hostCalls = 0;
  const reflector = createReflector({
    db,
    settingsStore,
    hostReflect: async () => {
      hostCalls += 1;
      return [{ track: 'user', title: 'AI 归纳偏好', summary: '偏好简洁直接的技术回答与自动化校验。', evidenceCount: 2 }];
    },
  });

  const aiRes = await reflector.reflect({ enqueueSuggestions: false });
  assert.equal(aiRes.mode, 'host-llm');
  assert.equal(hostCalls, 1);

  settingsStore.save({ ruminateEngineMode: 'local' });
  const localRes = await reflector.reflect({ enqueueSuggestions: false });
  assert.equal(localRes.mode, 'local');
  assert.equal(hostCalls, 1, 'local mode must not invoke hostReflect');

  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
