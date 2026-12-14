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
import { createDaemonController } from './daemon.js';
import {
  createInteractionHub,
  formatApprovalPrompt,
  formatUserQuestion,
  raceWithAbort,
  validUserQuestion,
} from './interactions.js';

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
  mirrorDesktopReplies: true,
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
  if (typeof raw.mirrorDesktopReplies === 'boolean') out.mirrorDesktopReplies = raw.mirrorDesktopReplies;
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

const SILENT_REPLY_RE = /^\s*(?:<<<)?NO_REPLY(?:>>>)?\s*$/i;
const TRAILING_SILENT_RE = /\s+(?:<<<)?NO_REPLY(?:>>>)?\s*$/i;

function extractAssistantMessageText(event) {
  if (!event || typeof event !== 'object') return { text: '', silent: false, interim: false };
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
    if (!raw) return { text: '', silent: false, interim: hasToolCall };
    if (!hasToolCall && SILENT_REPLY_RE.test(raw)) return { text: '', silent: true, interim: false };
    const cleaned = raw.replace(TRAILING_SILENT_RE, '').trim();
    // 伴随工具调用的过渡叙述不作为最终回复，等待真正的终态回复
    if (hasToolCall) return { text: '', silent: false, interim: true };
    return { text: cleaned, silent: false, interim: false };
  }
  if (typeof content === 'string') {
    const raw = content.trim();
    if (SILENT_REPLY_RE.test(raw)) return { text: '', silent: true, interim: false };
    return { text: raw.replace(TRAILING_SILENT_RE, '').trim(), silent: false, interim: false };
  }
  if (typeof data?.text === 'string') {
    const raw = data.text.trim();
    if (SILENT_REPLY_RE.test(raw)) return { text: '', silent: true, interim: false };
    return { text: raw.replace(TRAILING_SILENT_RE, '').trim(), silent: false, interim: false };
  }
  return { text: '', silent: false, interim: false };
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
  const activeReplies = new Map(); // sessionId -> { chatId, typingTimer, inboundTriggered }
  const turnBuffers = new Map(); // sessionId -> { finalText, deltaChunks, silent, hasAssistantMsg }
  const recentToolCalls = new Map(); // callId -> arguments (供审批卡片展示操作参数)
  const interactions = createInteractionHub();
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
      void channel.stop().catch(() => undefined);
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

  function bindingForSession(sessionId) {
    if (!sessionId) return null;
    const win = sessionState.windows.find((w) => w.sessionId === sessionId && !w.archived && w.chatId);
    if (!win) return null;
    if (win.platform !== 'weixin' && win.platform !== 'telegram') return null;
    return win;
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

  async function deliverReply(chatId, text, { allowSegment = true } = {}) {
    const clean = String(text ?? '').trim();
    if (!clean) return;
    const ch = channelFor(chatId);
    if (config.segmentReply && allowSegment) {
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
    const ch = channelFor(chatId);
    const trimmed = text.trim();
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const rest = trimmed.slice(parts[0].length).trim();

    if (cmd === '/debounce') {
      if (!rest) {
        await ch.sendText(chatId, `当前滑动静默窗口：${config.debounceSecs} 秒（用法：/debounce 6，设 0 即时发送）`);
        return true;
      }
      const n = Number(rest.replace(/s$/i, ''));
      if (!Number.isFinite(n) || n < 0 || n > 60) {
        await ch.sendText(chatId, '请输入 0–60 之间的秒数，例如 /debounce 6');
        return true;
      }
      saveConfig({ debounceSecs: Math.round(n) });
      await ch.sendText(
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
      await ch.sendText(
        chatId,
        `夜间免打扰：${config.quietHoursEnabled ? `已开启（${config.quietStart}–${config.quietEnd}）` : '已关闭'}`,
      );
      return true;
    }

    if (cmd === '/remember') {
      if (!rest || !store) {
        await ch.sendText(chatId, '用法：/remember 要记住的内容 [7d]');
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
        await ch.sendText(chatId, '内容不能为空。');
        return true;
      }
      try {
        store.lastSource = String(chatId).startsWith('tg:') ? 'telegram' : 'weixin';
        store.add('memory', content);
        if (ttlDays > 0 && meta?.setExpiry) {
          const rec = meta.setExpiry('memory', content, { ttl_days: ttlDays });
          db?.updateFactExpiry?.('memory', content, { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to });
        }
        await ch.sendText(
          chatId,
          ttlDays > 0 ? `已记住（临时 ${ttlDays} 天后自动归档）：${content}` : `已永久记住：${content}`,
        );
      } catch (err) {
        await ch.sendText(chatId, `写入记忆失败：${err?.message ?? err}`);
      }
      return true;
    }

    if (cmd === '/ruminate') {
      if (!ruminator) {
        await ch.sendText(chatId, '自主整理引擎暂不可用。');
        return true;
      }
      await ch.sendText(chatId, '开始整理记忆…');
      const s = await ruminator.run({ reason: String(chatId).startsWith('tg:') ? 'telegram' : 'weixin' });
      const arch = Array.isArray(s.expired_archived) ? s.expired_archived.length : 0;
      const staged =
        (Array.isArray(s.expired_staged) ? s.expired_staged.length : 0) +
        (Array.isArray(s.duplicates_staged) ? s.duplicates_staged.length : 0);
      await ch.sendText(
        chatId,
        `整理完成：过期归档 ${arch} 条 · 去重/待审提案 ${staged} 条 · 新洞察 ${s.insights_enqueued ?? 0} 条。`,
      );
      return true;
    }

    if (cmd === '/new') {
      await resetSession(chatId);
      await ch.sendText(chatId, '已开启全新会话。');
      return true;
    }

    if (cmd === '/stop') {
      debouncer.cancel(chatId);
      const activeWin = activeWindowFor(chatId);
      if (activeWin?.sessionId) interactions.cancelSession(activeWin.sessionId);
      const handle = activeWin ? liveHandles.get(activeWin.sessionId) : undefined;
      if (handle?.agent && typeof handle.agent.abort === 'function') {
        try {
          handle.agent.abort();
        } catch {
          /* ignore */
        }
      }
      await ch.sendText(chatId, '已取消当前缓冲/生成。');
      return true;
    }

    if (cmd === '/status') {
      const memCount = store ? (store.targets || []).reduce((sum, t) => sum + (store.entries(t)?.length || 0), 0) : 0;
      const st = ch.getStatus();
      await ch.sendText(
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
    // 跨进程（web 守护 ↔ desktop 桌面端）交接前先从磁盘刷新最新窗口映射，避免覆盖默认窗口
    try {
      const diskState = loadSessions();
      if (diskState && Array.isArray(diskState.windows) && diskState.windows.length > 0) {
        sessionState = diskState;
      }
    } catch {
      /* ignore */
    }
    const activeWin = activeWindowFor(chatId);
    let sessionId = activeWin?.sessionId && isValidImSessionId(activeWin.sessionId) ? activeWin.sessionId : undefined;
    const agents = getService('agents');
    if (!agents || typeof agents.create !== 'function') {
      throw new Error('当前 DSH 宿主未提供 agents 服务');
    }

    // 优先向宿主实时查询 live agent，绝不复用已被宿主回收的陈旧句柄
    if (sessionId) {
      const liveAgent = typeof agents.get === 'function' ? agents.get(sessionId) : null;
      if (liveAgent) {
        const handle = { sessionId, agent: liveAgent, dispose: async () => {} };
        liveHandles.set(sessionId, handle);
        activeWin.lastActiveAt = new Date().toISOString();
        activeWin.messageCount = (activeWin.messageCount || 0) + 1;
        saveSessions();
        return handle;
      }
      // 若宿主已回收旧 agent，清掉本地陈旧缓存，下面走 resume/create
      if (typeof agents.get === 'function') {
        liveHandles.delete(sessionId);
      } else {
        const existing = liveHandles.get(sessionId);
        if (existing?.agent) {
          activeWin.lastActiveAt = new Date().toISOString();
          activeWin.messageCount = (activeWin.messageCount || 0) + 1;
          saveSessions();
          return existing;
        }
      }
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
      void ch.sendTyping(chatId, 1).catch(() => undefined);

      const typingTimer = setInterval(() => {
        void ch.sendTyping(chatId, 1).catch(() => undefined);
      }, 4500);
      if (typeof typingTimer.unref === 'function') typingTimer.unref();

      const prevTrack = activeReplies.get(sessionId);
      if (prevTrack?.typingTimer) clearInterval(prevTrack.typingTimer);
      activeReplies.set(sessionId, { chatId, typingTimer, inboundTriggered: true });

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
      void dispatchBatchedMessage(chatId, payload).catch((err) => {
        console.warn(`[dsh-muninn:gateway] 缓冲消息派发异常: ${err?.message ?? err}`);
      });
    },
  });

  async function onInboundMessage(msg) {
    if (!msg || !msg.chatId) return;
    if (msg.messageId) {
      const dedupKey = `${msg.chatId}\0${msg.messageId}`;
      if (seenIds.has(dedupKey)) return;
      seenIds.add(dedupKey);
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

    // 优先拦截待处理的审批与交互提问回复（绕过静默窗口，立即响应宿主）
    if (text && (!msg.media || msg.media.length === 0)) {
      const ch = channelFor(msg.chatId);
      const appRes = interactions.answerApprovalByChat(msg.chatId, text);
      if (appRes.matched) {
        if (appRes.pendingNotReady) {
          await ch.sendText(msg.chatId, '审批详情仍在发送，请稍后再回复。').catch(() => undefined);
        } else {
          await ch.sendText(msg.chatId, appRes.allow ? '已批准。' : '已拒绝。').catch(() => undefined);
        }
        return;
      }

      const qRes = interactions.answerQuestionByChat(msg.chatId, text);
      if (qRes.matched) {
        if (qRes.pendingNotReady) {
          await ch.sendText(msg.chatId, '问题仍在发送，请稍后再回复。').catch(() => undefined);
        } else if (!qRes.done && qRes.nextQuestion) {
          try {
            await ch.sendText(msg.chatId, formatUserQuestion(qRes.nextQuestion, qRes.nextIndex, qRes.total));
            qRes.activateNext?.();
          } catch (err) {
            qRes.failNext?.(new Error(`后续问题发送失败：${err?.message ?? err}`));
          }
        } else {
          await ch.sendText(msg.chatId, '已收到回答，继续处理中…').catch(() => undefined);
        }
        return;
      }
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
  const daemonCtrl = createDaemonController();
  const qrHub = createMultiPlatformQrHub({
    onPaired: (platformId, creds) => {
      saveExtraPlatform(platformId, { enabled: true, ...creds });
    },
  });

  // 监听宿主 session/event（global: true 捕获子作用域会话事件）
  const presentedFilesByTurn = new Map(); // sessionId -> Set<string>
  let disposeSessionListener = null;
  let disposeDisposedListener = null;
  if (typeof ctx?.on === 'function') {
    disposeDisposedListener = ctx.on(
      'session/disposed',
      (session) => {
        const sid = String(session?.id ?? session?.header?.id ?? '');
        if (!sid) return;
        liveHandles.delete(sid);
        turnBuffers.delete(sid);
        presentedFilesByTurn.delete(sid);
        interactions.cancelSession(sid);
      },
      { global: true },
    );
    disposeSessionListener = ctx.on('session/event', (session, event) => {
      const sid = session?.id ?? session?.header?.id ?? session?.sessionId;
      if (!sid) return;
      const binding = bindingForSession(sid);
      const track = activeReplies.get(sid);
      const targetChatId = track?.chatId || binding?.chatId;
      if (!targetChatId) return;

      const type = String(event?.type ?? '');
      if (type === 'tool/call') {
        const callId = event?.data?.callId || event?.data?.id;
        if (callId) {
          recentToolCalls.set(String(callId), event?.data?.arguments ?? event?.data?.args);
          if (recentToolCalls.size > 64) {
            const oldest = recentToolCalls.keys().next().value;
            if (oldest) recentToolCalls.delete(oldest);
          }
        }
        return;
      }
      if (type === 'deliverables/presented' && Array.isArray(event?.data?.files)) {
        const ch = channelFor(targetChatId);
        if (typeof ch.sendMediaFile === 'function') {
          const sentSet = presentedFilesByTurn.get(sid) || new Set();
          presentedFilesByTurn.set(sid, sentSet);
          const baseCwd = session?.header?.cwd || binding?.cwd || cwd || process.cwd();
          for (const f of event.data.files) {
            const rawPath = typeof f === 'string' ? f : f?.path;
            if (typeof rawPath !== 'string' || !rawPath.trim()) continue;
            const resolved = path.isAbsolute(rawPath.trim()) ? rawPath.trim() : path.resolve(baseCwd, rawPath.trim());
            if (sentSet.has(resolved) || !fs.existsSync(resolved)) continue;
            sentSet.add(resolved);
            void ch.sendMediaFile(targetChatId, resolved).catch((err) => {
              console.warn(`[dsh-muninn:gateway] 交付文件发送失败 (${resolved}): ${err?.message ?? err}`);
              log(`[gateway:bridge] 交付文件发送失败 (${resolved}): ${err?.message ?? err}`);
            });
          }
        }
        return;
      }
      if (type === 'turn/start') {
        presentedFilesByTurn.delete(sid);
        turnBuffers.set(sid, { finalText: '', deltaChunks: [], silent: false, hasAssistantMsg: false });
        return;
      }

      const ensureBuf = () => {
        let buf = turnBuffers.get(sid);
        if (!buf) {
          buf = { finalText: '', deltaChunks: [], silent: false, hasAssistantMsg: false };
          turnBuffers.set(sid, buf);
        }
        return buf;
      };

      if (type === 'assistant/message') {
        const buf = ensureBuf();
        const extracted = extractAssistantMessageText(event);
        if (extracted.silent) {
          buf.silent = true;
          buf.finalText = '';
          buf.hasAssistantMsg = true;
        } else if (extracted.text) {
          buf.silent = false;
          buf.finalText = extracted.text;
          buf.hasAssistantMsg = true;
        }
      } else if (type === 'assistant/chunk' || type === 'assistant/text' || type === 'message/delta') {
        const d = event?.data;
        const t = typeof d?.delta === 'string' ? d.delta : typeof d?.text === 'string' ? d.text : '';
        if (t) ensureBuf().deltaChunks.push(t);
      } else if (type === 'turn/end' || type === 'turn/error' || type === 'turn/abort') {
        if (track?.typingTimer) clearInterval(track.typingTimer);
        const wasInbound = Boolean(track?.inboundTriggered);
        activeReplies.delete(sid);
        const buf = turnBuffers.get(sid);
        turnBuffers.delete(sid);

        const ch = channelFor(targetChatId);
        if (wasInbound) void ch.sendTyping(targetChatId, 2).catch(() => undefined);

        const rawReply = buf?.silent
          ? ''
          : (buf?.finalText || (buf?.deltaChunks ? buf.deltaChunks.join('') : '')).trim();
        let reply = SILENT_REPLY_RE.test(rawReply) ? '' : rawReply.replace(TRAILING_SILENT_RE, '').trim();
        if (!reply && type === 'turn/error' && wasInbound) {
          const errDetail = String(event?.data?.error?.message ?? event?.data?.message ?? event?.data?.error ?? '').trim();
          reply = errDetail
            ? `本轮模型运行失败：${errDetail.slice(0, 180)}`
            : '本轮模型运行失败，请检查模型配置或稍后重试。';
        }
        if (!reply) return;

        // 桌面端对话防消耗微信额度：关闭 mirrorDesktopReplies 时，非 IM 入站触发的回合不自动镜像到微信
        if (ch === channel && !wasInbound && config.mirrorDesktopReplies === false) {
          log(`[gateway:bridge] 已关闭桌面端同步推微信，跳过镜像推送 (${sid})`);
          return;
        }

        // 免打扰时段门禁：主动推送（桌面端/心跳/定时任务）在免打扰期间静默；完全免打扰时全部静默
        if (config.quietHoursEnabled && isInQuietHours(config)) {
          if (config.quietMode === 'mute-all' || !wasInbound) {
            log(`[gateway:bridge] 免打扰时段跳过出站推送 (${sid})`);
            return;
          }
        }

        if (binding) {
          binding.lastActiveAt = new Date().toISOString();
          saveSessions();
        }
        // 非入站推送（桌面端/心跳）在微信通道不拆段发送，减少 context_token 额度消耗
        void deliverReply(targetChatId, reply, { allowSegment: wasInbound }).catch((err) => {
          console.warn(`[dsh-muninn:gateway] 回复发送失败 (${targetChatId}): ${err?.message ?? err}`);
          log(`[gateway:bridge] 回复发送失败 (${targetChatId}): ${err?.message ?? err}`);
        });
      }
    }, { global: true });
  }

  async function handleApprovalRequest(req, next) {
    const currentContract = req?.agent !== undefined;
    const rawSid = req?.agent?.session?.id ?? req?.agent?.id ?? req?.session?.id;
    const sessionId = rawSid ? String(rawSid) : '';
    const binding = bindingForSession(sessionId);
    if (!sessionId || !binding) {
      return typeof next === 'function' ? next() : undefined;
    }
    const refused = currentContract ? 'rejected' : { behavior: 'reject' };
    const cancelled = currentContract ? 'cancelled' : { behavior: 'reject' };
    if (req?.signal?.aborted) return cancelled;

    return interactions.runSerialized(
      binding.chatId,
      async () => {
        if (req?.signal?.aborted) return cancelled;
        const ch = channelFor(binding.chatId);
        const handle = interactions.createApprovalHandle(sessionId, { chatId: binding.chatId, signal: req?.signal });
        if (!handle) return refused;

        const callId = req?.callId ? String(req.callId) : '';
        const prompt = formatApprovalPrompt(req, {
          toolArgs: callId && recentToolCalls.has(callId) ? recentToolCalls.get(callId) : undefined,
        });
        const sendRes = await raceWithAbort(ch.sendText(binding.chatId, prompt), { signal: req?.signal, timeoutMs: 20_000 });
        if (sendRes.status === 'aborted' || req?.signal?.aborted) {
          handle.cancel('cancelled');
          return cancelled;
        }
        if (sendRes.status !== 'sent') {
          handle.cancel('cancelled');
          log(`[gateway:bridge] 审批请求发送失败 (${binding.chatId}): ${sendRes.error?.message ?? sendRes.status}`);
          return refused;
        }
        handle.activate();
        const verdict = await handle.promise;
        if (verdict === 'allow') return currentContract ? 'allowed-once' : { behavior: 'allow' };
        if (verdict === 'reject') return currentContract ? 'rejected' : { behavior: 'reject' };
        if (verdict === 'timeout') {
          await ch.sendText(binding.chatId, '审批已超时自动取消，本次未执行。').catch(() => undefined);
        }
        return cancelled;
      },
      { signal: req?.signal, onAborted: () => cancelled },
    );
  }

  async function handleUserQuestionsRequest(req, next) {
    const rawSid = req?.agent?.session?.id ?? req?.agent?.id ?? req?.session?.id;
    const sessionId = rawSid ? String(rawSid) : '';
    const binding = bindingForSession(sessionId);
    if (!sessionId || !binding) {
      return typeof next === 'function' ? next() : undefined;
    }
    const list = Array.isArray(req?.questions) ? req.questions : [];
    if (list.length === 0 || list.some((q) => !validUserQuestion(q))) {
      throw new Error('无法在当前 IM 聊天展示这个问题');
    }
    if (req?.signal?.aborted) {
      throw req.signal.reason ?? new Error('Aborted');
    }

    return interactions.runSerialized(
      binding.chatId,
      async () => {
        if (req?.signal?.aborted) throw req.signal.reason ?? new Error('Aborted');
        const ch = channelFor(binding.chatId);
        const handle = interactions.createQuestionHandle(sessionId, list, { chatId: binding.chatId, signal: req?.signal });
        if (!handle) throw new Error('当前聊天已有未完成的问题');
        void handle.promise.catch(() => undefined);

        const sendRes = await raceWithAbort(ch.sendText(binding.chatId, formatUserQuestion(list[0], 0, list.length)), {
          signal: req?.signal,
          timeoutMs: 20_000,
        });
        if (sendRes.status === 'aborted' || req?.signal?.aborted) {
          handle.cancel(req?.signal?.reason ?? new Error('Aborted'));
          throw req?.signal?.reason ?? new Error('Aborted');
        }
        if (sendRes.status !== 'sent') {
          const err = sendRes.error instanceof Error ? sendRes.error : new Error('交互问题未能发送到 IM 聊天');
          handle.cancel(err);
          throw err;
        }
        handle.activate();
        return await handle.promise;
      },
      { signal: req?.signal },
    );
  }

  // 监听宿主 approval/request 与 user-questions/request：必须带 { global: true, prepend: true } 抢在桌面端 UI 之前拦截 IM 会话
  let disposeApprovalListener = null;
  let disposeQuestionsListener = null;
  let disposeServiceListener = null;
  let legacyQuestionTimer = null;
  let disposed = false;
  const legacyRestoreFns = [];
  const wrappedQuestionServices = new WeakSet();
  const QUESTION_WRAPPER_TAG = Symbol('dsh-muninn.user-question-wrapper');

  function wrapUserQuestionsService(candidate) {
    if (disposed) return false;
    let svc = candidate;
    if (svc === undefined) {
      try {
        svc = typeof ctx?.get === 'function' ? ctx.get('userQuestions', false) : ctx?.userQuestions;
      } catch {
        return false;
      }
    }
    if (!svc || typeof svc !== 'object' || typeof svc.ask !== 'function') return false;
    const desc = Reflect.getOwnPropertyDescriptor(svc, 'ask');
    if (wrappedQuestionServices.has(svc) || desc?.value?.[QUESTION_WRAPPER_TAG]) return true;
    const origAsk = svc.ask;
    const wrappedAsk = (request) => handleUserQuestionsRequest(request, () => origAsk.call(svc, request));
    Object.defineProperty(wrappedAsk, QUESTION_WRAPPER_TAG, { value: true });
    try {
      svc.ask = wrappedAsk;
    } catch {
      return false;
    }
    wrappedQuestionServices.add(svc);
    legacyRestoreFns.push(() => {
      if (Reflect.getOwnPropertyDescriptor(svc, 'ask')?.value !== wrappedAsk) return;
      if (desc) Reflect.defineProperty(svc, 'ask', desc);
      else Reflect.deleteProperty(svc, 'ask');
    });
    return true;
  }

  if (typeof ctx?.on === 'function') {
    disposeApprovalListener = ctx.on('approval/request', (req, next) => handleApprovalRequest(req, next), {
      global: true,
      prepend: true,
    });
    disposeQuestionsListener = ctx.on('user-questions/request', (req, next) => handleUserQuestionsRequest(req, next), {
      global: true,
      prepend: true,
    });
    disposeServiceListener = ctx.on(
      'internal/service',
      (name, svc) => {
        if (name === 'userQuestions' && wrapUserQuestionsService(svc) && legacyQuestionTimer) {
          clearTimeout(legacyQuestionTimer);
          legacyQuestionTimer = null;
        }
      },
      { global: true },
    );
  }
  if (!wrapUserQuestionsService()) {
    let attempt = 0;
    const tryWrap = () => {
      if (disposed || attempt >= 10) return;
      legacyQuestionTimer = setTimeout(() => {
        legacyQuestionTimer = null;
        if (wrapUserQuestionsService()) return;
        attempt += 1;
        tryWrap();
      }, Math.min(50 * 2 ** attempt, 2000));
      legacyQuestionTimer.unref?.();
    };
    tryWrap();
  }

  /**
   * 主动向已连接的微信 / Telegram 账号发送消息、图片或文件（供 im_send 工具及心跳/定时任务调用）。
   */
  async function sendProactive({ text = '', filePath = '', filePaths = [], platform = 'weixin', chatId = '', urgent = false } = {}) {
    const clean = String(text ?? '').trim();
    const files = [];
    if (typeof filePath === 'string' && filePath.trim()) files.push(filePath.trim());
    if (Array.isArray(filePaths)) {
      for (const f of filePaths) {
        if (typeof f === 'string' && f.trim()) files.push(f.trim());
      }
    }
    if (!clean && files.length === 0) return { ok: false, error: '消息内容与附件不能同时为空' };

    if (!urgent && config.quietHoursEnabled && isInQuietHours(config)) {
      return { ok: false, muted: true, error: `当前处于夜间免打扰时段（${config.quietStart}–${config.quietEnd}），已静默拦截` };
    }

    const plat = String(platform || 'weixin').toLowerCase();
    let targetChatId = String(chatId || '').trim();
    if (!targetChatId) {
      if (plat === 'telegram') {
        targetChatId = sessionState.windows.find((w) => w.platform === 'telegram' && !w.archived && w.chatId)?.chatId || '';
      } else {
        targetChatId =
          channel.getStatus().allowedUserId ||
          sessionState.windows.find((w) => w.platform === 'weixin' && !w.archived && w.chatId)?.chatId ||
          '';
      }
    }
    if (!targetChatId) {
      return { ok: false, error: `未找到已绑定的 ${plat} 接收账号，请先在「连接」页完成扫码登录或配置` };
    }

    const ch = channelFor(targetChatId);
    const st = ch.getStatus?.() || {};
    if (st.hasToken === false) {
      return { ok: false, error: `${plat} 尚未登录或未配置 Token，无法主动发送` };
    }
    let textSent = !clean;
    const sentFiles = [];
    let fileIdx = 0;
    try {
      if (clean) {
        await deliverReply(targetChatId, clean, { allowSegment: false });
        textSent = true;
      }
      for (; fileIdx < files.length; fileIdx += 1) {
        const fp = files[fileIdx];
        if (typeof ch.sendMediaFile !== 'function') {
          throw new Error(`${plat} 通道暂不支持发送文件附件`);
        }
        await ch.sendMediaFile(targetChatId, fp);
        sentFiles.push(path.basename(fp));
      }
      return { ok: true, delivered: true, platform: plat, chatId: targetChatId, length: clean.length, files: sentFiles };
    } catch (err) {
      const msg = err?.message ?? String(err);
      if (err?.ret === -2 && typeof ch.enqueuePending === 'function') {
        let pendingCount = 0;
        if (!textSent && clean) {
          pendingCount = ch.enqueuePending(targetChatId, { kind: 'text', text: clean });
        }
        const queuedFiles = [];
        for (let j = fileIdx; j < files.length; j += 1) {
          pendingCount = ch.enqueuePending(targetChatId, { kind: 'media', filePath: files[j] });
          queuedFiles.push(path.basename(files[j]));
        }
        log(`[gateway:bridge] 微信额度耗尽(ret=-2)，已暂存待补发队列 (${targetChatId}, 待发 ${pendingCount} 项)`);
        return {
          ok: true,
          delivered: false,
          queued: true,
          pendingCount,
          platform: plat,
          chatId: targetChatId,
          sentFiles,
          queuedFiles,
          message:
            '微信回复额度已耗尽或 context_token 已过期（ret=-2，并非通道断开，无需重新扫码）。已自动暂存至待补发队列，手机微信给机器人发任意一条消息后将自动补发。',
        };
      }
      console.warn(`[dsh-muninn:gateway] 主动发送失败 (${targetChatId}): ${msg}`);
      log(`[gateway:bridge] 主动发送失败 (${targetChatId}): ${msg}`);
      return { ok: false, error: msg };
    }
  }

  async function materializeWindowSession(win) {
    if (!win || !win.sessionId) return win;
    const agents = getService('agents');
    if (!agents || typeof agents.create !== 'function') return win;

    // 已是宿主 live agent，直接登记句柄返回
    if (typeof agents.get === 'function') {
      const liveAgent = agents.get(win.sessionId);
      if (liveAgent) {
        liveHandles.set(win.sessionId, { sessionId: win.sessionId, agent: liveAgent, dispose: async () => {} });
        return win;
      }
    }

    const defaultModel = getService('agentDefaultModel')?.currentSelection?.() || {};
    const presets = getService('agentPresets');
    const agentOptions = {
      ...(defaultModel.provider ? { provider: defaultModel.provider } : {}),
      ...(defaultModel.model ? { model: defaultModel.model } : {}),
    };
    const presetSetup = async (agentCtx) => {
      if (presets && typeof presets.mount === 'function') {
        await presets.mount(agentCtx, 'standard').catch(() => undefined);
      }
    };

    // 先尝试 resume 已有持久化会话
    if (typeof agents.resume === 'function') {
      try {
        const resumed = await agents.resume({
          resumeSessionId: win.sessionId,
          agentOptions,
          setup: presetSetup,
        });
        if (resumed?.agent) {
          liveHandles.set(win.sessionId, {
            sessionId: win.sessionId,
            agent: resumed.agent,
            dispose: resumed.dispose ?? (async () => {}),
          });
          return win;
        }
      } catch {
        /* 尚未在宿主持久化，下面走 create 实体化 */
      }
    }

    // 在宿主真实创建会话，让侧栏点击立即可切换打开
    try {
      const doCreate = () =>
        agents.create({
          sessionId: win.sessionId,
          meta: {
            cwd: win.cwd || cwd || process.cwd(),
            agentPreset: 'standard',
            ...(win.title ? { title: win.title } : {}),
          },
          agentOptions,
          setup: presetSetup,
        });
      const created = await (typeof agents.withoutInitiator === 'function' ? agents.withoutInitiator(doCreate) : doCreate());
      const actualId = created?.agent?.session?.id || created?.agent?.session?.header?.id || win.sessionId;
      if (actualId && actualId !== win.sessionId) {
        const oldId = win.sessionId;
        win.sessionId = actualId;
        if (win.chatId && sessionState.activeByChat[win.chatId] === oldId) {
          sessionState.activeByChat[win.chatId] = actualId;
        }
        saveSessions();
      }
      if (created?.agent) {
        liveHandles.set(win.sessionId, {
          sessionId: win.sessionId,
          agent: created.agent,
          dispose: created.dispose ?? (async () => {}),
        });
      }
    } catch (err) {
      log(`[gateway:bridge] 实体化频道窗口会话失败 (${win.sessionId}): ${err?.message ?? err}`);
    }
    return win;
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
    await materializeWindowSession(win);
    return win;
  }

  async function ensureWindow(sessionId) {
    const win = sessionState.windows.find((w) => w.sessionId === sessionId);
    if (!win) return { ok: false, error: '窗口不存在' };
    await materializeWindowSession(win);
    return { ok: true, window: win };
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
    disposed = true;
    if (legacyQuestionTimer) {
      clearTimeout(legacyQuestionTimer);
      legacyQuestionTimer = null;
    }
    for (const restore of legacyRestoreFns.splice(0)) {
      try {
        restore();
      } catch {
        /* ignore */
      }
    }
    debouncer.dispose();
    for (const track of activeReplies.values()) clearInterval(track.typingTimer);
    activeReplies.clear();
    turnBuffers.clear();
    presentedFilesByTurn.clear();
    recentToolCalls.clear();
    interactions.dispose();
    for (const fn of [
      disposeSessionListener,
      disposeDisposedListener,
      disposeApprovalListener,
      disposeQuestionsListener,
      disposeServiceListener,
    ]) {
      if (typeof fn === 'function') {
        try {
          fn();
        } catch {
          /* ignore */
        }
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
      daemon: daemonCtrl.getStatus(),
      platforms,
      inQuietHours: isInQuietHours(config),
      pendingBuffers: debouncer.pendingCount(),
      pendingBufferDetails: debouncer.getPendingDetails ? debouncer.getPendingDetails() : [],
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
    ensureWindow,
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
    sendProactive,
    setDaemonAutoStart: (enabled) => daemonCtrl.setAutoStart(enabled),
    getDaemonStatus: () => daemonCtrl.getStatus(),
    onInboundMessage,
    dispose,
  };
}
