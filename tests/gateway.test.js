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
import { createDaemonController } from '../src/gateway/daemon.js';
import { gatewayToolDefinition } from '../src/gateway/tool.js';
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

test('gateway bridge: 桌面端/心跳主动回合自动投递微信 + NO_REPLY 静默 + im_send 工具主动汇报', async () => {
  const dir = tmpDir('muninn-gw-proactive-');
  const sent = [];
  const listeners = [];
  const mockCtx = {
    on(event, fn) {
      if (event === 'session/event') listeners.push(fn);
      return () => {};
    },
    get() {
      return undefined;
    },
  };

  const bridge = createGatewayBridge({
    ctx: mockCtx,
    stateDir: dir,
    cwd: dir,
    channelFactory: () => ({
      start: () => {},
      stop: async () => {},
      startQrLogin: async () => {},
      logout: async () => {},
      sendText: async (to, text) => sent.push({ to, text }),
      sendTyping: async () => {},
      getStatus: () => ({
        status: 'connected',
        statusMessage: '微信已连接',
        connected: true,
        hasToken: true,
        allowedUserId: 'wx-user-1',
        qrUrl: '',
        qrSvg: null,
        lastError: '',
      }),
    }),
  });

  // 1) 创建一个绑定的微信窗口（未收到微信入站消息，模拟桌面端直接对话或心跳唤醒）
  const win = await bridge.createWindow({ chatId: 'wx-user-1', platform: 'weixin', title: '主动汇报测试' });

  // 2) 模拟工具调用过渡语 + 最终正文 + turn/end
  for (const fn of listeners) {
    fn({ id: win.sessionId }, { type: 'turn/start', data: { turn: 1 } });
    fn({ id: win.sessionId }, {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: '我先查一下' }, { type: 'tool-call', name: 'check' }] } },
    });
    fn({ id: win.sessionId }, {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: '构建已完成，全部测试通过。' }] } },
    });
    fn({ id: win.sessionId }, { type: 'turn/end', data: { turn: 1 } });
  }
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'wx-user-1');
  assert.equal(sent[0].text, '构建已完成，全部测试通过。');

  // 3) 模拟连续第二回合（无 activeReplies，检验不丢消息）
  for (const fn of listeners) {
    fn({ id: win.sessionId }, { type: 'turn/start', data: { turn: 2 } });
    fn({ id: win.sessionId }, {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: '第二条主动汇报。' }] } },
    });
    fn({ id: win.sessionId }, { type: 'turn/end', data: { turn: 2 } });
  }
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 2);
  assert.equal(sent[1].text, '第二条主动汇报。');

  // 4) 模拟 NO_REPLY 静默协议：不应发送
  for (const fn of listeners) {
    fn({ id: win.sessionId }, { type: 'turn/start', data: { turn: 3 } });
    fn({ id: win.sessionId }, {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: 'NO_REPLY' }] } },
    });
    fn({ id: win.sessionId }, { type: 'turn/end', data: { turn: 3 } });
  }
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(sent.length, 2);

  // 5) 测试 im_send 工具主动发消息
  const imTool = gatewayToolDefinition({ gateway: bridge });
  const toolRes = await imTool.execute({ text: '定时任务汇报：晚报已就绪' });
  assert.equal(toolRes.success, true);
  assert.equal(toolRes.chatId, 'wx-user-1');
  assert.equal(sent.length, 3);
  assert.equal(sent[2].text, '定时任务汇报：晚报已就绪');

  await bridge.dispose();
});

test('gateway daemon: Windows 开机自启开关注册/查询/移除与非 Windows 降级', () => {
  let installed = false;
  const envLog = [];
  const ctrl = createDaemonController({
    platform: 'win32',
    profileName: 'desktop',
    port: 9072,
    dshHome: "C:\\mock-dsh\\user's’dir",
    runner: (_bin, args, extraEnv) => {
      envLog.push({ args, extraEnv });
      const script = String(args[args.length - 1] || '');
      if (script.includes('STATE:')) {
        return { status: 0, stdout: installed ? 'STATE:3\n' : 'MISSING\n', stderr: '' };
      }
      if (script.includes('Register-ScheduledTask')) {
        // 确认路径通过环境变量传入，未拼接进 -Command
        assert.equal(extraEnv.MUNINN_DSH_HOME, "C:\\mock-dsh\\user's’dir");
        assert.ok(!script.includes("user's"));
        installed = true;
        return { status: 0, stdout: '', stderr: '' };
      }
      if (script.includes('DeleteTask')) {
        const was = installed;
        installed = false;
        return { status: 0, stdout: was ? 'DELETED\n' : 'MISSING\n', stderr: '' };
      }
      return { status: 1, stdout: '', stderr: 'unknown' };
    },
  });

  assert.equal(ctrl.getStatus().supported, true);
  assert.equal(ctrl.getStatus().enabled, false);

  const onRes = ctrl.setAutoStart(true);
  assert.equal(onRes.ok, true);
  assert.equal(onRes.enabled, true);
  assert.equal(ctrl.refreshStatus().enabled, true);

  const offRes = ctrl.setAutoStart(false);
  assert.equal(offRes.ok, true);
  assert.equal(offRes.enabled, false);
  assert.equal(ctrl.refreshStatus().enabled, false);

  const linuxCtrl = createDaemonController({ platform: 'linux' });
  assert.equal(linuxCtrl.getStatus().supported, false);
  assert.equal(linuxCtrl.setAutoStart(true).ok, false);
});

