import assert from 'node:assert/strict';
import test from 'node:test';

import { createTurnLedger } from '../src/turn-ledger.js';

/**
 * A1：回合记忆账本。事件形状按 DSH 0.2.2-rc.5 实测：
 * tool/call → data { turn, step, callId, name, arguments }
 * tool/result → data { turn, step, message: { callId, isError } }
 */

const S = { id: 'session-a' };

function call(turn, name, args, { callId = `c${turn}`, seq = turn * 10 } = {}) {
  return { type: 'tool/call', seq, time: 1700000000000 + seq, data: { turn, step: 1, callId, name, arguments: args } };
}
function result(turn, callId, isError = false) {
  return { type: 'tool/result', seq: turn * 10 + 1, data: { turn, step: 1, message: { callId, isError } } };
}

test('只记 memory 相关工具，别的工具一律忽略', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'ops_bash', { command: 'ls' }));
  L.observe(S, call(1, 'web_search', { queries: ['x'] }));
  assert.equal(L.forSession('session-a').length, 0);
  L.observe(S, call(1, 'memory', { action: 'search', query: 'x' }));
  assert.equal(L.forSession('session-a').length, 1);
});

test('回合号直接取 data.turn，按回合过滤互不串台', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'search' }));
  L.observe(S, call(2, 'memory', { action: 'add', target: 'key', content: 'x' }));
  L.observe(S, call(2, 'memory', { action: 'search' }));
  assert.equal(L.forTurn('session-a', 1).length, 1);
  assert.equal(L.forTurn('session-a', 2).length, 2);
  assert.equal(L.forTurn('session-a', 3).length, 0);
});

test('读写分类：search 类算读，add/patch/remove 算写', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'search' }));
  L.observe(S, call(1, 'memory', { action: 'graph_search' }));
  L.observe(S, call(1, 'memory', { action: 'add', target: 'memory' }));
  L.observe(S, call(1, 'memory', { action: 'remove', target: 'memory' }));
  const s = L.summary('session-a', 1);
  assert.equal(s.reads, 2);
  assert.equal(s.written, 2);
  assert.deepEqual(s.targets, ['memory']);
});

test('batch 按 operations 计条数，含写动作即整批算写', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', {
    target: 'project',
    operations: [{ action: 'remove', old_text: 'a' }, { action: 'add', content: 'b' }],
  }));
  const items = L.forTurn('session-a', 1);
  assert.equal(items[0].batch, true);
  assert.equal(items[0].count, 2);
  assert.equal(items[0].kind, 'write');
  assert.equal(items[0].action, 'remove+add');
  assert.equal(L.summary('session-a', 1).written, 2);
});

test('arguments 是 JSON 字符串时也能解析', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', JSON.stringify({ action: 'add', target: 'key', content: 'x' })));
  const it = L.forTurn('session-a', 1)[0];
  assert.equal(it.action, 'add');
  assert.equal(it.target, 'key');
});

test('arguments 坏字符串 / 缺 action 时安全跳过，不抛错', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', '{bad json'));
  L.observe(S, call(1, 'memory', {}));
  L.observe(S, call(1, 'memory', null));
  assert.equal(L.forSession('session-a').length, 0);
});

test('tool/result 回填 ok：被门拦下的写计入 rejected，不算 written', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'add', target: 'memory' }, { callId: 'ok1' }));
  L.observe(S, result(1, 'ok1', false));
  L.observe(S, call(1, 'memory', { action: 'add', target: 'memory' }, { callId: 'bad1' }));
  L.observe(S, result(1, 'bad1', true));
  const s = L.summary('session-a', 1);
  assert.equal(s.written, 1);
  assert.equal(s.rejected, 1);
});

test('未知 callId 的 result 不炸；未收到 result 时 ok 为 null', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'add' }));
  L.observe(S, result(1, 'nonexistent', true));
  const it = L.forTurn('session-a', 1)[0];
  assert.equal(it.ok, null);
  // ok 未知时按已写计（宁可显示乐观也不谎报被拒）
  assert.equal(L.summary('session-a', 1).written, 1);
});

