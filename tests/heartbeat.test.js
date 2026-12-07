import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  MAX_BACKOFF_MINUTES,
  MAX_POKE_CHARS,
  createHeartbeatStore,
  isValidExpectId,
  sanitizePokeText,
} from '../src/heartbeat/store.js';
import { evaluateGate, isWithinWindow } from '../src/heartbeat/gate.js';
import { createHeartbeatEngine } from '../src/heartbeat/wake.js';
import { heartbeatToolDefinition } from '../src/heartbeat/tool.js';
import { createWebApi } from '../src/web.js';
import { MemoryStore } from '../src/store.js';

function mkTempDir(prefix = 'dsh-hb-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('heartbeat store: 严格校验 expect ID 阻断路径穿越', () => {
  assert.equal(isValidExpectId('exp_123-abc'), true);
  assert.equal(isValidExpectId('../escape'), false);
  assert.equal(isValidExpectId('a/b'), false);
  assert.equal(isValidExpectId('a b'), false);
  assert.equal(isValidExpectId(''), false);

  const dir = mkTempDir();
  const store = createHeartbeatStore({ dir });
  assert.throws(() => store.saveExpectation({ id: '../bad', due_at: new Date().toISOString() }), /Invalid expectation id/);
});

test('heartbeat store: state.json 损坏时备份 state.json.corrupt-* 并触发 STATE_CORRUPT 停机且绝不覆盖', () => {
  const dir = mkTempDir();
  const statePath = path.join(dir, 'pending', 'heartbeat', 'state.json');
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  const rawCorrupt = '{broken json!!!';
  fs.writeFileSync(statePath, rawCorrupt, 'utf8');

  const store = createHeartbeatStore({ dir });
  const loaded = store.loadState(new Date('2026-12-07T10:00:00+08:00'));
  assert.equal(loaded.corrupt, true);
  assert.ok(loaded.corrupt_backup && fs.existsSync(loaded.corrupt_backup));
  assert.match(path.basename(loaded.corrupt_backup), /^state\.json\.corrupt-/);
  assert.equal(fs.readFileSync(loaded.corrupt_backup, 'utf8'), rawCorrupt);
  // 原文件绝不被空状态覆盖
  assert.equal(fs.readFileSync(statePath, 'utf8'), rawCorrupt);
  assert.throws(() => store.saveState(loaded.state), /STATE_CORRUPT/);
});

test('heartbeat gate: 活跃时段（含跨午夜）与多闸门顺序评估', () => {
  assert.equal(isWithinWindow('09:00-23:00', new Date(2026, 11, 7, 10, 30)), true);
  assert.equal(isWithinWindow('09:00-23:00', new Date(2026, 11, 7, 8, 59)), false);
  assert.equal(isWithinWindow('22:00-02:00', new Date(2026, 11, 7, 23, 30)), true);
  assert.equal(isWithinWindow('22:00-02:00', new Date(2026, 11, 8, 1, 15)), true);
  assert.equal(isWithinWindow('22:00-02:00', new Date(2026, 11, 8, 12, 0)), false);

  const now = new Date(2026, 11, 7, 14, 0, 0);
  const dueExp = {
    id: 'e1',
    revision: 1,
    status: 'pending',
    due_at: new Date(now.getTime() - 60_000).toISOString(),
    expires_at: new Date(now.getTime() + 60 * 60_000).toISOString(),
  };
  const baseState = {
    config: { enabled: true, window: '09:00-23:00', proactive_per_day: 2 },
    brake: false,
    today: '2026-12-07',
    today_count: 0,
    waiting_reply: false,
    backoff_until: null,
    dispatched: {},
  };

  assert.equal(evaluateGate({ state: baseState, corrupt: true, expectations: [dueExp], now }).reason, 'STATE_CORRUPT');
  assert.equal(evaluateGate({ state: { ...baseState, config: { ...baseState.config, enabled: false } }, expectations: [dueExp], now }).reason, 'DISABLED');
  assert.equal(evaluateGate({ state: { ...baseState, brake: true }, expectations: [dueExp], now }).reason, 'BRAKE');
  assert.equal(evaluateGate({ state: { ...baseState, today_count: 2 }, expectations: [dueExp], now }).reason, 'QUOTA_EXHAUSTED');
  assert.equal(evaluateGate({ state: { ...baseState, backoff_until: new Date(now.getTime() + 60_000).toISOString() }, expectations: [dueExp], now }).reason, 'BACKOFF');
  assert.equal(evaluateGate({ state: { ...baseState, waiting_reply: true }, expectations: [dueExp], now }).reason, 'WAITING_REPLY');
  assert.equal(evaluateGate({ state: baseState, expectations: [dueExp], now }).allow, true);
});