test('sliding debouncer: 连续消息每次刷新等待时间并在静默结束后一次性合并发送', async () => {
  const flushed = [];
  const deb = createSlidingDebouncer({
    timeoutMs: 80,
    onFlush: (key, payload) => flushed.push({ key, payload }),
  });

  const r1 = deb.ingest('c1', { text: '第一句' });
  assert.equal(r1.kind, 'buffered');
  assert.equal(r1.refreshed, false);
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(flushed.length, 0);

  // 新消息刷新倒计时
  const r2 = deb.ingest('c1', { text: '第二句' });
  assert.equal(r2.kind, 'buffered');
  assert.equal(r2.refreshed, true);
  assert.equal(r2.refreshCount, 1);
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(flushed.length, 0);

  // 第三条再次刷新倒计时
  const r3 = deb.ingest('c1', { text: '第三句' });
  assert.equal(r3.refreshCount, 2);
  assert.equal(deb.getPendingDetails()[0].count, 3);

  // 等待完整静默窗口结束 -> 一次性合并发送 1 次
  await new Promise((r) => setTimeout(r, 110));
  assert.equal(flushed.length, 1);
  assert.equal(flushed[0].payload.count, 3);
  assert.equal(flushed[0].payload.refreshCount, 2);
  assert.equal(flushed[0].payload.text, '第一句\n第二句\n第三句');
  deb.dispose();
});

test('gateway interactions: 审批请求与多题交互提问转发至微信并即时回填宿主（绕过静默窗口）', async () => {
  const dir = tmpDir('muninn-gw-interact-');
  const sent = [];
  const handlers = {};
  const mockCtx = {
    on(event, fn) {
      handlers[event] = handlers[event] || [];
      handlers[event].push(fn);
      return () => {};
    },
    get() {
      return undefined;
    },
  };

  const bridge = createGatewayBridge({
    ctx: mockCtx,
    stateDir: dir,
    cwd: dir,
    channelFactory: () => ({
      start: () => {},
      stop: async () => {},
      startQrLogin: async () => {},
      logout: async () => {},
      sendText: async (to, text) => sent.push({ to, text }),
      sendTyping: async () => {},
      getStatus: () => ({
        status: 'connected',
        statusMessage: '微信已连接',
        connected: true,
        hasToken: true,
        allowedUserId: 'wx-u1',
        qrUrl: '',
        qrSvg: null,
        lastError: '',
      }),
    }),
  });

  // 故意开 30s 静默窗口，验证审批/提问回复必须绕过静默窗口立即生效
  bridge.saveConfig({ debounceSecs: 30 });
  const win = await bridge.createWindow({ chatId: 'wx-u1', platform: 'weixin', title: '交互测试' });

  // 1) 非 IM 会话的 approval/request 必须直接透传 next()
  let nextCalled = false;
  const nonImRes = await handlers['approval/request'][0](
    { agent: { session: { id: 'desktop-session-1' } }, toolName: 'bash' },
    () => {
      nextCalled = true;
      return 'fallback-desktop';
    },
  );
  assert.equal(nextCalled, true);
  assert.equal(nonImRes, 'fallback-desktop');

  // 2) IM 会话的 approval/request：先记录 tool/call 参数，再触发审批并从微信回复「批准」
  handlers['session/event'][0](
    { id: win.sessionId },
    { type: 'tool/call', data: { callId: 'call-1', arguments: { command: 'npm test' } } },
  );
  const approvalPromise = handlers['approval/request'][0](
    { agent: { session: { id: win.sessionId } }, toolName: 'run_shell', callId: 'call-1', reason: '运行单元测试' },
    () => 'should-not-call-next',
  );
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /需要你的审批/);
  assert.match(sent[0].text, /npm test/);

  await bridge.onInboundMessage({ chatId: 'wx-u1', userId: 'wx-u1', text: '批准', messageId: 'app-1' });
  const approvalVerdict = await approvalPromise;
  assert.equal(approvalVerdict, 'allowed-once');
  assert.equal(sent[sent.length - 1].text, '已批准。');

  // 3) IM 会话的 user-questions/request：2 道题（单选 + 多选），从微信依次回复序号
  const qPromise = handlers['user-questions/request'][0](
    {
      agent: { session: { id: win.sessionId } },
      questions: [
        {
          id: 'q1',
          header: '部署环境',
          question: '要发布到哪个环境？',
          options: [
            { label: '测试环境', description: 'staging' },
            { label: '生产环境', description: 'prod' },
          ],
        },
        {
          id: 'q2',
          question: '同时开启哪些选项？',
          multiSelect: true,
          options: [{ label: '自动备份' }, { label: '发送通知' }, { label: '清理缓存' }],
        },
      ],
    },
    () => 'should-not-call-next',
  );
  await new Promise((r) => setTimeout(r, 20));
  assert.match(sent[sent.length - 1].text, /1\/2/);
  assert.match(sent[sent.length - 1].text, /2\. 生产环境/);

  await bridge.onInboundMessage({ chatId: 'wx-u1', userId: 'wx-u1', text: '2', messageId: 'q-ans-1' });
  assert.match(sent[sent.length - 1].text, /2\/2/);

  await bridge.onInboundMessage({ chatId: 'wx-u1', userId: 'wx-u1', text: '1,3', messageId: 'q-ans-2' });
  const answers = await qPromise;
  assert.deepEqual(answers, [
    { id: 'q1', selected: ['生产环境'] },
    { id: 'q2', selected: ['自动备份', '清理缓存'] },
  ]);
  assert.equal(sent[sent.length - 1].text, '已收到回答，继续处理中…');

  await bridge.dispose();
});

