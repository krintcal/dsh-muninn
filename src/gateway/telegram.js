/**
 * src/gateway/telegram.js — 零依赖 Telegram Bot API 长轮询通道（纯内置 fetch，无需公网 IP）。
 */
import fs from 'node:fs';
import path from 'node:path';

function sleep(ms, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    if (typeof t.unref === 'function') t.unref();
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(t);
          resolve();
        },
        { once: true },
      );
    }
  });
}

export function createTelegramChannel({ stateDir, onMessage, log = () => {} } = {}) {
  const statePath = path.join(stateDir, 'telegram-state.json');
  let state = loadState();
  let status = 'disconnected'; // 'unconfigured' | 'connected' | 'disconnected' | 'error'
  let statusMessage = state.botToken ? '已配置 Token（未启动）' : '尚未配置 Bot Token';
  let botUsername = '';
  let lastError = '';
  let stopped = true;
  let lifecycle = null;
  let loopPromise = null;

  function loadState() {
    try {
      const p = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      return {
        enabled: p.enabled === true,
        botToken: typeof p.botToken === 'string' ? p.botToken.trim() : '',
        allowedUserIds: Array.isArray(p.allowedUserIds) ? p.allowedUserIds.map(String) : [],
        offset: Number(p.offset) || 0,
      };
    } catch {
      return { enabled: false, botToken: '', allowedUserIds: [], offset: 0 };
    }
  }

  function flushState() {
    try {
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      const tmp = `${statePath}.tmp`;
      fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, statePath);
    } catch {
      /* ignore */
    }
  }

  async function tgApi(method, body, timeoutMs = 15_000) {
    if (!state.botToken) throw new Error('未配置 Telegram Bot Token');
    const signals = [AbortSignal.timeout(timeoutMs)];
    if (lifecycle?.signal) signals.push(lifecycle.signal);
    const res = await fetch(`https://api.telegram.org/bot${state.botToken}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.any(signals),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.description || `Telegram ${method} HTTP ${res.status}`);
    }
    return data.result;
  }

  async function pollLoop() {
    const gen = lifecycle;
    const alive = () => !stopped && lifecycle === gen && !gen?.signal?.aborted;
    try {
      const me = await tgApi('getMe', {}, 15_000);
      if (!alive()) return;
      botUsername = me?.username ? `@${me.username}` : '';
      status = 'connected';
      statusMessage = `Telegram 已连接${botUsername ? ` (${botUsername})` : ''}`;
      lastError = '';
    } catch (err) {
      if (!alive()) return;
      status = 'error';
      statusMessage = 'Telegram 连接失败';
      lastError = err?.message ?? String(err);
      return;
    }

    while (alive()) {
      let updates;
      try {
        updates = await tgApi('getUpdates', { offset: state.offset, timeout: 30, allowed_updates: ['message'] }, 40_000);
      } catch (err) {
        if (!alive()) return;
        status = 'error';
        statusMessage = 'Telegram 轮询异常，5 秒后重试';
        lastError = err?.message ?? String(err);
        await sleep(5000, gen?.signal);
        continue;
      }
      if (!alive()) return;
      if (status !== 'connected') {
        status = 'connected';
        statusMessage = `Telegram 已连接${botUsername ? ` (${botUsername})` : ''}`;
        lastError = '';
      }
      if (Array.isArray(updates)) {
        for (const u of updates) {
          if (!alive()) return;
          if (Number(u.update_id) >= state.offset) state.offset = Number(u.update_id) + 1;
          const m = u.message;
          if (!m || !m.chat?.id) continue;
          const userId = String(m.from?.id ?? m.chat.id);
          const chatId = `tg:${m.chat.id}`;
          if (state.allowedUserIds.length > 0 && !state.allowedUserIds.includes(userId)) continue;
          const text = String(m.text ?? m.caption ?? '').trim();
          if (!text) continue;
          try {
            await onMessage?.({
              platform: 'telegram',
              chatId,
              rawChatId: String(m.chat.id),
              userId,
              text,
              media: [],
              messageId: `tg:${m.chat.id}:${m.message_id}`,
            });
          } catch (err) {
            log(`[gateway:telegram] 处理消息异常: ${err?.message ?? err}`);
          }
        }
        if (updates.length > 0) flushState();
      }
    }
  }

  function configure(patch = {}) {
    if (typeof patch.enabled === 'boolean') state.enabled = patch.enabled;
    if (typeof patch.botToken === 'string' && patch.botToken.trim() !== state.botToken) {
      void stop();
      state.botToken = patch.botToken.trim();
      state.offset = 0;
      botUsername = '';
    }
    if (Array.isArray(patch.allowedUserIds)) {
      state.allowedUserIds = patch.allowedUserIds.map((s) => String(s).trim()).filter(Boolean);
    } else if (typeof patch.allowedUserIds === 'string') {
      state.allowedUserIds = patch.allowedUserIds
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    flushState();
    if (state.enabled && state.botToken) start();
    else void stop().catch(() => undefined);
    return getStatus();
  }

  function start() {
    if (!state.botToken) {
      status = 'unconfigured';
      statusMessage = '尚未配置 Bot Token';
      return;
    }
    if (!stopped && loopPromise && status !== 'error') return;
    lifecycle?.abort();
    lifecycle = new AbortController();
    stopped = false;
    const gen = lifecycle;
    loopPromise = pollLoop().catch((err) => {
      if (!stopped && lifecycle === gen) {
        status = 'error';
        statusMessage = 'Telegram 通道异常退出';
        lastError = err?.message ?? String(err);
      }
    });
  }

  async function stop() {
    stopped = true;
    lifecycle?.abort();
    const previous = loopPromise;
    loopPromise = null;
    lifecycle = null;
    status = state.botToken ? 'disconnected' : 'unconfigured';
    statusMessage = state.botToken ? '已断开' : '尚未配置 Bot Token';
    await previous?.catch(() => undefined);
  }

  async function sendText(chatId, text) {
    const rawChatId = String(chatId).startsWith('tg:') ? String(chatId).slice(3) : String(chatId);
    const s = String(text ?? '').trim();
    if (!s) return;
    for (let i = 0; i < s.length; i += 3900) {
      await tgApi('sendMessage', { chat_id: rawChatId, text: s.slice(i, i + 3900) });
    }
  }

  async function sendMediaFile(chatId, filePath, caption = '') {
    if (!state.botToken) throw new Error('未配置 Telegram Bot Token');
    const resolved = String(filePath || '').trim();
    if (!resolved || !fs.existsSync(resolved)) throw new Error(`找不到文件：${resolved}`);
    const rawChatId = String(chatId).startsWith('tg:') ? String(chatId).slice(3) : String(chatId);
    const ext = path.extname(resolved).toLowerCase();
    const isPhoto = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext);
    const buf = await fs.promises.readFile(resolved);
    const form = new FormData();
    form.set('chat_id', rawChatId);
    if (caption && String(caption).trim()) form.set('caption', String(caption).trim().slice(0, 1024));
    form.set(isPhoto ? 'photo' : 'document', new Blob([buf]), path.basename(resolved));
    const signals = [AbortSignal.timeout(60_000)];
    if (lifecycle?.signal) signals.push(lifecycle.signal);
    const res = await fetch(`https://api.telegram.org/bot${state.botToken}/${isPhoto ? 'sendPhoto' : 'sendDocument'}`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.any(signals),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.description || `Telegram sendMedia HTTP ${res.status}`);
    }
  }

  async function sendTyping(chatId) {
    const rawChatId = String(chatId).startsWith('tg:') ? String(chatId).slice(3) : String(chatId);
    try {
      await tgApi('sendChatAction', { chat_id: rawChatId, action: 'typing' }, 5000);
    } catch {
      /* ignore */
    }
  }

  function getStatus() {
    return {
      id: 'telegram',
      label: 'Telegram',
      enabled: state.enabled,
      status,
      statusMessage,
      connected: status === 'connected',
      hasToken: Boolean(state.botToken),
      botUsername,
      allowedUserIds: state.allowedUserIds,
      lastError,
    };
  }

  return { start, stop, configure, sendText, sendMediaFile, sendTyping, getStatus };
}
