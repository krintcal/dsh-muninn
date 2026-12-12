import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { MemoryStore } from '../src/store.js';
import { clipEntriesToBudget, renderLiveSnapshot } from '../src/snapshot.js';
import { createTracks } from '../src/tracks.js';
import { createSoulStore } from '../src/soul.js';
import { DEFAULT_SETTINGS } from '../src/settings.js';

function fixture(limits = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-muninn-budget-'));
  const cwd = path.join(dir, 'workspace');
  const layout = createTracks({ dir, cwd, limits });
  const store = new MemoryStore({
    dir,
    ...layout.limits,
    files: layout.files,
    targets: layout.targets,
    entryCharLimit: 4000,
    budgetGatePercent: 100,
    autoEvictOnLimit: false,
  });
  return { dir, cwd, layout, store };
}

/* ------------------------- 存储额度默认值（Hermes 对齐） ------------------------- */

test('默认存储额度对齐 Hermes：memory 2200 / user 1375；key 因分支共存放宽到 4000', () => {
  assert.equal(DEFAULT_SETTINGS.memoryCharLimit, 2200);
  assert.equal(DEFAULT_SETTINGS.userCharLimit, 1375);
  assert.equal(DEFAULT_SETTINGS.keyCharLimit, 4000);
  assert.equal(DEFAULT_SETTINGS.entryCharLimit, 300);
});

test('注入预算默认值存在且小于存储额度之和', () => {
  const { injectBudgetChars, keyInjectCharLimit, soulCharLimit } = DEFAULT_SETTINGS;
  assert.equal(injectBudgetChars, 9000);
  assert.equal(keyInjectCharLimit, 2200);
  assert.equal(soulCharLimit, 3000);
  assert.ok(keyInjectCharLimit < DEFAULT_SETTINGS.keyCharLimit, 'key 注入上限必须小于存储上限');
});

/* ------------------------------ 整条截断，不切半条 ------------------------------ */

test('clipEntriesToBudget 只保留整条，超预算的整条丢弃', () => {
  const entries = ['aaaa', 'bbbb', 'cccc']; // 各 4 字符，分隔符 3
  const { kept, dropped } = clipEntriesToBudget(entries, 8);
  assert.deepEqual(kept, ['aaaa']); // 4 + 3 + 4 = 11 > 8
  assert.equal(dropped, 2);
});

test('clipEntriesToBudget 预算充足时全留；cap<=0 视为不限', () => {
  const entries = ['a', 'b'];
  assert.deepEqual(clipEntriesToBudget(entries, 100), { kept: entries, dropped: 0 });
  assert.deepEqual(clipEntriesToBudget(entries, 0), { kept: entries, dropped: 0 });
  assert.deepEqual(clipEntriesToBudget(entries, Infinity), { kept: entries, dropped: 0 });
});

/* --------------------------- key：存 4000 只注 2200 --------------------------- */

test('key 注入上限独立于存储上限：存得下的条目可以不注入', () => {
  const { layout, store } = fixture({ keyCharLimit: 4000 });
  const long = 'x'.repeat(900);
  for (let i = 0; i < 4; i += 1) store.add('key', `${long}${i} [branch:main]`);
  assert.ok(store.charCount('key') > 2200, '存储层应当装得下 4 条');

  const text = renderLiveSnapshot({ store, layout, branch: 'main', keyInjectCap: 2200 });
  const injected = (text.match(/x{900}/g) || []).length;
  assert.ok(injected < 4 && injected >= 1, `注入条数应被截断，实际 ${injected}`);
  assert.match(text, /本轮注入上限 2,200/, '头部要标出本轮注入上限');
  assert.match(text, /另有 \d+ 条未注入/, '要告诉模型还有条目没注入');
});

test('不设 keyInjectCap 时 key 全额注入（向后兼容）', () => {
  const { layout, store } = fixture({ keyCharLimit: 4000 });
  const long = 'y'.repeat(900);
  for (let i = 0; i < 4; i += 1) store.add('key', `${long}${i} [branch:main]`);
  const text = renderLiveSnapshot({ store, layout, branch: 'main' });
  assert.equal((text.match(/y{900}/g) || []).length, 4);
  assert.doesNotMatch(text, /未注入/);
});

/* ---------------------- 总预算：优先级 memory > user > key ---------------------- */

test('总注入预算不够时先砍 key，保住 memory 与 user', () => {
  const { layout, store } = fixture({ memoryCharLimit: 4000, userCharLimit: 4000, keyCharLimit: 4000 });
  store.add('memory', 'M'.repeat(600));
  store.add('user', 'U'.repeat(600));
  store.add('key', `${'K'.repeat(600)} [branch:main]`);

  const text = renderLiveSnapshot({ store, layout, branch: 'main', injectBudget: 1300 });
  assert.match(text, /M{600}/, 'memory 必须保住');
  assert.match(text, /U{600}/, 'user 必须保住');
  assert.doesNotMatch(text, /K{600}/, 'key 应当被让位');
  assert.match(text, /另有 1 条未注入/);
});

