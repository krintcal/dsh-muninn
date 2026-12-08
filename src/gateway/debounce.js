/**
 * src/gateway/debounce.js — 真·滑动静默窗口缓冲器（Sliding Debounce + 图文同窗合并）。
 *
 * 与传统「收到第 2 条就抢发」的合并器不同：
 *   - 第 1 条消息进入缓冲池，启动 debounceMs 倒计时；
 *   - 窗口内每来第 2、3、N 条消息（文字、图片、语音、文件统统入池），追加拼接并**重置倒计时**；
 *   - 直到用户真正停手满 debounceMs 才一次性 flush 给模型；
 *   - 支持快捷后缀：`!!` 立即提交、`..` 临时加倍等待窗口。
 */

export function parseControlSuffix(raw) {
  const s = String(raw ?? '');
  if (s.endsWith('!!')) return { text: s.slice(0, -2).trimEnd(), control: 'commit' };
  if (s.endsWith('..')) return { text: s.slice(0, -2).trimEnd(), control: 'extend' };
  return { text: s, control: 'none' };
}

export function createSlidingDebouncer({ timeoutMs = 6000, onFlush } = {}) {
  let currentTimeoutMs = Math.max(0, Math.min(60_000, Number(timeoutMs) || 0));
  const buffers = new Map();

  function setTimeoutMs(ms) {
    const n = Number(ms);
    if (Number.isFinite(n)) {
      currentTimeoutMs = Math.max(0, Math.min(60_000, Math.round(n)));
    }
    return currentTimeoutMs;
  }

  function getTimeoutMs() {
    return currentTimeoutMs;
  }

  function clearTimer(entry) {
    if (entry?.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
    }
  }

  function buildPayload(entry) {
    return {
      text: entry.texts.filter(Boolean).join('\n').trim(),
      media: entry.media.slice(),
      count: entry.count,
      refreshCount: entry.refreshCount || 0,
      messages: entry.messages.slice(),
    };
  }

  function flush(key) {
    const entry = buffers.get(key);
    if (!entry) return null;
    clearTimer(entry);
    buffers.delete(key);
    return buildPayload(entry);
  }

  function cancel(key) {
    const entry = buffers.get(key);
    if (!entry) return false;
    clearTimer(entry);
    buffers.delete(key);
    return true;
  }

  function ingest(key, msg = {}) {
    const rawText = typeof msg.text === 'string' ? msg.text.trim() : '';
    const media = Array.isArray(msg.media) ? msg.media : [];
    const { text, control } = parseControlSuffix(rawText);

    if (!text && media.length === 0 && control === 'none') {
      return { kind: 'ignored' };
    }

    const now = performance.now();
    let entry = buffers.get(key);
    const isRefresh = Boolean(entry);
    if (!entry) {
      entry = {
        texts: [],
        media: [],
        messages: [],
        count: 0,
        refreshCount: 0,
        extended: false,
        createdAt: now,
        lastMessageAt: now,
        expiresAt: now,
        timer: null,
      };
      buffers.set(key, entry);
    } else {
      entry.refreshCount += 1;
      entry.lastMessageAt = now;
    }

    if (text) entry.texts.push(text);
    if (media.length > 0) entry.media.push(...media);
    entry.messages.push(msg);
    entry.count += 1;
    if (control === 'extend') entry.extended = true;

    // 显式 !! 或静默窗口为 0 → 立即合并提交
    if (control === 'commit' || currentTimeoutMs <= 0) {
      const payload = flush(key);
      return { kind: 'flushed', ...payload };
    }

    // 每来新消息都重置滑动倒计时，一次性收集完对话再统一发送（`..` 在本窗口内保持加倍等待）
    clearTimer(entry);
    const delay = entry.extended ? Math.min(120_000, currentTimeoutMs * 2) : currentTimeoutMs;
    entry.expiresAt = now + delay;
    entry.timer = setTimeout(() => {
      const payload = flush(key);
      if (payload && typeof onFlush === 'function') {
        try {
          onFlush(key, payload);
        } catch {
          /* 回调异常不影响后续消息 */
        }
      }
    }, delay);
    if (typeof entry.timer.unref === 'function') entry.timer.unref();

    return { kind: 'buffered', count: entry.count, refreshed: isRefresh, refreshCount: entry.refreshCount, waitMs: delay };
  }

  function getPendingDetails() {
    const now = performance.now();
    const out = [];
    for (const [key, entry] of buffers.entries()) {
      out.push({
        key,
        count: entry.count,
        refreshCount: entry.refreshCount,
        remainingMs: Math.max(0, Math.round(entry.expiresAt - now)),
      });
    }
    return out;
  }

  function has(key) {
    return buffers.has(key);
  }

  function pendingCount() {
    return buffers.size;
  }

  function dispose() {
    for (const entry of buffers.values()) clearTimer(entry);
    buffers.clear();
  }

  return {
    ingest,
    flush,
    cancel,
    has,
    pendingCount,
    getPendingDetails,
    setTimeoutMs,
    getTimeoutMs,
    dispose,
  };
}
