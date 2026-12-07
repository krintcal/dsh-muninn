import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { MemoryStore } from '../src/store.js';
import { createMetaStore } from '../src/meta.js';
import { createWebApi } from '../src/web.js';
import { createSlidingDebouncer } from '../src/gateway/debounce.js';
import { createGatewayBridge, isInQuietHours, splitNaturalSegments } from '../src/gateway/bridge.js';
import { encodeQrSvgPath } from '../src/gateway/qr.js';

function tmpDir(prefix = 'muninn-gw-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Gateway: 滑动静默窗口连发 3 条文本+图片自动重置计时器，停手后只触发 1 次合并', async () => {
  const flushed = [];
  const deb = createSlidingDebouncer({
    timeoutMs: 60,
    onFlush: (key, payload) => flushed.push({ key, ...payload }),
  });

  const r1 = deb.ingest('wx1', { text: '在吗' });
  assert.equal(r1.kind, 'buffered');
  await new Promise((r) => setTimeout(r, 35));

  // 第 2 条到达：重置计时器，不抢发！
  const r2 = deb.ingest('wx1', { text: '帮我看下这张图', media: [{ kind: 'image', path: '/tmp/a.png' }] });
  assert.equal(r2.kind, 'buffered');
  assert.equal(flushed.length, 0);
  await new Promise((r) => setTimeout(r, 35));

  // 第 3 条到达：再次重置计时器
  const r3 = deb.ingest('wx1', { text: '就是昨晚报错那个' });
  assert.equal(r3.kind, 'buffered');
  assert.equal(flushed.length, 0);

  // 停手超过 60ms 后一次性合并提交
  await new Promise((r) => setTimeout(r, 95));
  assert.equal(flushed.length, 1);
  assert.equal(flushed[0].count, 3);
  assert.equal(flushed[0].text, '在吗\n帮我看下这张图\n就是昨晚报错那个');
  assert.equal(flushed[0].media.length, 1);
  deb.dispose();
});

test('Gateway: 末尾 !! 立即合并提交，静默窗口为 0 时即时触发', () => {
  const deb = createSlidingDebouncer({ timeoutMs: 5000 });
  assert.equal(deb.ingest('wx1', { text: '第一句' }).kind, 'buffered');
  const res = deb.ingest('wx1', { text: '第二句!!' });
  assert.equal(res.kind, 'flushed');
  assert.equal(res.text, '第一句\n第二句');
  assert.equal(deb.has('wx1'), false);

  deb.setTimeoutMs(0);
  const immediate = deb.ingest('wx1', { text: '即时消息' });
  assert.equal(immediate.kind, 'flushed');
  assert.equal(immediate.text, '即时消息');
  deb.dispose();
});

test('Gateway: 夜间免打扰跨午夜时段判定与自然分段', () => {
  const cfg = { quietHoursEnabled: true, quietStart: '23:30', quietEnd: '08:00' };
  assert.equal(isInQuietHours(cfg, new Date(2026, 11, 6, 23, 45)), true);
  assert.equal(isInQuietHours(cfg, new Date(2026, 11, 6, 3, 10)), true);
  assert.equal(isInQuietHours(cfg, new Date(2026, 11, 6, 14, 0)), false);

  const segs = splitNaturalSegments('第一段\n\n第二段\n\n第三段\n\n第四段', 3);
  assert.equal(segs.length, 3);
  assert.equal(segs[2], '第三段\n\n第四段');
});

test('Gateway: 零依赖 QR SVG 编码器正确生成微信 URL 二维码路径', () => {
  const qr = encodeQrSvgPath('https://liteapp.weixin.qq.com/q/test-muninn-gateway-123456');
  assert.ok(qr);
  assert.ok(qr.viewSize >= 29);
  assert.ok(qr.path.startsWith('M'));
  assert.ok(qr.path.length > 200);
});