test('heartbeat wake: 精确一次防重 + accepted 与 delivered 分离 + 真人回复解锁 + API 脱敏', async () => {
  const dir = mkTempDir();
  let fakeNow = new Date(2026, 11, 7, 14, 0, 0);
  const calls = [];

  const engine = createHeartbeatEngine({
    dir,
    now: () => fakeNow,
    inject: async ({ sessionKey, prompt, requestId }) => {
      calls.push({ sessionKey, prompt, requestId });
      // 模拟宿主接受但尚未确认送达
      return { accepted: true, deliveryStatus: 'pending' };
    },
  });

  engine.saveConfig({ enabled: true, window: '09:00-23:00', proactive_per_day: 3, receipt_deadline_minutes: 10 });
  engine.createExpectation({
    id: 'check_deploy',
    sessionKey: 'dsh-im-session-secret-12345',
    why: '确认部署是否成功',
    delayMinutes: 0,
  });

  const r1 = await engine.tick();
  assert.equal(r1.ok, true);
  assert.equal(r1.fired, true);
  assert.equal(r1.status, 'accepted');
  assert.equal(r1.delivery_status, 'pending');
  assert.equal(calls.length, 1);

  // 状态应进入 waiting_reply，且脱敏输出中绝不包含 session_key 或 prompt
  const status1 = engine.getStatus();
  assert.equal(status1.waiting_reply, true);
  assert.equal(status1.today_count, 1);
  assert.equal(status1.last_inject.status, 'accepted');
  assert.equal(status1.last_inject.delivery_status, 'pending');
  const serialized = JSON.stringify(status1);
  assert.equal(serialized.includes('dsh-im-session-secret-12345'), false);
  assert.equal(serialized.includes('[heartbeat-wake]'), false);

  // 机器人/自身/内部/心跳消息不得解锁 waiting_reply
  assert.equal(engine.onUserMessage({ isBot: true }).unlocked, false);
  assert.equal(engine.onUserMessage({ isSelf: true }).unlocked, false);
  assert.equal(engine.onUserMessage({ isInternal: true }).unlocked, false);
  assert.equal(engine.onUserMessage({ source: 'heartbeat' }).unlocked, false);
  assert.equal(engine.getStatus().waiting_reply, true);

  // 真人消息自动解锁
  assert.equal(engine.onUserMessage({ role: 'user', source: 'gateway' }).unlocked, true);
  assert.equal(engine.getStatus().waiting_reply, false);

  // 同一个 (id, revision) 绝不再次敲醒
  const r2 = await engine.tick();
  assert.equal(r2.fired, false);
  assert.equal(calls.length, 1);

  // 超过回执截止时间后自动把 pending 核对为 unknown（绝不当作 delivered）
  fakeNow = new Date(fakeNow.getTime() + 11 * 60_000);
  await engine.tick();
  assert.equal(engine.getStatus().last_inject.delivery_status, 'unknown');
});

test('heartbeat wake: 宿主抛错时保守记 unknown + 指数退避上限 360 分钟且绝不重发 + 日志脱敏', async () => {
  const dir = mkTempDir();
  let fakeNow = new Date(2026, 11, 7, 10, 0, 0);
  let injectCount = 0;

  const engine = createHeartbeatEngine({
    dir,
    now: () => fakeNow,
    inject: async () => {
      injectCount += 1;
      throw new Error('EACCES C:\\Users\\secret\\private.key failed');
    },
  });

  engine.saveConfig({ enabled: true, window: '00:00-23:59', proactive_per_day: 20 });

  const expectedBackoffs = [15, 30, 60, 120, 240, 360, 360];
  for (let i = 0; i < expectedBackoffs.length; i++) {
    engine.createExpectation({
      id: `fail_${i}`,
      sessionKey: `secret-session-${i}`,
      why: 'test failure backoff',
      delayMinutes: 0,
    });
    const res = await engine.tick();
    assert.equal(res.status, 'unknown');
    assert.equal(res.backoff_minutes, expectedBackoffs[i]);
    assert.ok(res.backoff_minutes <= MAX_BACKOFF_MINUTES);

    // 退避期内不会触发
    const blocked = await engine.tick();
    assert.equal(blocked.fired, false);
    assert.equal(blocked.reason, 'BACKOFF');

    // 快进到退避解除之后
    fakeNow = new Date(fakeNow.getTime() + (expectedBackoffs[i] + 1) * 60_000);
  }

  assert.equal(injectCount, expectedBackoffs.length);
  // 诊断日志与 API 绝不泄露异常路径或 session_key
  const dump = JSON.stringify(engine.getStatus());
  assert.equal(dump.includes('private.key'), false);
  assert.equal(dump.includes('secret-session-'), false);
});

