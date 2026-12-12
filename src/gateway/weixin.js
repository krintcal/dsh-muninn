/**
 * src/gateway/weixin.js — 零依赖腾讯官方 iLink Bot 微信通道（ilinkai.weixin.qq.com）。
 *
 * 仅使用 Node 内置 fetch / node:crypto / node:fs：
 *   - 扫码登录（get_bot_qrcode → get_qrcode_status）与登录态持久化
 *   - 长轮询收消息（getupdates + syncBuf 游标断电恢复）
 *   - CDN AES-128-ECB 媒体下载（图片/语音/文件）+ 语音转文字
 *   - 出站文本分片串行发送（sendmessage）与「正在输入」状态（sendtyping）
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { encodeQrSvgPath } from './qr.js';

const DEFAULT_BASE_URL = 'https://ilinkai.weixin.qq.com';
const CDN_BASE_URL = 'https://novac2c.cdn.weixin.qq.com/c2c';
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
const MAX_TEXT_CHUNK = 3800;

const ITEM_TEXT = 1;
const ITEM_IMAGE = 2;
const ITEM_VOICE = 3;
const ITEM_FILE = 4;
const ITEM_VIDEO = 5;

const UPLOAD_IMAGE = 1;
const UPLOAD_VIDEO = 2;
const UPLOAD_FILE = 3;

function aesEcbPaddedSize(plaintextSize) {
  return Math.ceil((plaintextSize + 1) / 16) * 16;
}

function encryptAesEcb(plaintext, key) {
  const cipher = crypto.createCipheriv('aes-128-ecb', key, null);
  return Buffer.concat([cipher.update(plaintext), cipher.final()]);
}

function classifyMediaByExt(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext)) return 'image';
  if (['.mp4', '.mov', '.webm', '.m4v'].includes(ext)) return 'video';
  return 'file';
}

function pickStr(obj, ...keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return undefined;
}

function decryptAesEcb(ciphertext, key) {
  const decipher = crypto.createDecipheriv('aes-128-ecb', key, null);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function parseAesKey(b64) {
  const decoded = Buffer.from(b64, 'base64');
  if (decoded.length === 16) return decoded;
  if (decoded.length === 32 && /^[0-9a-fA-F]{32}$/.test(decoded.toString('ascii'))) {
    return Buffer.from(decoded.toString('ascii'), 'hex');
  }
  return undefined;
}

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

function atomicWritePrivate(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, filePath);
}

export function splitLongText(text, maxLen = MAX_TEXT_CHUNK) {
  const s = String(text ?? '').trim();
  if (!s) return [];
  if (s.length <= maxLen) return [s];
  const chunks = [];
  let rest = s;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf('\n', maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

export function createWeixinChannel({ stateDir, onMessage, onStatusChange, log = () => {} } = {}) {
  const dir = stateDir;
  const statePath = path.join(dir, 'weixin-state.json');
  const outboxPath = path.join(dir, 'weixin-outbox.json');
  const leasePath = path.join(dir, 'weixin-poller.lease.json');
  const mediaDir = path.join(dir, 'media');
  const OUTBOX_TTL_MS = 12 * 60 * 60 * 1000;
  const OUTBOX_MAX = 12;
  const LEASE_TTL_MS = 35_000;
  const processRole = process.argv.some((a) => /profiles[\\/]desktop/i.test(String(a))) ? 'desktop' : 'web';

  function isPidAlive(pid) {
    if (!Number.isInteger(pid) || pid <= 0) return false;
    if (pid === process.pid) return true;
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }

  /** 跨进程单 poller 租约：desktop 优先级高于 web 后台守护，防止双进程同时拉取 getupdates 产生重复对话。 */
  function tryAcquirePollerLease() {
    try {
      const now = Date.now();
      if (fs.existsSync(leasePath)) {
        const cur = JSON.parse(fs.readFileSync(leasePath, 'utf8'));
        if (cur && cur.pid && cur.pid !== process.pid && isPidAlive(cur.pid) && now - Number(cur.updatedAt || 0) < LEASE_TTL_MS) {
          if (cur.role === 'desktop' || cur.role === processRole) {
            return false;
          }
        }
      }
      atomicWritePrivate(leasePath, `${JSON.stringify({ pid: process.pid, role: processRole, updatedAt: now })}\n`);
      return true;
    } catch {
      return true;
    }
  }

  function releasePollerLease() {
    try {
      if (!fs.existsSync(leasePath)) return;
      const cur = JSON.parse(fs.readFileSync(leasePath, 'utf8'));
      if (cur && cur.pid === process.pid) fs.unlinkSync(leasePath);
    } catch {
      /* ignore */
    }
  }

  let state = loadState();
  let outbox = loadOutbox();
  let flushingOutbox = false;
  let status = state.botToken ? 'disconnected' : 'unpaired'; // 'unpaired' | 'qr_waiting' | 'connected' | 'disconnected' | 'error'
  let statusMessage = state.botToken ? '已保存登录态（未启动）' : '尚未扫码登录';
  let qrUrl = '';
  let lastError = '';
  let lastSendAt = '';
  let lastSendError = '';
  let sendFailCount = 0;
  let stopped = true;
  let lifecycle = null;
  let loopPromise = null;
  const uin = Buffer.from(String(Math.floor(Math.random() * 0xffffffff)), 'utf8').toString('base64');
  const outboundChains = new Map();
  const lastSendMsByUser = new Map();
  const typingTickets = new Map();
  const MIN_SEND_GAP_MS = 850;

  function loadState() {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      return {
        botToken: typeof parsed.botToken === 'string' ? parsed.botToken : '',
        allowedUserId: typeof parsed.allowedUserId === 'string' ? parsed.allowedUserId : '',
        baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim() ? parsed.baseUrl.trim() : DEFAULT_BASE_URL,
        syncBuf: typeof parsed.syncBuf === 'string' ? parsed.syncBuf : '',
        contextTokens: parsed.contextTokens && typeof parsed.contextTokens === 'object' ? { ...parsed.contextTokens } : {},
        contextTokenUpdatedAt:
          parsed.contextTokenUpdatedAt && typeof parsed.contextTokenUpdatedAt === 'object'
            ? { ...parsed.contextTokenUpdatedAt }
            : {},
      };
    } catch {
      return {
        botToken: '',
        allowedUserId: '',
        baseUrl: DEFAULT_BASE_URL,
        syncBuf: '',
        contextTokens: {},
        contextTokenUpdatedAt: {},
      };
    }
  }

  function loadOutbox() {
    try {
      const parsed = JSON.parse(fs.readFileSync(outboxPath, 'utf8'));
      if (!Array.isArray(parsed)) return [];
      const cutoff = Date.now() - OUTBOX_TTL_MS;
      return parsed.filter((it) => it && typeof it === 'object' && Number(it.createdAt || 0) >= cutoff).slice(-OUTBOX_MAX);
    } catch {
      return [];
    }
  }

  function flushOutboxFile() {
    try {
      const cutoff = Date.now() - OUTBOX_TTL_MS;
      outbox = outbox.filter((it) => it && Number(it.createdAt || 0) >= cutoff).slice(-OUTBOX_MAX);
      atomicWritePrivate(outboxPath, `${JSON.stringify(outbox, null, 2)}\n`);
    } catch {
      /* ignore */
    }
  }

  function enqueuePending(toUserId, item) {
    if (!toUserId || !item || typeof item !== 'object') return outbox.length;
    const cutoff = Date.now() - OUTBOX_TTL_MS;
    outbox = outbox.filter((it) => it && Number(it.createdAt || 0) >= cutoff);
    const key =
      item.kind === 'media'
        ? `media:${toUserId}:${item.filePath || ''}`
        : `text:${toUserId}:${String(item.text || '').slice(0, 120)}`;
    if (!outbox.some((it) => it.dedupKey === key)) {
      outbox.push({
        dedupKey: key,
        toUserId,
        kind: item.kind === 'media' ? 'media' : 'text',
        ...(item.kind === 'media' ? { filePath: item.filePath, caption: item.caption || '' } : { text: String(item.text || '') }),
        createdAt: Date.now(),
      });
      if (outbox.length > OUTBOX_MAX) outbox = outbox.slice(-OUTBOX_MAX);
      flushOutboxFile();
    }
    return outbox.filter((it) => it.toUserId === toUserId).length;
  }

  async function flushPending(toUserId) {
    if (flushingOutbox || !toUserId) return { flushed: 0, remaining: outbox.length };
    const cutoff = Date.now() - OUTBOX_TTL_MS;
    outbox = outbox.filter((it) => it && Number(it.createdAt || 0) >= cutoff);
    const targets = outbox.filter((it) => it.toUserId === toUserId);
    if (targets.length === 0) return { flushed: 0, remaining: outbox.length };
    flushingOutbox = true;
    let flushed = 0;
    try {
      for (const entry of targets) {
        try {
          if (entry.kind === 'media') {
            if (entry.filePath && fs.existsSync(entry.filePath)) {
              await sendMediaFile(toUserId, entry.filePath, entry.caption || '');
            }
          } else if (entry.text) {
            await sendText(toUserId, entry.text);
          }
          outbox = outbox.filter((it) => it !== entry);
          flushed += 1;
          flushOutboxFile();
        } catch (err) {
          log(`[gateway:weixin] 自动补发待发队列中断: ${err?.message ?? err}`);
          if (err?.ret === -2) break;
        }
      }
      if (flushed > 0) {
        log(`[gateway:weixin] 收到新 context_token，已自动补发 ${flushed} 条待发消息/附件`);
      }
    } finally {
      flushingOutbox = false;
    }
    return { flushed, remaining: outbox.filter((it) => it.toUserId === toUserId).length };
  }

  function flushState() {
    try {
      atomicWritePrivate(statePath, `${JSON.stringify(state, null, 2)}\n`);
    } catch (err) {
      log(`[gateway:weixin] 状态落盘失败: ${err?.message ?? err}`);
    }
  }

  function setStatus(nextStatus, message, extra = {}) {
    status = nextStatus;
    statusMessage = message;
    if (extra.qrUrl !== undefined) qrUrl = extra.qrUrl;
    if (extra.error !== undefined) lastError = extra.error;
    try {
      onStatusChange?.(getStatus());
    } catch {
      /* ignore */
    }
  }

  function headers() {
    const h = {
      'content-type': 'application/json',
      'iLink-App-ClientVersion': '1',
      'X-WECHAT-UIN': uin,
    };
    if (state.botToken) {
      h.Authorization = `Bearer ${state.botToken}`;
      h.AuthorizationType = 'ilink_bot_token';
    }
    return h;
  }

  async function request(apiPath, body, timeoutMs = 15_000, tolerateRet1 = false, { bindLifecycle = true } = {}) {
    const base = state.baseUrl || DEFAULT_BASE_URL;
    const signals = [AbortSignal.timeout(timeoutMs)];
    if (bindLifecycle && lifecycle?.signal) signals.push(lifecycle.signal);
    const res = await fetch(`${base}${apiPath}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.any(signals),
    });
    if (!res.ok) {
      const err = new Error(`weixin ${apiPath} HTTP ${res.status}`);
      err.httpStatus = res.status;
      throw err;
    }
    const data = await res.json();
    const ret = Number(data?.ret ?? 0);
    const errcode = Number(data?.errcode ?? 0);
    if (tolerateRet1 && ret === 1 && errcode === 0) return data;
    if (ret !== 0 || errcode !== 0) {
      const err = new Error(`weixin ${apiPath} ret=${ret} errcode=${errcode} ${String(data?.errmsg ?? '')}`);
      err.errcode = errcode;
      err.ret = ret;
      throw err;
    }
    return data;
  }

  async function downloadMedia(mediaRef, hexKey, extFallback = '.bin', prefix = 'file') {
    const param = pickStr(mediaRef, 'encrypt_query_param');
    const url = param ? `${CDN_BASE_URL}/download?encrypted_query_param=${encodeURIComponent(param)}` : pickStr(mediaRef, 'full_url');
    if (!url) return null;
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'https:') return null;
      const res = await fetch(url, { signal: AbortSignal.timeout(45_000), redirect: 'manual' });
      if (!res.ok) return null;
      const arrBuf = await res.arrayBuffer();
      if (arrBuf.byteLength > MAX_MEDIA_BYTES) return null;
      let buf = Buffer.from(arrBuf);
      let key;
      if (hexKey && /^[a-fA-F0-9]{32}$/.test(hexKey)) key = Buffer.from(hexKey, 'hex');
      else if (pickStr(mediaRef, 'aes_key')) key = parseAesKey(pickStr(mediaRef, 'aes_key'));
      if (key) buf = decryptAesEcb(buf, key);

      let ext = extFallback;
      let mediaType = 'application/octet-stream';
      if (prefix === 'image') {
        if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
          ext = '.png';
          mediaType = 'image/png';
        } else if (buf.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) {
          ext = '.jpg';
          mediaType = 'image/jpeg';
        } else if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
          ext = '.webp';
          mediaType = 'image/webp';
        } else if (/^GIF8[79]a$/.test(buf.subarray(0, 6).toString('ascii'))) {
          ext = '.gif';
          mediaType = 'image/gif';
        }
      }
      fs.mkdirSync(mediaDir, { recursive: true });
      const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${ext}`;
      const filePath = path.join(mediaDir, fileName);
      fs.writeFileSync(filePath, buf);
      return { kind: prefix === 'image' ? 'image' : 'file', path: filePath, mediaType, name: fileName };
    } catch {
      return null;
    }
  }

  async function parseInbound(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const m = raw.message && typeof raw.message === 'object' ? { ...raw, ...raw.message } : raw;
    if (m.message_type !== undefined && Number(m.message_type) !== 1) return null;
    const fromUserId = pickStr(m, 'from_user_id', 'from_user');
    if (!fromUserId) return null;

    const parts = [];
    const media = [];
    if (typeof m.text === 'string' && m.text.trim()) parts.push(m.text.trim());
    if (Array.isArray(m.item_list)) {
      for (const it of m.item_list) {
        const type = Number(it?.type ?? 0);
        if (type === ITEM_TEXT) {
          const t = pickStr(it.text_item, 'text');
          if (t) parts.push(t);
        } else if (type === ITEM_IMAGE) {
          const img = it.image_item;
          const dl = await downloadMedia(img?.media, pickStr(img, 'aeskey'), '.png', 'image');
          if (dl) media.push(dl);
        } else if (type === ITEM_VOICE) {
          const voice = it.voice_item;
          const asr = pickStr(voice, 'text');
          if (asr) parts.push(`[语音] ${asr}`);
          else {
            const dl = await downloadMedia(voice?.media, undefined, '.silk', 'voice');
            if (dl) media.push(dl);
          }
        } else if (type === ITEM_FILE) {
          const fi = it.file_item;
          const fname = pickStr(fi, 'file_name') || 'file.bin';
          const dl = await downloadMedia(fi?.media, undefined, path.extname(fname) || '.bin', 'file');
          if (dl) media.push({ ...dl, name: fname });
        } else if (type === ITEM_VIDEO) {
          const vi = it.video_item;
          const dl = await downloadMedia(vi?.media, undefined, '.mp4', 'video');
          if (dl) media.push({ ...dl, kind: 'video' });
        }
      }
    }

    const contextToken = pickStr(m, 'context_token');
    const messageId = String(m.message_id ?? m.msg_id ?? `${fromUserId}:${m.create_time_ms ?? Date.now()}`);
    return {
      chatId: fromUserId,
      userId: fromUserId,
      text: parts.join('\n').trim(),
      media,
      messageId,
      contextToken,
    };
  }

  async function fetchQrCode() {
    const qr = await request('/ilink/bot/get_bot_qrcode?bot_type=3', {}, 15_000);
    const qrcodeId = pickStr(qr, 'qrcode', 'qrcode_id');
    const nextQrUrl = pickStr(qr, 'qrcode_img_content', 'qrcode_url', 'url');
    if (!qrcodeId || !nextQrUrl) {
      throw new Error('微信接口返回的二维码字段为空');
    }
    setStatus('qr_waiting', '请使用微信扫码确认登录', { qrUrl: nextQrUrl, error: '' });
    log('[gateway:weixin] 已生成登录二维码，等待微信扫码');
    return { qrcodeId, qrUrl: nextQrUrl };
  }

  async function waitQrConfirmation(qrcodeId) {
    while (!stopped && !lifecycle?.signal?.aborted) {
      let st;
      try {
        st = await request(`/ilink/bot/get_qrcode_status?qrcode=${encodeURIComponent(qrcodeId)}`, {}, 40_000, true);
      } catch {
        await sleep(2000, lifecycle?.signal);
        continue;
      }
      const qrState = String(st?.status ?? '');
      if (Number(st?.ret ?? 0) === 0 && qrState === 'confirmed') {
        const token = pickStr(st, 'bot_token');
        const userId = pickStr(st, 'ilink_user_id');
        if (!token || !userId) throw new Error('微信登录返回缺少 token 或 userId');
        state.botToken = token;
        const newBase = pickStr(st, 'baseurl', 'base_url');
        if (newBase) state.baseUrl = newBase;
        if (!state.allowedUserId) state.allowedUserId = userId;
        flushState();
        setStatus('connected', '微信已连接', { qrUrl: '', error: '' });
        log(`[gateway:weixin] 微信登录成功，绑定用户 ${userId}`);
        return 'confirmed';
      }
      if (qrState === 'scaned' || qrState === 'scanned') {
        setStatus('qr_waiting', '已扫码，请在手机微信上点击确认…', { qrUrl });
      }
      if (qrState === 'expired') {
        log('[gateway:weixin] 二维码过期，自动刷新');
        return 'expired';
      }
      await sleep(2000, lifecycle?.signal);
    }
    return 'stopped';
  }

  async function loginLoop(initialQrcodeId = '') {
    let pendingId = initialQrcodeId;
    while (!stopped && !lifecycle?.signal?.aborted) {
      let qrcodeId = pendingId;
      pendingId = '';
      if (!qrcodeId) {
        try {
          const res = await fetchQrCode();
          qrcodeId = res.qrcodeId;
        } catch (err) {
          setStatus('error', '获取微信二维码失败，5 秒后重试', { error: err?.message ?? String(err) });
          await sleep(5000, lifecycle?.signal);
          continue;
        }
      }
      const outcome = await waitQrConfirmation(qrcodeId);
      if (outcome === 'confirmed') return true;
      if (outcome === 'stopped') return false;
    }
    return false;
  }

  async function pollLoop(initialQrcodeId = '') {
    const gen = lifecycle;
    const alive = () => !stopped && lifecycle === gen && !gen?.signal?.aborted;

    if (state.botToken) {
      setStatus('connected', '微信已连接（自动恢复）', { qrUrl: '', error: '' });
    } else if (!(await loginLoop(initialQrcodeId))) {
      return;
    }

    let staleCount = 0;
    while (alive()) {
      if (!tryAcquirePollerLease()) {
        await sleep(4000, gen?.signal);
        continue;
      }
      let data;
      try {
        data = await request(
          '/ilink/bot/getupdates',
          { get_updates_buf: state.syncBuf || '', base_info: { channel_version: '1.0.0' } },
          75_000,
        );
      } catch (err) {
        if (!alive()) return;
        if (err?.errcode === -14) {
          staleCount += 1;
          if (staleCount >= 3) {
            state.botToken = '';
            state.syncBuf = '';
            flushState();
            setStatus('unpaired', '登录态已失效，请重新扫码', { qrUrl: '', error: err.message });
            if (!(await loginLoop())) return;
            staleCount = 0;
            continue;
          }
          await sleep(60_000, gen?.signal);
          continue;
        }
        staleCount = 0;
        setStatus('error', '长轮询异常，5 秒后自动重连', { error: err?.message ?? String(err) });
        await sleep(5000, gen?.signal);
        continue;
      }
      if (!alive()) return;
      staleCount = 0;
      if (status !== 'connected') setStatus('connected', '微信已连接', { error: '' });

      const nextCursor = pickStr(data, 'get_updates_buf', 'cursor', 'sync_buf');
      if (nextCursor && nextCursor !== state.syncBuf) {
        state.syncBuf = nextCursor;
      }
      const rawList = data?.msgs ?? data?.messages ?? data?.updates;
      if (Array.isArray(rawList)) {
        for (const raw of rawList) {
          if (!alive()) return;
          try {
            const parsed = await parseInbound(raw);
            if (!parsed) continue;
            if (parsed.contextToken) {
              state.contextTokens[parsed.chatId] = parsed.contextToken;
              if (!state.contextTokenUpdatedAt) state.contextTokenUpdatedAt = {};
              state.contextTokenUpdatedAt[parsed.chatId] = Date.now();
              flushState();
              if (outbox.some((it) => it.toUserId === parsed.chatId)) {
                void flushPending(parsed.chatId).catch(() => undefined);
              }
            }
            if (state.allowedUserId && parsed.userId !== state.allowedUserId) continue;
            if (!parsed.text && parsed.media.length === 0) continue;
            await onMessage?.(parsed);
          } catch (err) {
            log(`[gateway:weixin] 处理消息异常: ${err?.message ?? err}`);
          }
        }
      }
      flushState();
    }
  }

  function start() {
    if (!stopped && loopPromise) return;
    lifecycle?.abort();
    lifecycle = new AbortController();
    stopped = false;
    loopPromise = pollLoop().catch((err) => {
      if (!stopped) setStatus('error', '微信通道异常退出', { error: err?.message ?? String(err) });
    });
  }

  async function stop() {
    stopped = true;
    lifecycle?.abort();
    await loopPromise?.catch(() => undefined);
    loopPromise = null;
    lifecycle = null;
    setStatus(state.botToken ? 'disconnected' : 'unpaired', state.botToken ? '已断开（保留登录态）' : '未连接', { qrUrl: '' });
    releasePollerLease();
    flushState();
  }

  async function startQrLogin() {
    await stop();
    state.botToken = '';
    state.syncBuf = '';
    flushState();
    lifecycle = new AbortController();
    stopped = false;
    try {
      const { qrcodeId } = await fetchQrCode();
      loopPromise = pollLoop(qrcodeId).catch((err) => {
        if (!stopped) setStatus('error', '微信通道异常退出', { error: err?.message ?? String(err) });
      });
    } catch (err) {
      stopped = true;
      lifecycle = null;
      setStatus('error', '获取微信二维码失败', { qrUrl: '', error: err?.message ?? String(err) });
    }
    return getStatus();
  }

  async function logout() {
    await stop();
    state = { botToken: '', allowedUserId: '', baseUrl: DEFAULT_BASE_URL, syncBuf: '', contextTokens: {} };
    try {
      if (fs.existsSync(statePath)) fs.unlinkSync(statePath);
    } catch {
      /* ignore */
    }
    setStatus('unpaired', '已退出微信登录', { qrUrl: '', error: '' });
    return getStatus();
  }

  function enqueueOutbound(toUserId, fn) {
    const prev = outboundChains.get(toUserId) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(fn);
    outboundChains.set(toUserId, next);
    // Node 24 下 .finally() 会返回新的拒绝态 Promise，必须挂 .catch 防止未捕获拒绝导致宿主崩溃
    next
      .finally(() => {
        if (outboundChains.get(toUserId) === next) outboundChains.delete(toUserId);
      })
      .catch(() => undefined);
    return next;
  }

  function isRetryableSendError(err) {
    if (!err) return false;
    if (err.ret === -2) return true;
    if (err.httpStatus === 429 || (err.httpStatus >= 500 && err.httpStatus < 600)) return true;
    const msg = String(err.message || '');
    return /timeout|aborted|fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket|network/i.test(msg);
  }

  async function sendItem(toUserId, item) {
    if (!state.botToken) {
      throw new Error('微信尚未扫码登录，无法发送消息');
    }
    await enqueueOutbound(toUserId, async () => {
      // 同用户连续发消息/多图间强制留 850ms 节流间隔，防触发 iLink 突发限流
      const prevMs = lastSendMsByUser.get(toUserId) || 0;
      const waitMs = MIN_SEND_GAP_MS - (Date.now() - prevMs);
      if (waitMs > 0) await sleep(waitMs);

      const postItem = (contextToken) =>
        request(
          '/ilink/bot/sendmessage',
          {
            msg: {
              from_user_id: '',
              to_user_id: toUserId,
              client_id: `muninn-gw:${Date.now()}:${Math.floor(Math.random() * 1e6)}`,
              message_type: 2,
              message_state: 2,
              context_token: contextToken,
              item_list: [item],
            },
            base_info: { channel_version: '1.0.0' },
          },
          20_000,
          false,
          { bindLifecycle: false },
        );

      const contextToken = state.contextTokens[toUserId] ?? '';
      const backoffs = [0, 1200, 3000, 6000];
      let lastErr = null;
      for (let attempt = 0; attempt < backoffs.length; attempt += 1) {
        if (backoffs[attempt] > 0) await sleep(backoffs[attempt]);
        try {
          await postItem(contextToken);
          lastSendMsByUser.set(toUserId, Date.now());
          lastSendAt = new Date().toISOString();
          lastSendError = '';
          return;
        } catch (err) {
          lastErr = err;
          if (!isRetryableSendError(err)) break;
        }
      }
      // 仅在保留 contextToken 重试全部失败且为 ret=-2 时，尝试一次空 token 兜底（成功才清理旧 token，绝不盲删）
      if (lastErr?.ret === -2 && contextToken) {
        try {
          await sleep(1000);
          await postItem('');
          delete state.contextTokens[toUserId];
          flushState();
          lastSendMsByUser.set(toUserId, Date.now());
          lastSendAt = new Date().toISOString();
          lastSendError = '';
          return;
        } catch (fallbackErr) {
          lastErr = fallbackErr;
        }
      }
      sendFailCount += 1;
      if (lastErr?.ret === -2) {
        const friendly = new Error(
          '微信回复额度已耗尽或 context_token 已过期（ret=-2，prepare failed；并非通道断开，无需重新扫码）。请在手机微信给机器人发任意一条消息刷新会话窗口。',
        );
        friendly.ret = -2;
        friendly.code = 'WEIXIN_CONTEXT_QUOTA';
        lastErr = friendly;
      }
      lastSendError = `${new Date().toISOString()} ${lastErr?.message ?? String(lastErr)}`;
      throw lastErr;
    });
  }

  async function sendText(toUserId, text) {
    if (!state.botToken) {
      throw new Error('微信尚未扫码登录，无法发送消息');
    }
    const chunks = splitLongText(text);
    for (const chunk of chunks) {
      await sendItem(toUserId, { type: ITEM_TEXT, text_item: { text: chunk } });
    }
  }

  /** 上传本地图片/视频/文件到微信 iLink CDN（AES-128-ECB 加密，与官方协议一致）。 */
  async function uploadToCdn(filePath, toUserId, mediaType) {
    const plaintext = await fs.promises.readFile(filePath);
    const rawsize = plaintext.length;
    if (rawsize === 0) throw new Error(`文件为空：${path.basename(filePath)}`);
    if (rawsize > MAX_MEDIA_BYTES) throw new Error(`文件超过 50MB 上限：${path.basename(filePath)}`);
    const rawfilemd5 = crypto.createHash('md5').update(plaintext).digest('hex');
    const filesize = aesEcbPaddedSize(rawsize);
    const filekey = crypto.randomBytes(16).toString('hex');
    const aeskey = crypto.randomBytes(16);

    const resp = await request(
      '/ilink/bot/getuploadurl',
      {
        filekey,
        media_type: mediaType,
        to_user_id: toUserId,
        rawsize,
        rawfilemd5,
        filesize,
        no_need_thumb: true,
        aeskey: aeskey.toString('hex'),
      },
      20_000,
      false,
      { bindLifecycle: false },
    );
    const uploadFullUrl = pickStr(resp, 'upload_full_url');
    const uploadParam = pickStr(resp, 'upload_param');
    if (!uploadFullUrl && !uploadParam) {
      throw new Error('getuploadurl 未返回上传地址');
    }
    const cdnUrl =
      uploadFullUrl ||
      `${CDN_BASE_URL}/upload?encrypted_query_param=${encodeURIComponent(uploadParam)}&filekey=${encodeURIComponent(filekey)}`;
    const ciphertext = encryptAesEcb(plaintext, aeskey);
    const upRes = await fetch(cdnUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: new Uint8Array(ciphertext),
      signal: AbortSignal.timeout(120_000),
    });
    if (upRes.status !== 200) {
      const errMsg = upRes.headers.get('x-error-message') || `HTTP ${upRes.status}`;
      throw new Error(`微信 CDN 上传失败: ${errMsg}`);
    }
    const downloadParam = upRes.headers.get('x-encrypted-param');
    if (!downloadParam) {
      throw new Error('微信 CDN 上传响应缺少 x-encrypted-param');
    }
    return { downloadParam, aeskeyHex: aeskey.toString('hex'), rawsize, filesizeCiphertext: filesize };
  }

  async function sendMediaFile(toUserId, filePath, caption = '') {
    if (!state.botToken) {
      throw new Error('微信尚未扫码登录，无法发送图片/文件');
    }
    const resolved = String(filePath || '').trim();
    if (!resolved || !fs.existsSync(resolved)) {
      throw new Error(`找不到要发送的文件：${resolved}`);
    }
    const kind = classifyMediaByExt(resolved);
    let item;
    if (kind === 'image') {
      const up = await uploadToCdn(resolved, toUserId, UPLOAD_IMAGE);
      item = {
        type: ITEM_IMAGE,
        image_item: {
          media: {
            encrypt_query_param: up.downloadParam,
            aes_key: Buffer.from(up.aeskeyHex).toString('base64'),
            encrypt_type: 1,
          },
          mid_size: up.filesizeCiphertext,
        },
      };
    } else if (kind === 'video') {
      const up = await uploadToCdn(resolved, toUserId, UPLOAD_VIDEO);
      item = {
        type: ITEM_VIDEO,
        video_item: {
          media: {
            encrypt_query_param: up.downloadParam,
            aes_key: Buffer.from(up.aeskeyHex).toString('base64'),
            encrypt_type: 1,
          },
          video_size: up.filesizeCiphertext,
        },
      };
    } else {
      const up = await uploadToCdn(resolved, toUserId, UPLOAD_FILE);
      item = {
        type: ITEM_FILE,
        file_item: {
          media: {
            encrypt_query_param: up.downloadParam,
            aes_key: Buffer.from(up.aeskeyHex).toString('base64'),
            encrypt_type: 1,
          },
          file_name: path.basename(resolved),
          len: String(up.rawsize),
        },
      };
    }
    if (caption && String(caption).trim()) {
      await sendText(toUserId, String(caption).trim());
    }
    await sendItem(toUserId, item);
  }

  async function sendTyping(toUserId, typingStatus = 1) {
    try {
      let cached = typingTickets.get(toUserId);
      if (!cached || Date.now() >= cached.nextFetchAt) {
        const resp = await request('/ilink/bot/getconfig', {
          ilink_user_id: toUserId,
          context_token: state.contextTokens[toUserId] ?? '',
          base_info: { channel_version: '1.0.0' },
        });
        const ticket = pickStr(resp, 'typing_ticket');
        if (!ticket) return;
        cached = { ticket, nextFetchAt: Date.now() + 5 * 60_000 };
        typingTickets.set(toUserId, cached);
      }
      await request(
        '/ilink/bot/sendtyping',
        { ilink_user_id: toUserId, typing_ticket: cached.ticket, status: typingStatus, base_info: { channel_version: '1.0.0' } },
        10_000,
      );
    } catch {
      /* typing 状态失败静默忽略 */
    }
  }

  function getStatus() {
    return {
      status,
      statusMessage,
      connected: status === 'connected',
      hasToken: Boolean(state.botToken),
      allowedUserId: state.allowedUserId || '',
      qrUrl: status === 'qr_waiting' ? qrUrl : '',
      qrSvg: status === 'qr_waiting' && qrUrl ? encodeQrSvgPath(qrUrl) : null,
      lastError,
      lastSendAt,
      lastSendError,
      sendFailCount,
      pendingOutboxCount: outbox.filter((it) => it && Number(it.createdAt || 0) >= Date.now() - OUTBOX_TTL_MS).length,
      contextTokenUpdatedAt:
        state.allowedUserId && state.contextTokenUpdatedAt?.[state.allowedUserId]
          ? new Date(state.contextTokenUpdatedAt[state.allowedUserId]).toISOString()
          : '',
    };
  }

  return {
    start,
    stop,
    startQrLogin,
    logout,
    sendText,
    sendMediaFile,
    sendTyping,
    enqueuePending,
    flushPending,
    getStatus,
  };
}