test('Gateway: 微信快捷指令 /debounce /quiet /remember /status 与 Web API 热配置联动', async () => {
  const dir = tmpDir();
  const store = new MemoryStore({ dir });
  const meta = createMetaStore(dir);
  const sent = [];

  const bridge = createGatewayBridge({
    stateDir: dir,
    store,
    meta,
    channelFactory: () => ({
      start: () => {},
      stop: async () => {},
      startQrLogin: async () => {},
      logout: async () => {},
      sendText: async (to, text) => sent.push({ to, text }),
      sendTyping: async () => {},
      getStatus: () => ({ status: 'connected', statusMessage: '微信已连接', connected: true, hasToken: true, allowedUserId: 'u1', qrUrl: '', qrSvg: null, lastError: '' }),
    }),
  });

  await bridge.onInboundMessage({ chatId: 'u1', userId: 'u1', text: '/debounce 9', messageId: 'm1' });
  assert.equal(bridge.getStatus().config.debounceSecs, 9);
  assert.match(sent.at(-1).text, /9 秒/);

  await bridge.onInboundMessage({ chatId: 'u1', userId: 'u1', text: '/remember 下周三前提交网关方案 7d', messageId: 'm2' });
  assert.ok(store.entries('memory').includes('下周三前提交网关方案'));
  const mrec = meta.get('memory', '下周三前提交网关方案');
  assert.equal(mrec.ttl_kind, 'temporary');
  assert.ok(mrec.valid_to > Date.now());

  const api = createWebApi({ store, gateway: bridge });
  const saved = await api.gatewayAction({ action: 'save_config', config: { debounceSecs: 12, segmentReply: true } });
  assert.equal(saved.ok, true);
  assert.equal(saved.gateway.config.debounceSecs, 12);
  assert.equal(saved.gateway.config.segmentReply, true);

  await bridge.dispose();
});

test('Gateway: 端到端对齐 DSH agents.create / followup / assistant/message 契约并回发微信', async () => {
  const dir = tmpDir();
  const store = new MemoryStore({ dir });
  const sent = [];
  const listeners = [];
  let createdOpts = null;
  let followMsg = null;

  const mockCtx = {
    on(evt, fn) {
      if (evt === 'session/event') listeners.push(fn);
      return () => {};
    },
    get(name) {
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'workbuddy', model: 'deepseek-v4.1-flash' }) };
      if (name === 'agents') {
        return {
          async create(opts) {
            createdOpts = opts;
            return {
              agent: {
                session: { id: opts.sessionId },
                followup(msg) {
                  followMsg = msg;
                  // 模拟 DSH 宿主发射 assistant/message 与 turn/end
                  for (const fn of listeners) {
                    fn({ id: opts.sessionId }, {
                      type: 'assistant/message',
                      surfaceOp: 'append',
                      data: { message: { content: [{ type: 'text', text: '收到啦，博士！' }] } },
                    });
                    fn({ id: opts.sessionId }, { type: 'turn/end', data: { turn: 1 } });
                  }
                },
              },
              dispose: async () => {},
            };
          },
        };
      }
      return undefined;
    },
  };

  const bridge = createGatewayBridge({
    ctx: mockCtx,
    stateDir: dir,
    cwd: dir,
    store,
    channelFactory: () => ({
      start: () => {},
      stop: async () => {},
      startQrLogin: async () => {},
      logout: async () => {},
      sendText: async (to, text) => sent.push({ to, text }),
      sendTyping: async () => {},
      getStatus: () => ({ status: 'connected', statusMessage: '微信已连接', connected: true, hasToken: true, allowedUserId: 'u1', qrUrl: '', qrSvg: null, lastError: '' }),
    }),
  });

  bridge.saveConfig({ debounceSecs: 0 });
  await bridge.onInboundMessage({ chatId: 'u1', userId: 'u1', text: '测试回复', messageId: 'm-e2e-1' });
  await new Promise((r) => setTimeout(r, 30));

  assert.ok(createdOpts.sessionId.startsWith('dsh-im-session-'));
  assert.equal(createdOpts.agentOptions.model, 'deepseek-v4.1-flash');
  assert.equal(followMsg.role, 'user');
  assert.equal(followMsg.content[0].text, '测试回复');
  assert.ok(sent.some((s) => s.to === 'u1' && s.text === '收到啦，博士！'));

  await bridge.dispose();
});