test('gateway media & legacy userQuestions: deliverables/presented 与 im_send 发图 + userQuestions.ask 接管 + prepend 选项', async () => {
  const dir = tmpDir('muninn-gw-media-');
  const imgFile = path.join(dir, 'demo.png');
  fs.writeFileSync(imgFile, Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'));

  const sentText = [];
  const sentMedia = [];
  const onOpts = {};
  const handlers = {};
  let fallbackAsked = false;
  const userQuestionsSvc = {
    async ask() {
      fallbackAsked = true;
      return [{ id: 'fallback', selected: ['desktop'] }];
    },
  };

  const mockCtx = {
    on(event, fn, opts) {
      handlers[event] = handlers[event] || [];
      handlers[event].push(fn);
      onOpts[event] = opts;
      return () => {};
    },
    get(name) {
      if (name === 'userQuestions') return userQuestionsSvc;
      return undefined;
    },
  };

  const bridge = createGatewayBridge({
    ctx: mockCtx,
    stateDir: dir,
    cwd: dir,
    channelFactory: () => ({
      start: () => {},
      stop: async () => {},
      startQrLogin: async () => {},
      logout: async () => {},
      sendText: async (to, text) => sentText.push({ to, text }),
      sendMediaFile: async (to, filePath) => sentMedia.push({ to, filePath }),
      sendTyping: async () => {},
      getStatus: () => ({
        status: 'connected',
        statusMessage: '微信已连接',
        connected: true,
        hasToken: true,
        allowedUserId: 'wx-img-u1',
        qrUrl: '',
        qrSvg: null,
        lastError: '',
      }),
    }),
  });

  // 1) 验证 approval/request 与 user-questions/request 均带 { global: true, prepend: true }
  assert.deepEqual(onOpts['approval/request'], { global: true, prepend: true });
  assert.deepEqual(onOpts['user-questions/request'], { global: true, prepend: true });
  assert.deepEqual(onOpts['session/event'], { global: true });

  const win = await bridge.createWindow({ chatId: 'wx-img-u1', platform: 'weixin', title: '发图测试' });

  // 2) deliverables/presented 自动转发图片到微信
  handlers['session/event'][0](
    { id: win.sessionId, header: { cwd: dir } },
    { type: 'deliverables/presented', data: { files: [{ path: 'demo.png' }] } },
  );
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sentMedia.length, 1);
  assert.equal(sentMedia[0].to, 'wx-img-u1');
  assert.equal(sentMedia[0].filePath, imgFile);

  // 3) im_send 支持直接传 file_path 发图
  const imTool = gatewayToolDefinition({ gateway: bridge });
  const res = await imTool.execute({ text: '这是刚生成的图', file_path: imgFile });
  assert.equal(res.success, true);
  assert.deepEqual(res.files, ['demo.png']);
  assert.equal(sentMedia.length, 2);

  // 4) userQuestions.ask 服务接管：非 IM 透传原服务，IM 转发至微信并等待回复
  const desktopAns = await userQuestionsSvc.ask({ agent: { session: { id: 'desktop-1' } }, questions: [{ id: 'q', question: 'ok?' }] });
  assert.equal(fallbackAsked, true);
  assert.equal(desktopAns[0].id, 'fallback');

  const imAskPromise = userQuestionsSvc.ask({
    agent: { session: { id: win.sessionId } },
    questions: [{ id: 'q-im', question: '确认发图吗？', options: [{ label: '确认' }, { label: '取消' }] }],
  });
  await new Promise((r) => setTimeout(r, 20));
  assert.match(sentText[sentText.length - 1].text, /确认发图吗/);
  await bridge.onInboundMessage({ chatId: 'wx-img-u1', userId: 'wx-img-u1', text: '1', messageId: 'uq-1' });
  const imAns = await imAskPromise;
  assert.deepEqual(imAns, [{ id: 'q-im', selected: ['确认'] }]);

  await bridge.dispose();
});