test('注入预算充足时不产生截断提示', () => {
  const { layout, store } = fixture();
  store.add('memory', 'short fact');
  const text = renderLiveSnapshot({ store, layout, branch: 'main', injectBudget: 9000, keyInjectCap: 2200 });
  assert.doesNotMatch(text, /未注入/);
});

test('同样的数据与预算 → 逐字节相同的快照（可重复渲染）', () => {
  const { layout, store } = fixture({ keyCharLimit: 4000 });
  store.add('memory', 'stable');
  store.add('key', `${'z'.repeat(900)} [branch:main]`);
  store.add('key', `${'z'.repeat(900)}2 [branch:main]`);
  const opts = { store, layout, branch: 'main', injectBudget: 9000, keyInjectCap: 2200 };
  assert.equal(renderLiveSnapshot(opts), renderLiveSnapshot(opts));
});

/* ----------------------------- 超额百分比不再骗人 ----------------------------- */

test('percent / usagePct 超额时如实显示，不再夹到 100', () => {
  // 真实成因：限额被调小后存量没收敛。直接落盘模拟，绕过写入门。
  const { dir, layout } = fixture({ memoryCharLimit: 500 });
  fs.writeFileSync(path.join(dir, 'MEMORY.md'), `${'a'.repeat(400)}\n§\n${'b'.repeat(400)}\n`, 'utf8');
  const store = new MemoryStore({ dir, ...layout.limits, files: layout.files, targets: layout.targets });
  const total = store.charCount('memory');
  assert.ok(total > 500, '构造出超额状态');
  const expected = Math.round((total / 500) * 100);
  assert.equal(store.percent('memory'), expected);
  assert.ok(expected > 100, `应当超过 100%，实际 ${expected}`);
  assert.match(store.usagePct('memory'), new RegExp(`^${Math.floor((total / 500) * 100)}% — `));
});

/* ------------------------------- SOUL 上限可配 ------------------------------- */

test('SOUL 默认上限 3000，超限 save 被拒；setCharLimit 可热改但不越硬顶', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-muninn-soul-'));
  const soul = createSoulStore(dir);
  assert.equal(soul.get().limit, 3000);
  assert.throws(() => soul.save('s'.repeat(3001)), /exceeds 3000/);
  soul.save('s'.repeat(2900));
  assert.equal(soul.setCharLimit(1500), 1500);
  assert.equal(soul.get().limit, 1500);
  assert.throws(() => soul.save('s'.repeat(1600)), /exceeds 1500/);
  assert.equal(soul.setCharLimit(999999), 8000, '不得超过绝对硬顶');
  assert.equal(soul.setCharLimit(0), 8000, '非法值忽略');
});

test('createSoulStore 支持传入 charLimit', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-muninn-soul2-'));
  const soul = createSoulStore(dir, { charLimit: 1200 });
  assert.equal(soul.get().limit, 1200);
});

/* --------------------- planInjection：面板与渲染共用同一口径 --------------------- */

test('planInjection 报出每轨 injected/stored/dropped/cap，与渲染口径一致', async () => {
  const { planInjection } = await import('../src/snapshot.js');
  const { layout, store } = fixture({ keyCharLimit: 4000 });
  store.add('memory', 'm'.repeat(300));
  const long = 'k'.repeat(900);
  for (let i = 0; i < 4; i += 1) store.add('key', `${long}${i} [branch:main]`);

  const plan = planInjection({
    store, targets: ['memory', 'user', 'key'], branch: 'main', injectBudget: 9000, keyInjectCap: 2200,
  });
  assert.equal(plan.perTarget.memory.injected ?? plan.perTarget.memory.chars, 300);
  assert.ok(plan.perTarget.key.chars <= 2200, 'key 注入不得超上限');
  assert.ok(plan.perTarget.key.total > plan.perTarget.key.chars, '存量应大于注入量');
  assert.ok(plan.perTarget.key.dropped > 0);
  assert.equal(plan.perTarget.key.cap, 2200);
  assert.equal(plan.droppedTotal, plan.perTarget.key.dropped);
  assert.equal(plan.usedChars, plan.perTarget.memory.chars + plan.perTarget.user.chars + plan.perTarget.key.chars);
});

test('planInjection 无 store 时不抛错', async () => {
  const { planInjection } = await import('../src/snapshot.js');
  const plan = planInjection({ targets: ['memory'] });
  assert.equal(plan.usedChars, 0);
  assert.equal(plan.droppedTotal, 0);
});