test('多会话隔离，且会话数超限淘汰最早的', () => {
  const L = createTurnLedger({ maxSessions: 2 });
  L.observe({ id: 's1' }, call(1, 'memory', { action: 'search' }));
  L.observe({ id: 's2' }, call(1, 'memory', { action: 'search' }));
  L.observe({ id: 's3' }, call(1, 'memory', { action: 'search' }));
  assert.equal(L.forSession('s1').length, 0, '最早的应被淘汰');
  assert.equal(L.forSession('s2').length, 1);
  assert.equal(L.forSession('s3').length, 1);
});

test('单会话环形上限生效，保留最近的', () => {
  const L = createTurnLedger({ maxPerSession: 3 });
  for (let i = 1; i <= 6; i += 1) L.observe(S, call(i, 'memory', { action: 'search' }));
  const items = L.forSession('session-a');
  assert.equal(items.length, 3);
  assert.deepEqual(items.map((x) => x.turn), [4, 5, 6]);
});

test('畸形事件不抛错（无 data / 无 session / 未知 type）', () => {
  const L = createTurnLedger();
  assert.doesNotThrow(() => {
    L.observe(undefined, undefined);
    L.observe(S, { type: 'turn/end' });
    L.observe(S, { type: 'tool/call' });
    L.observe(S, { type: 'tool/result', data: {} });
  });
  assert.equal(L.forSession('session-a').length, 0);
});

test('forSession 返回副本，外部改动不污染账本', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'search' }));
  const copy = L.forSession('session-a');
  copy[0].action = 'tampered';
  assert.equal(L.forSession('session-a')[0].action, 'search');
});

test('memory_review_status 也纳入（它是记忆闭环的一部分）', () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory_review_status', { action: 'complete' }));
  assert.equal(L.forTurn('session-a', 1).length, 1);
});

/* ------------------ /turns 路由：真实 handler + 假 req/res 走一遍 ------------------ */

function fakeReq(url, method = 'GET') {
  return { method, url, headers: { host: '127.0.0.1', origin: 'http://127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' } };
}
function fakeRes() {
  return {
    statusCode: null, headers: null, body: '',
    writeHead(s, h) { this.statusCode = s; this.headers = h; },
    end(b) { this.body = b ?? ''; },
    setHeader(k, v) { this.headers = { ...(this.headers || {}), [k]: v }; },
  };
}

async function turnsRoute(ledger) {
  const { createWebApi, buildRoutes } = await import('../src/web.js');
  const api = createWebApi({ turnLedger: ledger });
  const route = buildRoutes(api).find((r) => r.path.endsWith('/turns'));
  assert.ok(route, '/turns 路由必须注册');
  return route;
}

test('/turns 返回该回合的 items 与 summary', async () => {
  const L = createTurnLedger();
  L.observe(S, call(2, 'memory', { action: 'search' }));
  L.observe(S, call(2, 'memory', { action: 'add', target: 'key' }, { callId: 'w1' }));
  L.observe(S, result(2, 'w1', false));
  L.observe(S, call(3, 'memory', { action: 'search' }));

  const route = await turnsRoute(L);
  const res = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=session-a&turn=2'), res);
  assert.equal(res.statusCode, 200);
  const out = JSON.parse(res.body);
  assert.equal(out.ok, true);
  assert.equal(out.turn, 2);
  assert.equal(out.items.length, 2, '不能把别的回合串进来');
  assert.equal(out.summary.reads, 1);
  assert.equal(out.summary.written, 1);
});

test('/turns 缺 sessionId → 400；turn 非数字 → 400', async () => {
  const route = await turnsRoute(createTurnLedger());
  const a = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?turn=1'), a);
  assert.equal(a.statusCode, 400);
  const b = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=s&turn=abc'), b);
  assert.equal(b.statusCode, 400);
});

test('/turns 只接受 GET', async () => {
  const route = await turnsRoute(createTurnLedger());
  const res = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=s&turn=1', 'POST'), res);
  assert.equal(res.statusCode, 405);
});

