/**
 * src/gateway/bridge.js — DSH Agent 桥接 + 滑动静默窗口 + 免打扰时段 + 微信快捷指令。
 *
 * 将微信 iLink 通道、Sliding Debouncer、DSH Cordis agents 服务与 dsh-muninn 记忆引擎无缝衔接。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createSlidingDebouncer } from './debounce.js';
import { createWeixinChannel } from './weixin.js';
import { createTelegramChannel } from './telegram.js';
import { createMultiPlatformQrHub } from './qr-pairing.js';

const IM_SESSION_PREFIX = 'dsh-im-session-';
const IM_SESSION_PREFIX_LEGACY = 'im:';

function isValidImSessionId(id) {
  const s = String(id || '');
  return s.startsWith(IM_SESSION_PREFIX) || s.startsWith(IM_SESSION_PREFIX_LEGACY);
}

export const SUPPORTED_PLATFORMS = [
  { id: 'weixin', label: '微信', builtin: true, mode: 'qr', supportsQr: true, hint: '腾讯官方 iLink Bot 扫码长轮询（无需公网 IP）' },
  { id: 'telegram', label: 'Telegram', builtin: true, mode: 'token', supportsQr: false, hint: '官方 Bot API 长轮询（填写 @BotFather Token 即可启用）' },
  { id: 'feishu', label: '飞书 / Lark', builtin: false, mode: 'qr-or-credentials', supportsQr: true, hint: '支持官方扫码一键注册拿 App ID / Secret，或手动填写凭据' },
  { id: 'wecom', label: '企业微信', builtin: false, mode: 'qr-or-credentials', supportsQr: true, hint: '支持官方扫码一键绑定拿 Bot ID / Secret，或手动填写凭据' },
  { id: 'dingtalk', label: '钉钉', builtin: false, mode: 'qr-or-credentials', supportsQr: true, hint: '支持官方扫码一键注册拿 Client ID / Secret，或手动填写凭据' },
  { id: 'qq', label: 'QQ 机器人', builtin: false, mode: 'credentials', supportsQr: false, hint: '手动填写官方 QQ Bot App ID / App Secret' },
];

export const DEFAULT_GATEWAY_CONFIG = {
  enabled: false,
  debounceSecs: 6,
  sendMode: 'queue', // 'queue' | 'steer'
  segmentReply: false,
  segmentDelayMinSecs: 1,
  segmentDelayMaxSecs: 2,
  quietHoursEnabled: false,
  quietStart: '23:30',
  quietEnd: '08:00',
  quietMode: 'mute-proactive', // 'mute-proactive' | 'mute-all'
};

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function toMinutes(hhmm) {
  const m = HHMM_RE.exec(String(hhmm || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function isInQuietHours(cfg, now = new Date()) {
  if (!cfg?.quietHoursEnabled) return false;
  const start = toMinutes(cfg.quietStart);
  const end = toMinutes(cfg.quietEnd);
  if (start === null || end === null || start === end) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start < end) return cur >= start && cur < end;
  // 跨午夜（例如 23:30 → 08:00）
  return cur >= start || cur < end;
}

export function splitNaturalSegments(text, maxSegments = 3) {
  const s = String(text ?? '').trim();
  if (!s) return [];
  const raw = s.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (raw.length <= 1) return [s];
  if (raw.length <= maxSegments) return raw;
  const head = raw.slice(0, maxSegments - 1);
  const tail = raw.slice(maxSegments - 1).join('\n\n');
  return [...head, tail];
}

function sanitizeGatewayConfig(raw, base = DEFAULT_GATEWAY_CONFIG) {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.enabled === 'boolean') out.enabled = raw.enabled;
  if (raw.debounceSecs !== undefined && raw.debounceSecs !== null && raw.debounceSecs !== '') {
    const n = Number(raw.debounceSecs);
    if (Number.isFinite(n)) out.debounceSecs = Math.max(0, Math.min(60, Math.round(n)));
  }
  if (raw.sendMode === 'queue' || raw.sendMode === 'steer') out.sendMode = raw.sendMode;
  if (typeof raw.segmentReply === 'boolean') out.segmentReply = raw.segmentReply;
  if (raw.segmentDelayMinSecs !== undefined) {
    const n = Number(raw.segmentDelayMinSecs);
    if (Number.isFinite(n)) out.segmentDelayMinSecs = Math.max(0, Math.min(10, Math.round(n)));
  }
  if (raw.segmentDelayMaxSecs !== undefined) {
    const n = Number(raw.segmentDelayMaxSecs);
    if (Number.isFinite(n)) out.segmentDelayMaxSecs = Math.max(out.segmentDelayMinSecs, Math.min(15, Math.round(n)));
  }
  if (typeof raw.quietHoursEnabled === 'boolean') out.quietHoursEnabled = raw.quietHoursEnabled;
  if (HHMM_RE.test(String(raw.quietStart ?? ''))) out.quietStart = String(raw.quietStart);
  if (HHMM_RE.test(String(raw.quietEnd ?? ''))) out.quietEnd = String(raw.quietEnd);
  if (raw.quietMode === 'mute-proactive' || raw.quietMode === 'mute-all') out.quietMode = raw.quietMode;
  return out;
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, filePath);
}

function extractAssistantMessageText(event) {
  if (!event || typeof event !== 'object') return '';
  const data = event.data ?? event;
  // DSH 标准结构：event.data.message.content (Array<{ type, text }>)
  const content = data?.message?.content ?? data?.content;
  if (Array.isArray(content)) {
    const hasToolCall = content.some((p) => p && p.type === 'tool-call');
    const raw = content
      .filter((p) => p && p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('\n')
      .trim();
    if (!raw) return '';
    // 工具调用前的简短过渡语不吞掉也不提前发，等最终结论
    if (hasToolCall && raw.length < 32 && !raw.includes('\n')) return '';
    return raw;
  }
  if (typeof content === 'string') return content.trim();
  if (typeof data?.text === 'string') return data.text.trim();
  return '';
}

export function createGatewayBridge({
  ctx,
  stateDir,
  cwd,
  store,
  meta,
  db,
  ruminator,
  channelFactory,
  onUserMessage,
  log = () => {},
} = {}) {
  const gwDir = path.join(stateDir, 'gateway');
  const configPath = path.join(gwDir, 'config.json');
  const sessionsPath = path.join(gwDir, 'sessions.json');
  const platformsPath = path.join(gwDir, 'platforms.json');

  let config = loadConfig();
  let sessionState = loadSessions(); // { version: 2, activeByChat: { [chatId]: sessionId }, windows: [...] }
  let extraPlatforms = loadExtraPlatforms();
  const liveHandles = new Map(); // sessionId -> { sessionId, agent, dispose }
  const activeReplies = new Map(); // sessionId -> { chatId, chunks: string[], typingTimer }
  const seenIds = new Set();

  function loadExtraPlatforms() {
    try {
      const parsed = JSON.parse(fs.readFileSync(platformsPath, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveExtraPlatform(platformId, patch = {}) {
    const prev = extraPlatforms[platformId] || {};
    extraPlatforms[platformId] = {
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : Boolean(prev.enabled),
      appId: typeof patch.appId === 'string' ? patch.appId.trim() : prev.appId || '',
      hasSecret: Boolean((typeof patch.appSecret === 'string' && patch.appSecret.trim()) || prev.hasSecret),
      ...(typeof patch.appSecret === 'string' && patch.appSecret.trim() ? { appSecret: patch.appSecret.trim() } : prev.appSecret ? { appSecret: prev.appSecret } : {}),
    };
    try {
      atomicWriteJson(platformsPath, extraPlatforms);
    } catch {
      /* ignore */
    }
    return extraPlatforms[platformId];
  }

  function loadConfig() {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return sanitizeGatewayConfig(parsed, DEFAULT_GATEWAY_CONFIG);
    } catch {
      return { ...DEFAULT_GATEWAY_CONFIG };
    }
  }

  function saveConfig(patch = {}) {
    config = sanitizeGatewayConfig(patch, config);
    try {
      atomicWriteJson(configPath, config);
    } catch {
      /* ignore */
    }
    debouncer.setTimeoutMs(config.debounceSecs * 1000);
    if (config.enabled) {
      channel.start();
    } else {
      void channel.stop();
    }
    return config;
  }

  function loadSessions() {
    const state = { version: 2, activeByChat: {}, windows: [] };
    const seenSid = new Set();
    const pushWin = (win) => {
      if (!win || !isValidImSessionId(win.sessionId) || seenSid.has(win.sessionId)) return;
      seenSid.add(win.sessionId);
      state.windows.push({
        sessionId: win.sessionId,
        chatId: String(win.chatId || ''),
        platform: String(win.platform || (String(win.chatId || '').startsWith('tg:') ? 'telegram' : 'weixin')),
        title: String(win.title || '').trim() || '未命名窗口',
        cwd: String(win.cwd || cwd || ''),
        createdAt: win.createdAt || win.lastActiveAt || new Date().toISOString(),
        lastActiveAt: win.lastActiveAt || new Date().toISOString(),
        messageCount: Number(win.messageCount) || 0,
        archived: Boolean(win.archived),
      });
    };

    try {
      const parsed = JSON.parse(fs.readFileSync(sessionsPath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        if (parsed.version === 2 && Array.isArray(parsed.windows)) {
          for (const w of parsed.windows) pushWin(w);
          if (parsed.activeByChat && typeof parsed.activeByChat === 'object') {
            for (const [cid, sid] of Object.entries(parsed.activeByChat)) {
              if (seenSid.has(sid)) state.activeByChat[cid] = sid;
            }
          }
        } else {
          // 兼容旧版 v1（按 chatId 单条映射）
          for (const [chatId, rec] of Object.entries(parsed)) {
            if (!rec || !isValidImSessionId(rec.sessionId)) continue;
            pushWin({ ...rec, chatId });
            state.activeByChat[chatId] = rec.sessionId;
          }
        }
      }
    } catch {
      /* ignore */
    }

    // 兼容继承旧版 dsh-im-connect 的微信/飞书等频道会话（不修改原文件）
    let imported = false;
    try {
      const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
      const legacyPath = path.join(dshHome, 'dsh-im-connect', 'sessions.json');
      if (fs.existsSync(legacyPath)) {
        const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
        if (legacy && typeof legacy === 'object') {
          for (const rec of Object.values(legacy)) {
            if (!rec || rec.detached || !rec.chatId || !isValidImSessionId(rec.sessionId)) continue;
            if (seenSid.has(rec.sessionId)) continue;
            const chName = String(rec.channel || '');
            const platform = chName.startsWith('weixin')
              ? 'weixin'
              : chName.startsWith('feishu') || chName.startsWith('lark')
                ? 'feishu'
                : chName.startsWith('telegram')
                  ? 'telegram'
                  : chName.split('_')[0] || 'im';
            pushWin({
              sessionId: rec.sessionId,
              chatId: rec.chatId,
              platform,
              title: rec.title || `${platform} 对话`,
              cwd: rec.cwd || cwd || '',
              createdAt: rec.updatedAt || new Date().toISOString(),
              lastActiveAt: rec.updatedAt || new Date().toISOString(),
              messageCount: rec.messageCount || 1,
              archived: false,
            });
            if (!state.activeByChat[rec.chatId]) state.activeByChat[rec.chatId] = rec.sessionId;
            imported = true;
          }
        }
      }
    } catch {
      /* 忽略旧会话读取异常 */
    }

    for (const w of state.windows) {
      if (!w.archived && w.chatId && !state.activeByChat[w.chatId]) {
        state.activeByChat[w.chatId] = w.sessionId;
      }
    }
    if (imported) {
      try {
        atomicWriteJson(sessionsPath, state);
      } catch {
        /* ignore */
      }
    }
    return state;
  }

  function saveSessions() {
    try {
      atomicWriteJson(sessionsPath, sessionState);
    } catch {
      /* ignore */
    }
  }

  function activeWindowFor(chatId) {
    const activeSid = sessionState.activeByChat[chatId];
    if (activeSid) {
      const found = sessionState.windows.find((w) => w.sessionId === activeSid && !w.archived);
      if (found) return found;
    }
    return sessionState.windows.find((w) => w.chatId === chatId && !w.archived) || null;
  }

  function getService(name) {
    try {
      if (typeof ctx?.get === 'function') return ctx.get(name);
      return ctx?.[name];
    } catch {
      return undefined;
    }
  }

  function channelFor(chatId) {
    return String(chatId || '').startsWith('tg:') ? telegramChannel : channel;
  }

  async function deliverReply(chatId, text) {
    const clean = String(text ?? '').trim();
    if (!clean) return;
    const ch = channelFor(chatId);
    if (config.segmentReply) {
      const segs = splitNaturalSegments(clean, 3);
      for (let i = 0; i < segs.length; i += 1) {
        await ch.sendText(chatId, segs[i]);
        if (i < segs.length - 1) {
          const minMs = (config.segmentDelayMinSecs || 1) * 1000;
          const maxMs = Math.max(minMs, (config.segmentDelayMaxSecs || 2) * 1000);
          const delay = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
          if (delay > 0) await new Promise((r) => setTimeout(r, delay));
        }
      }
      return;
    }
    await ch.sendText(chatId, clean);
  }

  async function handleSlashCommand(chatId, text) {
    const trimmed = text.trim();
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const rest = trimmed.slice(parts[0].length).trim();

    if (cmd === '/debounce') {
      if (!rest) {
        await channel.sendText(chatId, `当前滑动静默窗口：${config.debounceSecs} 秒（用法：/debounce 6，设 0 即时发送）`);
        return true;
      }
      const n = Number(rest.replace(/s$/i, ''));
      if (!Number.isFinite(n) || n < 0 || n > 60) {
        await channel.sendText(chatId, '请输入 0–60 之间的秒数，例如 /debounce 6');
        return true;
      }
      saveConfig({ debounceSecs: Math.round(n) });
      await channel.sendText(
        chatId,
        config.debounceSecs === 0
          ? '已关闭静默窗口（每条消息立即触发）。'
          : `滑动静默窗口已设为 ${config.debounceSecs} 秒（连发多条文字/图片会自动合并）。`,
      );
      return true;
    }

    if (cmd === '/quiet') {
      if (rest === 'on' || rest === 'off') {
        saveConfig({ quietHoursEnabled: rest === 'on' });
      }
      await channel.sendText(
        chatId,
        `夜间免打扰：${config.quietHoursEnabled ? `已开启（${config.quietStart}–${config.quietEnd}）` : '已关闭'}`,
      );
      return true;
    }

    if (cmd === '/remember') {
      if (!rest || !store) {
        await channel.sendText(chatId, '用法：/remember 要记住的内容 [7d]');
        return true;
      }
      let content = rest;
      let ttlDays = 0;
      const ttlMatch = rest.match(/\s+(\d+)d$/i);
      if (ttlMatch) {
        ttlDays = Number(ttlMatch[1]) || 0;
        content = rest.slice(0, ttlMatch.index).trim();
      }
      if (!content) {
        await channel.sendText(chatId, '内容不能为空。');
        return true;
      }
      try {
        store.lastSource = 'weixin';
        store.add('memory', content);
        if (ttlDays > 0 && meta?.setExpiry) {
          const rec = meta.setExpiry('memory', content, { ttl_days: ttlDays });
          db?.updateFactExpiry?.('memory', content, { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to });
        }
        await channel.sendText(
          chatId,
          ttlDays > 0 ? `已记住（临时 ${ttlDays} 天后自动归档）：${content}` : `已永久记住：${content}`,
        );
      } catch (err) {
        await channel.sendText(chatId, `写入记忆失败：${err?.message ?? err}`);
      }
      return true;
    }

    if (cmd === '/ruminate') {
      if (!ruminator) {
        await channel.sendText(chatId, '自主整理引擎暂不可用。');
        return true;
      }
      await channel.sendText(chatId, '开始整理记忆…');
      const s = await ruminator.run({ reason: 'weixin' });
      const arch = Array.isArray(s.expired_archived) ? s.expired_archived.length : 0;
      const staged =
        (Array.isArray(s.expired_staged) ? s.expired_staged.length : 0) +
        (Array.isArray(s.duplicates_staged) ? s.duplicates_staged.length : 0);
      await channel.sendText(
        chatId,
        `整理完成：过期归档 ${arch} 条 · 去重/待审提案 ${staged} 条 · 新洞察 ${s.insights_enqueued ?? 0} 条。`,
      );
      return true;
    }

    if (cmd === '/new') {
      await resetSession(chatId);
      await channel.sendText(chatId, '已开启全新会话。');
      return true;
    }

    if (cmd === '/stop') {
      debouncer.cancel(chatId);
      const activeWin = activeWindowFor(chatId);
      const handle = activeWin ? liveHandles.get(activeWin.sessionId) : undefined;
      if (handle?.agent && typeof handle.agent.abort === 'function') {
        try {
          handle.agent.abort();
        } catch {
          /* ignore */
        }
      }
      await channelFor(chatId).sendText(chatId, '已取消当前缓冲/生成。');
      return true;
    }

    if (cmd === '/status') {
      const memCount = store ? (store.targets || []).reduce((sum, t) => sum + (store.entries(t)?.length || 0), 0) : 0;
      const st = channel.getStatus();
      await channel.sendText(
        chatId,
        [
          `状态：${st.statusMessage}`,
          `静默窗口：${config.debounceSecs}s · 模式：${config.sendMode}`,
          `免打扰：${config.quietHoursEnabled ? `${config.quietStart}–${config.quietEnd}` : '关闭'}`,
          `记忆条目：${memCount} 条`,
        ].join('\n'),
      );
      return true;
    }

    return false;
  }

  async function ensureAgent(chatId) {
    const activeWin = activeWindowFor(chatId);
    let sessionId = activeWin?.sessionId && isValidImSessionId(activeWin.sessionId) ? activeWin.sessionId : undefined;
    if (sessionId) {
      const existing = liveHandles.get(sessionId);
      if (existing?.agent) {
        activeWin.lastActiveAt = new Date().toISOString();
        activeWin.messageCount = (activeWin.messageCount || 0) + 1;
        saveSessions();
        return existing;
      }
    }

    const agents = getService('agents');
    if (!agents || typeof agents.create !== 'function') {
      throw new Error('当前 DSH 宿主未提供 agents 服务');
    }
    const defaultModel = getService('agentDefaultModel')?.currentSelection?.() || {};
    const presets = getService('agentPresets');
    let handle = null;

    const agentOptions = {
      ...(defaultModel.provider ? { provider: defaultModel.provider } : {}),
      ...(defaultModel.model ? { model: defaultModel.model } : {}),
    };
    const presetSetup = async (agentCtx) => {
      if (presets && typeof presets.mount === 'function') {
        await presets.mount(agentCtx, 'standard').catch(() => undefined);
      }
    };

    if (sessionId && typeof agents.get === 'function') {
      const liveAgent = agents.get(sessionId);
      if (liveAgent) {
        handle = { sessionId, agent: liveAgent, dispose: async () => {} };
      }
    }
    if (!handle && sessionId && typeof agents.resume === 'function') {
      try {
        const resumed = await agents.resume({
          resumeSessionId: sessionId,
          agentOptions,
          setup: presetSetup,
        });
        if (resumed?.agent) handle = { sessionId, agent: resumed.agent, dispose: resumed.dispose };
      } catch {
        sessionId = undefined;
      }
    }
    if (!handle) {
      sessionId = `${IM_SESSION_PREFIX}${crypto.randomUUID()}`;
      const doCreate = () =>
        agents.create({
          sessionId,
          meta: {
            cwd: activeWin?.cwd || cwd || process.cwd(),
            agentPreset: 'standard',
          },
          agentOptions,
          setup: presetSetup,
        });
      const created = await (typeof agents.withoutInitiator === 'function' ? agents.withoutInitiator(doCreate) : doCreate());
      handle = {
        sessionId: created?.agent?.session?.id || created?.agent?.session?.header?.id || sessionId,
        agent: created?.agent,
        dispose: created?.dispose ?? (async () => {}),
      };
    }

    liveHandles.set(handle.sessionId, handle);
    let win = sessionState.windows.find((w) => w.sessionId === handle.sessionId);
    const nowIso = new Date().toISOString();
    if (!win) {
      const platform = String(chatId).startsWith('tg:') ? 'telegram' : 'weixin';
      const existingCount = sessionState.windows.filter((w) => w.platform === platform && !w.archived).length;
      win = {
        sessionId: handle.sessionId,
        chatId,
        platform,
        title: `${platform === 'telegram' ? 'Telegram' : '微信'}对话 ${existingCount + 1}`,
        cwd: cwd || '',
        createdAt: nowIso,
        lastActiveAt: nowIso,
        messageCount: 1,
        archived: false,
      };
      sessionState.windows.push(win);
    } else {
      win.lastActiveAt = nowIso;
      win.messageCount = (win.messageCount || 0) + 1;
      win.archived = false;
    }
    sessionState.activeByChat[chatId] = handle.sessionId;
    saveSessions();
    return handle;
  }

  async function dispatchBatchedMessage(chatId, payload) {
    try {
      onUserMessage?.({ chatId, text: payload?.text || '', source: 'gateway' });
    } catch {
      /* 心跳解锁通知失败不阻塞正常对话 */
    }
    const parts = [];
    const noteLines = [];
    let hasImage = false;
    if (payload.text) noteLines.push(payload.text);

    for (const item of payload.media || []) {
      if (item.kind === 'image' && item.path && fs.existsSync(item.path)) {
        try {
          const data = fs.readFileSync(item.path).toString('base64');
          parts.push({ type: 'image', mediaType: item.mediaType || 'image/png', data });
          hasImage = true;
        } catch {
          noteLines.push(`[图片: ${item.name || item.path}]`);
        }
      } else if (item.path || item.name) {
        noteLines.push(`[附件: ${item.name || path.basename(item.path)} (${item.path || ''})]`);
      }
    }
    const finalText = noteLines.join('\n').trim();
    if (finalText) parts.unshift({ type: 'text', text: finalText });
    if (parts.length === 0) return;

    const ch = channelFor(chatId);
    try {
      const handle = await ensureAgent(chatId);
      const sessionId = handle.sessionId;
      void ch.sendTyping(chatId, 1);

      const typingTimer = setInterval(() => {
        void ch.sendTyping(chatId, 1);
      }, 4500);
      if (typeof typingTimer.unref === 'function') typingTimer.unref();

      const prevTrack = activeReplies.get(sessionId);
      if (prevTrack?.typingTimer) clearInterval(prevTrack.typingTimer);
      activeReplies.set(sessionId, { chatId, finalText: '', deltaChunks: [], typingTimer });

      const requestId = `muninn-gw-${crypto.randomUUID()}`;
      const controller = getService('sessionController');
      if (hasImage && controller && typeof controller.prompt === 'function') {
        await controller.prompt(
          { requestId, sessionId, mode: config.sendMode || 'queue', content: parts },
          AbortSignal.timeout(120_000),
        );
      } else {
        const messageObj = {
          id: requestId,
          role: 'user',
          content: parts,
          source: { kind: 'user', rpcId: requestId },
        };
        if (config.sendMode === 'steer' && typeof handle.agent.steer === 'function') {
          handle.agent.steer(messageObj);
        } else if (typeof handle.agent.followup === 'function') {
          handle.agent.followup(messageObj);
        } else {
          clearInterval(typingTimer);
          activeReplies.delete(sessionId);
          await ch.sendText(chatId, '当前 DSH 会话不支持消息投递。');
        }
      }
    } catch (err) {
      console.warn(`[dsh-muninn:gateway] 投递失败: ${err?.message ?? err}`);
      log(`[gateway:bridge] 投递失败: ${err?.message ?? err}`);
      await ch.sendText(chatId, `消息处理失败：${err?.message ?? err}`).catch(() => undefined);
    }
  }

  const debouncer = createSlidingDebouncer({
    timeoutMs: config.debounceSecs * 1000,
    onFlush: (chatId, payload) => {
      void dispatchBatchedMessage(chatId, payload);
    },
  });

  async function onInboundMessage(msg) {
    if (!msg || !msg.chatId) return;
    if (msg.messageId) {
      if (seenIds.has(msg.messageId)) return;
      seenIds.add(msg.messageId);
      if (seenIds.size > 500) {
        const first = seenIds.values().next().value;
        if (first) seenIds.delete(first);
      }
    }

    // 夜间完全免打扰模式：直接静默忽略
    if (config.quietHoursEnabled && config.quietMode === 'mute-all' && isInQuietHours(config)) {
      return;
    }

    const text = String(msg.text ?? '').trim();
    if (text.startsWith('/') && (!msg.media || msg.media.length === 0)) {
      const handled = await handleSlashCommand(msg.chatId, text);
      if (handled) return;
    }

    const res = debouncer.ingest(msg.chatId, msg);
    if (res.kind === 'flushed') {
      await dispatchBatchedMessage(msg.chatId, res);
    }
  }

  const channel =
    typeof channelFactory === 'function'
      ? channelFactory({ stateDir: gwDir, onMessage: onInboundMessage, log })
      : createWeixinChannel({ stateDir: gwDir, onMessage: onInboundMessage, log });

  const telegramChannel = createTelegramChannel({ stateDir: gwDir, onMessage: onInboundMessage, log });
  const qrHub = createMultiPlatformQrHub({
    onPaired: (platformId, creds) => {
      saveExtraPlatform(platformId, { enabled: true, ...creds });
    },
  });

  // 监听宿主 session/event 把助手最终回复送回对应 IM 渠道
  let disposeSessionListener = null;
  if (typeof ctx?.on === 'function') {
    disposeSessionListener = ctx.on('session/event', (session, event) => {
      const sid = session?.id ?? session?.header?.id;
      if (!sid) return;
      const track = activeReplies.get(sid);
      if (!track) return;
      const type = String(event?.type ?? '');
      if (type === 'assistant/message') {
        const t = extractAssistantMessageText(event);
        if (t) track.finalText = t;
      } else if (type === 'assistant/chunk' || type === 'assistant/text' || type === 'message/delta') {
        const d = event?.data;
        const t = typeof d?.delta === 'string' ? d.delta : typeof d?.text === 'string' ? d.text : '';
        if (t) track.deltaChunks.push(t);
      } else if (type === 'turn/end' || type === 'turn/error' || type === 'turn/abort') {
        clearInterval(track.typingTimer);
        activeReplies.delete(sid);
        const ch = channelFor(track.chatId);
        void ch.sendTyping(track.chatId, 2);
        const reply = (track.finalText || track.deltaChunks.join('')).trim();
        if (reply) {
          void deliverReply(track.chatId, reply).catch((err) => {
            console.warn(`[dsh-muninn:gateway] 回复发送失败: ${err?.message ?? err}`);
            log(`[gateway:bridge] 回复发送失败: ${err?.message ?? err}`);
          });
        }
      }
    });
  }

  async function createWindow({ chatId = '', platform = 'weixin', title = '' } = {}) {
    const plat = String(platform || 'weixin');
    const resolvedChatId =
      String(chatId || '').trim() ||
      (plat === 'weixin' && channel.getStatus().allowedUserId) ||
      sessionState.windows.find((w) => w.platform === plat && w.chatId)?.chatId ||
      `${plat}:default`;
    const sessionId = `${IM_SESSION_PREFIX}${crypto.randomUUID()}`;
    const existingCount = sessionState.windows.filter((w) => w.platform === plat && !w.archived).length;
    const platMeta = SUPPORTED_PLATFORMS.find((p) => p.id === plat);
    const label = platMeta ? platMeta.label : plat;
    const nowIso = new Date().toISOString();
    const win = {
      sessionId,
      chatId: resolvedChatId,
      platform: plat,
      title: String(title || '').trim() || `${label}窗口 ${existingCount + 1}`,
      cwd: cwd || '',
      createdAt: nowIso,
      lastActiveAt: nowIso,
      messageCount: 0,
      archived: false,
    };
    sessionState.windows.push(win);
    sessionState.activeByChat[resolvedChatId] = sessionId;
    saveSessions();
    return win;
  }

  async function switchWindow(sessionId) {
    const win = sessionState.windows.find((w) => w.sessionId === sessionId);
    if (!win) return { ok: false, error: '窗口不存在' };
    win.archived = false;
    win.lastActiveAt = new Date().toISOString();
    if (win.chatId) sessionState.activeByChat[win.chatId] = win.sessionId;
    saveSessions();
    return { ok: true, window: win };
  }

  function renameWindow(sessionId, title) {
    const clean = String(title ?? '').trim().slice(0, 60);
    if (!clean) return { ok: false, error: '窗口名称不能为空' };
    const win = sessionState.windows.find((w) => w.sessionId === sessionId);
    if (!win) return { ok: false, error: '窗口不存在' };
    win.title = clean;
    saveSessions();
    return { ok: true, window: win };
  }

  async function archiveWindow(sessionId, archived = true) {
    const win = sessionState.windows.find((w) => w.sessionId === sessionId);
    if (!win) return { ok: false, error: '窗口不存在' };
    win.archived = Boolean(archived);
    if (win.archived) {
      const handle = liveHandles.get(sessionId);
      if (handle) {
        try {
          await handle.dispose?.();
        } catch {
          /* ignore */
        }
        liveHandles.delete(sessionId);
      }
      if (win.chatId && sessionState.activeByChat[win.chatId] === sessionId) {
        const fallback = sessionState.windows.find((w) => w.chatId === win.chatId && !w.archived && w.sessionId !== sessionId);
        if (fallback) sessionState.activeByChat[win.chatId] = fallback.sessionId;
        else delete sessionState.activeByChat[win.chatId];
      }
    }
    saveSessions();
    return { ok: true, window: win };
  }

  async function deleteWindow(sessionId) {
    const idx = sessionState.windows.findIndex((w) => w.sessionId === sessionId);
    if (idx < 0) return { ok: false, error: '窗口不存在' };
    const [removed] = sessionState.windows.splice(idx, 1);
    const handle = liveHandles.get(sessionId);
    if (handle) {
      try {
        await handle.dispose?.();
      } catch {
        /* ignore */
      }
      liveHandles.delete(sessionId);
    }
    if (removed.chatId && sessionState.activeByChat[removed.chatId] === sessionId) {
      const fallback = sessionState.windows.find((w) => w.chatId === removed.chatId && !w.archived);
      if (fallback) sessionState.activeByChat[removed.chatId] = fallback.sessionId;
      else delete sessionState.activeByChat[removed.chatId];
    }
    saveSessions();
    return { ok: true, deleted: sessionId };
  }

  async function resetSession(chatId) {
    const targetChatId =
      chatId ||
      channel.getStatus().allowedUserId ||
      sessionState.windows.find((w) => !w.archived)?.chatId ||
      '';
    if (!targetChatId) return { ok: true };
    const plat = String(targetChatId).startsWith('tg:') ? 'telegram' : 'weixin';
    await createWindow({ chatId: targetChatId, platform: plat });
    return { ok: true };
  }

  function startIfEnabled() {
    if (config.enabled) channel.start();
    if (telegramChannel.getStatus().enabled && telegramChannel.getStatus().hasToken) {
      telegramChannel.start();
    }
  }

  async function dispose() {
    debouncer.dispose();
    for (const track of activeReplies.values()) clearInterval(track.typingTimer);
    activeReplies.clear();
    if (typeof disposeSessionListener === 'function') {
      try {
        disposeSessionListener();
      } catch {
        /* ignore */
      }
    }
    await channel.stop();
    await telegramChannel.stop();
    qrHub.dispose();
  }

  function getStatus() {
    const wx = channel.getStatus();
    const tg = telegramChannel.getStatus();
    const platforms = SUPPORTED_PLATFORMS.map((p) => {
      if (p.id === 'weixin') return { ...p, ...wx };
      if (p.id === 'telegram') return { ...p, ...tg };
      const saved = extraPlatforms[p.id] || {};
      const qr = qrHub.getStatus(p.id);
      return {
        ...p,
        enabled: Boolean(saved.enabled),
        status: qr?.qrStatus === 'qr_waiting' ? 'qr_waiting' : saved.appId ? 'configured' : 'unconfigured',
        statusMessage:
          qr?.qrStatus === 'qr_waiting'
            ? qr.qrMessage
            : qr?.qrStatus === 'paired'
              ? qr.qrMessage
              : saved.appId
                ? `已保存凭据 (${saved.appId.slice(0, 10)}…)`
                : '未配置',
        connected: false,
        appId: saved.appId || '',
        hasSecret: Boolean(saved.hasSecret),
        ...(qr ? qr : {}),
      };
    });
    const activeWindows = sessionState.windows
      .filter((w) => !w.archived)
      .map((w) => ({
        chatId: w.chatId,
        sessionId: w.sessionId,
        platform: w.platform,
        title: w.title,
        lastActiveAt: w.lastActiveAt,
        messageCount: w.messageCount || 0,
        active: Boolean(w.chatId && sessionState.activeByChat[w.chatId] === w.sessionId),
      }))
      .sort((a, b) => Number(b.active) - Number(a.active) || String(b.lastActiveAt || '').localeCompare(String(a.lastActiveAt || '')));

    const groupMap = new Map();
    for (const w of activeWindows) {
      if (!groupMap.has(w.platform)) {
        const pm = SUPPORTED_PLATFORMS.find((p) => p.id === w.platform);
        groupMap.set(w.platform, { platform: w.platform, label: pm ? pm.label : w.platform, chatId: w.chatId, windows: [] });
      }
      groupMap.get(w.platform).windows.push(w);
    }

    return {
      config: { ...config },
      weixin: wx,
      telegram: tg,
      platforms,
      inQuietHours: isInQuietHours(config),
      pendingBuffers: debouncer.pendingCount(),
      sessions: activeWindows,
      groups: [...groupMap.values()],
    };
  }

  return {
    getStatus,
    saveConfig,
    configurePlatform: (platformId, patch = {}) => {
      if (platformId === 'telegram') {
        telegramChannel.configure(patch);
      } else if (['feishu', 'wecom', 'dingtalk', 'qq'].includes(platformId)) {
        saveExtraPlatform(platformId, patch);
      }
      return getStatus();
    },
    createWindow,
    switchWindow,
    renameWindow,
    archiveWindow,
    deleteWindow,
    startIfEnabled,
    startQrLogin: async (platformId = 'weixin') => {
      if (platformId === 'weixin') {
        if (!config.enabled) {
          config = sanitizeGatewayConfig({ enabled: true }, config);
          atomicWriteJson(configPath, config);
        }
        await channel.startQrLogin();
        return getStatus();
      }
      await qrHub.start(platformId);
      return getStatus();
    },
    reconnect: async () => {
      if (!config.enabled) {
        config = sanitizeGatewayConfig({ enabled: true }, config);
        atomicWriteJson(configPath, config);
      }
      await channel.stop();
      channel.start();
      return getStatus();
    },
    disconnect: async () => {
      await channel.stop();
      return getStatus();
    },
    logout: async () => {
      await channel.logout();
      return getStatus();
    },
    resetSession,
    onInboundMessage,
    dispose,
  };
}
