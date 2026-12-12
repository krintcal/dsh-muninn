import assert from 'node:assert/strict';
import test from 'node:test';

import { createReflector } from '../src/reflect.js';

/**
 * A0：insight 自主沉淀（insightDeliveryMode）此前零测试覆盖，而它默认 'auto'——
 * 会直接写博士的真实记忆。这里把这条自动写入路径钉住。
 */

function fakeDb(facts) {
  return { listFacts: () => facts };
}

function fakeStore({ targets = ['memory', 'user', 'key'], fail = false } = {}) {
  const calls = [];
  return {
    targets,
    lastSource: null,
    calls,
    add(target, text) {
      calls.push({ target, text, source: this.lastSource });
      if (fail) throw new Error('budget gate rejected');
      return { success: true };
    },
  };
}

function fakeSuggestions() {
  const items = [];
  return { items, enqueue: (x) => items.push(x) };
}

function settings(mode) {
  return { get: () => ({ insightDeliveryMode: mode }) };
}

const FACTS = [
  { id: 'f1', track: 'memory', content: 'pnpm 12 与桌面端不匹配，要用运行时自带 11.28.5', category: 'env' },
  { id: 'f2', track: 'memory', content: 'opencode 必带 --dir，否则 TEMP=/tmp 会炸', category: 'env' },
  { id: 'f3', track: 'user', content: '回答尽量简短，一次只讲一件事', category: 'pref' },
];

test('auto 模式：直接写入 store，且来源标记为 autonomous（可追溯的前提）', async () => {
  const store = fakeStore();
  const suggestions = fakeSuggestions();
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions, settingsStore: settings('auto') });
  const out = await r.reflect({ enqueueSuggestions: true });
  assert.ok(out.autoWritten > 0, 'auto 模式应当真的写入');
  assert.equal(out.enqueued, 0, 'auto 模式不应再入建议队列');
  assert.equal(suggestions.items.length, 0);
  assert.ok(store.calls.length > 0);
  for (const c of store.calls) assert.equal(c.source, 'autonomous', '每条自动写入都要带来源');
});

test('suggest 模式：只入建议队列，绝不碰 store', async () => {
  const store = fakeStore();
  const suggestions = fakeSuggestions();
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions, settingsStore: settings('suggest') });
  const out = await r.reflect({ enqueueSuggestions: true });
  assert.equal(out.autoWritten, 0);
  assert.equal(store.calls.length, 0, 'suggest 模式不得写记忆');
  assert.ok(out.enqueued > 0);
  assert.equal(suggestions.items.length, out.enqueued);
  for (const it of suggestions.items) assert.equal(it.source, 'reflect');
});

test('显式 deliveryMode 覆盖设置；非法值回落到设置', async () => {
  const store = fakeStore();
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions: fakeSuggestions(), settingsStore: settings('suggest') });
  const forced = await r.reflect({ enqueueSuggestions: true, deliveryMode: 'auto' });
  assert.ok(forced.autoWritten > 0, '显式 auto 应覆盖 suggest 设置');

  const store2 = fakeStore();
  const r2 = createReflector({ db: fakeDb(FACTS), store: store2, suggestions: fakeSuggestions(), settingsStore: settings('auto') });
  const bogus = await r2.reflect({ enqueueSuggestions: true, deliveryMode: 'nonsense' });
  assert.ok(bogus.autoWritten > 0, '非法值应回落到设置的 auto');

  const store3 = fakeStore();
  const r3 = createReflector({ db: fakeDb(FACTS), store: store3, suggestions: fakeSuggestions(), settingsStore: settings('suggest') });
  const bogus2 = await r3.reflect({ enqueueSuggestions: true, deliveryMode: 'nonsense' });
  assert.equal(bogus2.autoWritten, 0, '非法值应回落到设置的 suggest');
  assert.equal(store3.calls.length, 0);
});

test('缺省设置为 suggest（未配置时不自动写）', async () => {
  const store = fakeStore();
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions: fakeSuggestions(), settingsStore: { get: () => ({}) } });
  const out = await r.reflect({ enqueueSuggestions: true });
  assert.equal(out.autoWritten, 0);
  assert.equal(store.calls.length, 0);
});

test('enqueueSuggestions=false 时既不写也不入队', async () => {
  const store = fakeStore();
  const suggestions = fakeSuggestions();
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions, settingsStore: settings('auto') });
  const out = await r.reflect({});
  assert.equal(out.autoWritten, 0);
  assert.equal(out.enqueued, 0);
  assert.equal(store.calls.length, 0);
  assert.equal(suggestions.items.length, 0);
});

test('写入门拒绝时不抛错、不计数，并如实报出 skipped（不再静默无痕）', async () => {
  const store = fakeStore({ fail: true });
  const r = createReflector({ db: fakeDb(FACTS), store, suggestions: fakeSuggestions(), settingsStore: settings('auto') });
  const out = await r.reflect({ enqueueSuggestions: true });
  assert.equal(out.autoWritten, 0, '被拒的不能算写成功');
  assert.ok(store.calls.length > 0, '确实尝试过');
  assert.equal(out.skipped, store.calls.length, '被拒条数要可见，不能静默');
});

test('单次最多沉淀 3 条', async () => {
  const many = Array.from({ length: 40 }, (_, i) => ({
    id: `f${i}`, track: 'memory', content: `结论 ${i}：这是一条足够长的事实描述用于本地复盘聚合`, category: 'env',
  }));
  const store = fakeStore();
  const r = createReflector({ db: fakeDb(many), store, suggestions: fakeSuggestions(), settingsStore: settings('auto') });
  const out = await r.reflect({ enqueueSuggestions: true });
  assert.ok(out.autoWritten <= 3, `最多 3 条，实际 ${out.autoWritten}`);
  assert.ok(store.calls.length <= 3);
});

test('写入文本里的 § 被替换，避免破坏条目分隔符', async () => {
  const store = fakeStore();
  const r = createReflector({
    db: fakeDb([{ id: 'x', track: 'memory', content: '甲§乙§丙 这是一条含分隔符的长事实描述', category: 'env' }]),
    store, suggestions: fakeSuggestions(), settingsStore: settings('auto'),
  });
  await r.reflect({ enqueueSuggestions: true });
  for (const c of store.calls) assert.ok(!c.text.includes('§'), '不得把 § 写进条目正文');
});

test('未知 track 回落 memory，不会写到不存在的轨', async () => {
  const store = fakeStore({ targets: ['memory', 'user', 'key'] });
  const r = createReflector({
    db: fakeDb([{ id: 'x', track: 'daily', content: '一条足够长的事实描述用于触发沉淀逻辑', category: 'env' }]),
    store, suggestions: fakeSuggestions(), settingsStore: settings('auto'),
  });
  await r.reflect({ enqueueSuggestions: true });
  for (const c of store.calls) assert.ok(store.targets.includes(c.target), `target 必须合法，实际 ${c.target}`);
});

test('无 db 或无事实时安全返回零，不抛错', async () => {
  const r0 = createReflector({});
  const a = await r0.reflect({ enqueueSuggestions: true });
  assert.equal(a.autoWritten, 0);
  assert.equal(a.factsAnalyzed, 0);
  const r1 = createReflector({ db: fakeDb([]), store: fakeStore(), settingsStore: settings('auto') });
  const b = await r1.reflect({ enqueueSuggestions: true });
  assert.equal(b.autoWritten, 0);
  assert.equal(b.factsAnalyzed, 0);
});