test('/turns 无账本时如实报 available:false，不假装有空数据', async () => {
  const route = await turnsRoute(undefined);
  const res = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=s&turn=1'), res);
  assert.equal(res.statusCode, 200);
  const out = JSON.parse(res.body);
  assert.equal(out.available, false);
  assert.deepEqual(out.items, []);
});

test('/turns 参与 ETag 协商：同回合重复请求回 304', async () => {
  const L = createTurnLedger();
  L.observe(S, call(1, 'memory', { action: 'search' }));
  const route = await turnsRoute(L);
  const first = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=session-a&turn=1'), first);
  assert.equal(first.statusCode, 200);
  const tag = first.headers.etag;
  assert.ok(tag, '/turns 应带 etag');
  const second = fakeRes();
  const req = fakeReq('/api/dsh-memory-notes/turns?sessionId=session-a&turn=1');
  req.headers['if-none-match'] = tag;
  await route.handler(req, second);
  assert.equal(second.statusCode, 304);
  assert.equal(second.body, '');
});

/* -------------------- A2：回复正文捕获 + 一键存入候选正文 -------------------- */

test('extractReplyText 支持字符串与 block 数组，只取 text 块', async () => {
  const { extractReplyText } = await import('../src/turn-ledger.js');
  assert.equal(extractReplyText({ content: 'plain' }), 'plain');
  assert.equal(
    extractReplyText({ content: [{ type: 'text', text: 'a' }, { type: 'tool-call' }, { type: 'text', text: 'b' }] }),
    'a\nb',
  );
  assert.equal(extractReplyText({ content: [{ type: 'text', text: 'only' }] }), 'only');
  assert.equal(extractReplyText({}), '');
  assert.equal(extractReplyText(null), '');
});

test('extractReplyText 截断到上限，避免把整篇塞进内存账本', async () => {
  const { extractReplyText } = await import('../src/turn-ledger.js');
  const out = extractReplyText({ content: 'x'.repeat(9000) });
  assert.equal(out.length, 4000);
});

test('assistant/message 落进 replyText；缺 id 或空正文则不记', () => {
  const L = createTurnLedger();
  const msg = (id, content) => ({
    type: 'assistant/message', seq: 5, data: { turn: 4, step: 1, message: { id, content } },
  });
  L.observe(S, msg('m1', [{ type: 'text', text: '结论：先收敛存量再降额度' }]));
  assert.equal(L.replyText('session-a', 'm1'), '结论：先收敛存量再降额度');
  L.observe(S, msg('', 'no id'));
  L.observe(S, msg('m2', []));
  assert.equal(L.replyText('session-a', 'm2'), '');
  assert.equal(L.replyText('session-a', 'unknown'), '');
  assert.equal(L.replyText('other-session', 'm1'), '', '会话之间不串');
});

test('回复正文不影响记忆读写账（两条独立通道）', () => {
  const L = createTurnLedger();
  L.observe(S, { type: 'assistant/message', data: { turn: 1, message: { id: 'm1', content: 'hi' } } });
  assert.equal(L.forSession('session-a').length, 0, '回复不该被当成记忆动作');
});

test('/turns 带 messageId 时回 reply；不带则不回该字段', async () => {
  const L = createTurnLedger();
  L.observe(S, { type: 'assistant/message', data: { turn: 1, message: { id: 'mid-9', content: '一条结论' } } });
  const route = await turnsRoute(L);

  const withId = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=session-a&turn=1&messageId=mid-9'), withId);
  const a = JSON.parse(withId.body);
  assert.equal(a.reply, '一条结论');
  assert.equal(a.messageId, 'mid-9');

  const withoutId = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=session-a&turn=1'), withoutId);
  const b = JSON.parse(withoutId.body);
  assert.equal(b.reply, undefined);
  assert.equal(b.messageId, undefined);
});

test('/turns 命中不了的 messageId 回空串（客户端退化为手填）', async () => {
  const route = await turnsRoute(createTurnLedger());
  const res = fakeRes();
  await route.handler(fakeReq('/api/dsh-memory-notes/turns?sessionId=s&turn=1&messageId=nope'), res);
  assert.equal(JSON.parse(res.body).reply, '');
});