test('heartbeat poke & clearWaiting: 800 字截断与控制字符剥离，clearWaiting 不重置配额与退避', async () => {
  const dirty = `hello\u0000\u0007world${'a'.repeat(900)}`;
  const clean = sanitizePokeText(dirty);
  assert.equal(clean.length, MAX_POKE_CHARS);
  assert.equal(clean.includes('\u0000'), false);

  const dir = mkTempDir();
  const now = new Date(2026, 11, 7, 15, 0, 0);
  let capturedPrompt = '';
  const engine = createHeartbeatEngine({
    dir,
    now: () => now,
    inject: async ({ prompt }) => {
      capturedPrompt = prompt;
      return { accepted: true, delivered: true };
    },
  });
  engine.saveConfig({ enabled: true, window: '09:00-23:00', proactive_per_day: 5 });
  engine.setPoke('提醒看一下 CI 构建结果');
  assert.equal(engine.getStatus().has_pending_poke, true);

  engine.createExpectation({ id: 'ci_check', sessionKey: 'sess-1', why: 'CI', delayMinutes: 0 });
  const r = await engine.tick();
  assert.equal(r.fired, true);
  assert.equal(r.delivery_status, 'delivered');
  assert.match(capturedPrompt, /提醒看一下 CI 构建结果/);
  assert.equal(engine.getStatus().has_pending_poke, false);
  assert.equal(engine.getStatus().history.total, 1);

  // 手动 clearWaiting 仅清除等待锁，不重置 today_count 与 history
  engine.clearWaiting();
  const st = engine.getStatus();
  assert.equal(st.waiting_reply, false);
  assert.equal(st.today_count, 1);
  assert.equal(st.history.total, 1);
});

test('heart_followup_create 工具与 web API 集成', async () => {
  const dir = mkTempDir();
  const store = new MemoryStore({ dir });
  const engine = createHeartbeatEngine({ dir });
  const tool = heartbeatToolDefinition({ heartbeat: engine });

  const res = tool.execute(
    { why: '明早确认方案', delay_minutes: 60, id: 'plan_followup' },
    { session: { id: 'sess-xyz' } },
  );
  assert.equal(res.success, true);
  assert.equal(res.id, 'plan_followup');
  assert.equal(res.revision, 1);

  const api = createWebApi({ store, heartbeat: engine });
  const getRes = api.heartbeatGet();
  assert.equal(getRes.ok, true);
  assert.equal(getRes.heartbeat.expectations.length, 1);
  assert.equal(getRes.heartbeat.expectations[0].id, 'plan_followup');

  const cancelRes = await api.heartbeatAction({ action: 'cancel_expect', id: 'plan_followup' });
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.heartbeat.expectations[0].status, 'cancelled');
});

test('生态增强：专注模式定时暂停与到期自动恢复 + 活跃冷却 + 会话白名单', async () => {
  const dir = mkTempDir();
  const baseMs = Date.UTC(2026, 5, 10, 6, 0, 0); // 14:00 CST (within 09:00-23:00)
  let currentMs = baseMs;
  const sent = [];

  const engine = createHeartbeatEngine({
    dir,
    now: () => new Date(currentMs),
    inject: async ({ sessionKey, prompt }) => {
      sent.push({ sessionId: sessionKey, prompt });
      return { accepted: true, requestId: 'req-eco' };
    },
  });

  engine.saveConfig({
    enabled: true,
    window: '00:00-23:59',
    proactive_per_day: 5,
    cooldown_minutes: 15,
    allowed_sessions: ['sess-allowed'],
  });

  // 1) 创建两条到期期待点：一条在白名单内，一条不在白名单内
  engine.createExpectation({ id: 'exp_blocked', why: '不在白名单内', dueAt: new Date(baseMs - 60_000).toISOString(), sessionKey: 'sess-other' });
  engine.createExpectation({ id: 'exp_ok', why: '在白名单内', dueAt: new Date(baseMs - 60_000).toISOString(), sessionKey: 'sess-allowed' });

  // 2) 开启专注模式 60 分钟 -> 应被 FOCUS_MODE 拦住
  const focusRes = engine.setFocus(60);
  assert.ok(focusRes.focus_until);
  assert.equal(engine.getStatus().focus_remaining_minutes, 60);
  const tickFocus = await engine.tick();
  assert.equal(tickFocus.fired, false);
  assert.equal(tickFocus.reason, 'FOCUS_MODE');

  // 3) 61 分钟后专注自动到期；此时模拟用户刚发过真实消息 -> 应被 ACTIVE_COOLDOWN 拦住
  currentMs = baseMs + 61 * 60_000;
  engine.onUserMessage('sess-allowed');
  const tickCool = await engine.tick();
  assert.equal(tickCool.fired, false);
  assert.equal(tickCool.reason, 'ACTIVE_COOLDOWN');

  // 4) 再过 16 分钟冷却结束 -> 仅唤醒白名单内的 sess-allowed（跳过 sess-other）
  currentMs += 16 * 60_000;
  const tickPass = await engine.tick();
  assert.equal(tickPass.fired, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].sessionId, 'sess-allowed');
  assert.equal(engine.getStatus().focus_remaining_minutes, 0);
});
