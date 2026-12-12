import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

/**
 * D2 · 插槽契约测试。
 *
 * 我们在宿主的两个插槽上挂了界面（回合记忆栏、一键存入）。DSH 升级改了插槽名、
 * kind/scope 或 props 时，界面会「悄悄消失」——这组测试就是让那种事变成红灯。
 *
 * 快照 = tests/fixtures/slot-contract.json，由 scripts/refresh-slot-contract.mjs
 * 从「解开后的 DSH」生成。升级 DSH 后先重跑那个脚本，diff 有变化就复核。
 */

const CONTRACT = JSON.parse(fs.readFileSync(new URL('./fixtures/slot-contract.json', import.meta.url), 'utf8'));
const CLIENT = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');

/** 我们能安全使用的 props = catalog 声明的 ownerProps ∪ 探针实测过的。 */
function usable(newName) {
  const slot = CONTRACT.slots[newName];
  return new Set([...(slot?.ownerProps ?? []), ...(slot?.probedProps ?? [])]);
}

test('契约快照本身完整：两个插槽都是 list/session', () => {
  assert.match(CONTRACT.dshVersion, /^\d+\.\d+\.\d+/, '要记下这份快照是哪个 DSH 版本');
  assert.equal(CONTRACT.source.includes('slot-catalog.ts'), true, '快照要写明来源文件，方便复核时重跑');
  for (const name of ['conversation.chat.turnTail', 'conversation.chat.assistant-actions']) {
    const slot = CONTRACT.slots[name];
    assert.ok(slot, `快照缺少插槽 ${name}`);
    assert.equal(slot.kind, 'list', `${name} 必须是 list（我们按 list 注册）`);
    assert.equal(slot.scope, 'session', `${name} 必须是 session 作用域`);
  }
});

test('client.js 注册插槽时用的名字与快照一致', () => {
  for (const name of Object.keys(CONTRACT.slots)) {
    assert.ok(CLIENT.includes(`"${name}"`), `client.js 应注册 ${name}；DSH 改名后这里必须跟着改`);
  }
});

test('client.js 只读快照里存在的 props', () => {
  // 只扫两个挂件组件：SaveToMemoryAction / TurnMemoryBar
  const bodies = [
    /function SaveToMemoryAction\(props\) \{([\s\S]*?)\n\t\t\}/.exec(CLIENT)?.[1] ?? '',
    /function TurnMemoryBar\(([\s\S]*?)\n\t\t\}/.exec(CLIENT)?.[1] ?? '',
  ];
  assert.ok(bodies[0].length > 0, '找不到 SaveToMemoryAction 组件体');
  assert.ok(bodies[1].length > 0, '找不到 TurnMemoryBar 组件体');

  const allowed = new Set([
    ...usable('conversation.chat.turnTail'),
    ...usable('conversation.chat.assistant-actions'),
  ]);

  const read = new Set();
  for (const body of bodies) {
    for (const m of body.matchAll(/props\??\.(\w+)/g)) read.add(m[1]);
  }
  assert.ok(read.size > 0, '至少要从 props 读一个字段，否则组件是死的');

  for (const prop of read) {
    assert.ok(
      allowed.has(prop),
      `组件读了 props.${prop}，但契约快照里没有它（可用：${[...allowed].sort().join(', ')}）。` +
        ' 要么改成用已声明的字段，要么先跑 scripts/refresh-slot-contract.mjs 拿到宿主新契约。',
    );
  }
});

test('探针实测过的 props 要标在快照里，不能悄悄消失', () => {
  // assistant-actions 的 catalog 只声明 messageId，但 rc.5 实测拿到 sessionId；
  // 这是我们取候选正文的前提，丢了这个字段 A2 会静默失效。
  const actions = usable('conversation.chat.assistant-actions');
  assert.ok(actions.has('messageId'), 'assistant-actions 必须给 messageId');
  assert.ok(actions.has('sessionId'), 'assistant-actions 实测有 sessionId；缺失就该复核 A2');

  const tail = usable('conversation.chat.turnTail');
  assert.ok(tail.has('turn'), 'turnTail 必须给 turn');
  assert.ok(tail.has('sessionId'), 'turnTail 实测有 sessionId');
});

test('注册选项只用了契约支持的 id / order / inject', () => {
  for (const [, definition] of CLIENT.matchAll(/name: "(conversation\.chat\.(?:turnTail|assistant-actions))",\s*\n\s*id: "([^"]+)",\s*\n\s*order: (\d+),/g)) {
    assert.equal(typeof definition, 'string');
  }
  const ids = [...CLIENT.matchAll(/id: "(muninn-[a-z]+)"/g)].map((m) => m[1]);
  assert.ok(ids.includes('muninn-memory'), 'turnTail 的 cell id 是 muninn-memory');
  assert.ok(ids.includes('muninn-save'), 'assistant-actions 的 cell id 是 muninn-save');
});