test('gateway bridge: 微信 ret=-2 额度耗尽自动暂存待补发队列 + mirrorDesktopReplies=false 防电脑端烧额度', async () => {
  const dir = tmpDir('muninn-gw-quota-');
  const sent = [];
  const queued = [];
  const listeners = [];
  let rejectQuota = true;

  const fakeCtx = {
    on(event, fn) {
      if (event === 'session/event') listeners.push(fn);
      return () => {};
    },
    get() {
      return undefined;
    },
  };

  const bridge = createGatewayBridge({
    ctx: fakeCtx,
    stateDir: dir,
    cwd: dir,
    channelFactory: () => ({
      start() {},
      async stop() {},
      async startQrLogin() {
        return {};
      },
      async logout() {
        return {};
      },
      async sendText(chatId, text) {
        if (rejectQuota) {
          const err = new Error('prepare failed');
          err.ret = -2;
          throw err;
        }
        sent.push({ kind: 'text', chatId, text });
      },
      async sendMediaFile(chatId, filePath) {
        if (rejectQuota) {
          const err = new Error('prepare failed');
          err.ret = -2;
          throw err;
        }
        sent.push({ kind: 'media', chatId, filePath });
      },
      async sendTyping() {},
      enqueuePending(toUserId, item) {
        queued.push({ toUserId, ...item });
        return queued.length;
      },
      getStatus() {
        return { status: 'connected', connected: true, hasToken: true, allowedUserId: 'wx-quota-u1', pendingOutboxCount: queued.length };
      },
    }),
  });

  bridge.saveConfig({ mirrorDesktopReplies: false, segmentReply: true });
  const win = await bridge.createWindow({ chatId: 'wx-quota-u1', platform: 'weixin', title: '晚报窗口' });

  // 1) mirrorDesktopReplies=false 时，电脑端回合不消耗微信额度
  rejectQuota = false;
  for (const fn of listeners) {
    fn({ id: win.sessionId }, { type: 'turn/start', data: { turn: 1 } });
    fn({ id: win.sessionId }, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '电脑端回复' }] } } });
    fn({ id: win.sessionId }, { type: 'turn/end', data: { turn: 1 } });
  }
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sent.length, 0, 'desktop turn should not mirror to WeChat when mirrorDesktopReplies=false');

  // 2) 主动发送遇到 ret=-2 时自动入待补发队列，不报断连
  rejectQuota = true;
  const imgPath = path.join(dir, 'news_p1.jpg');
  fs.writeFileSync(imgPath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  const res = await bridge.sendProactive({
    platform: 'weixin',
    chatId: 'wx-quota-u1',
    text: '今晚晚报第一段\n\n今晚晚报第二段',
    filePaths: [imgPath],
  });
  assert.equal(res.ok, true);
  assert.equal(res.delivered, false);
  assert.equal(res.queued, true);
  assert.equal(res.pendingCount, 2);
  assert.match(res.message, /无需重新扫码/);
  assert.equal(queued.length, 2);
  assert.equal(queued[0].kind, 'text');
  assert.equal(queued[1].kind, 'media');

  await bridge.dispose();
});

test('Telegram switching tokens ignores late responses and preserves the new poller', async (t) => {
  const { createTelegramChannel } = await import('../src/gateway/telegram.js');
  const stateDir = tmpDir();
  const channel = createTelegramChannel({ stateDir });
  t.after(async () => {
    await channel.stop();
    fs.rmSync(stateDir, { recursive: true, force: true });
  });
  const pending = [];
  t.mock.method(globalThis, 'fetch', (url, { signal }) => {
    if (url.endsWith('/getMe')) return new Promise((resolve) => pending.push(resolve));
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  });
  channel.configure({ enabled: true, botToken: 'first' });
  channel.configure({ enabled: true, botToken: 'second' });
  assert.equal(pending.length, 2);
  for (const [i, username] of [[1, 'second'], [0, 'first']]) {
    pending[i]({ ok: true, json: async () => ({ ok: true, result: { username } }) });
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.equal(channel.getStatus().botUsername, '@second');
  assert.equal(channel.configure({ enabled: false }).connected, false);
});
