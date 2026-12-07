/**
 * dsh-muninn 心跳账本与持久化存储（零依赖 Node ESM）。
 *
 * 原生兼容 hermes-heartbeat 目录契约：
 *   - <heartDir>/expect/<id>.json         期待点
 *   - <heartDir>/receipts/<requestId>.json 投递回执
 *   - <heartDir>/history-YYYYMM.jsonl     宿主接受的敲醒历史
 *   - <statePath>                         防重账本、配额、退避、等待锁与脱敏诊断
 *
 * 核心安全铁律：
 *   1. state.json 损坏时备份为 state.json.corrupt-<stamp> 并置 STATE_CORRUPT 停机，
 *      绝不用空状态静默覆盖原账本；
 *   2. expect ID 严格限制为 /^[A-Za-z0-9_-]{1,80}$/，阻断任何路径穿越；
 *   3. 诊断日志与 API 脱敏输出绝不暴露 session_key、提示词原文或异常文件路径。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const EXPECT_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
export const REQUEST_ID_RE = /^[A-Za-z0-9_-]{1,96}$/;
export const MAX_BACKOFF_MINUTES = 360;
export const MAX_POKE_CHARS = 800;
const MAX_DIAGNOSTICS = 50;

export const DEFAULT_HEARTBEAT_CONFIG = Object.freeze({
  enabled: false,
  window: '09:00-23:00',
  proactive_per_day: 3,
  expect_default_ttl_minutes: 1440,
  receipt_deadline_minutes: 10,
  cooldown_minutes: 15,
  allowed_sessions: [],
});

export function localDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function yearMonthKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function backupStamp(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export function isValidExpectId(id) {
  return typeof id === 'string' && EXPECT_ID_RE.test(id);
}

export function sanitizePokeText(raw) {
  if (typeof raw !== 'string') return '';
  // 剥离 C0/C1 控制字符（保留常见换行与空格）并截断至 800 字
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '')
    .trim();
  return cleaned.length > MAX_POKE_CHARS ? cleaned.slice(0, MAX_POKE_CHARS) : cleaned;
}

export function normalizeConfig(input = {}, base = DEFAULT_HEARTBEAT_CONFIG) {
  const src = { ...DEFAULT_HEARTBEAT_CONFIG, ...base, ...(input && typeof input === 'object' ? input : {}) };
  const windowStr = typeof src.window === 'string' && /^\d{2}:\d{2}-\d{2}:\d{2}$/.test(src.window.trim())
    ? src.window.trim()
    : DEFAULT_HEARTBEAT_CONFIG.window;
  const clamp = (val, min, max, fallback) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  const allowedSessions = Array.isArray(src.allowed_sessions)
    ? [...new Set(src.allowed_sessions.map((s) => String(s || '').trim()).filter(Boolean))].slice(0, 50)
    : [];
  return {
    enabled: Boolean(src.enabled),
    window: windowStr,
    proactive_per_day: clamp(src.proactive_per_day, 1, 50, DEFAULT_HEARTBEAT_CONFIG.proactive_per_day),
    expect_default_ttl_minutes: clamp(src.expect_default_ttl_minutes, 5, 10080, DEFAULT_HEARTBEAT_CONFIG.expect_default_ttl_minutes),
    receipt_deadline_minutes: clamp(src.receipt_deadline_minutes, 1, 120, DEFAULT_HEARTBEAT_CONFIG.receipt_deadline_minutes),
    cooldown_minutes: clamp(src.cooldown_minutes, 0, 180, DEFAULT_HEARTBEAT_CONFIG.cooldown_minutes),
    allowed_sessions: allowedSessions,
  };
}

export function createEmptyState(now = new Date()) {
  return {
    version: 1,
    config: { ...DEFAULT_HEARTBEAT_CONFIG },
    brake: false,
    brake_at: null,
    focus_until: null,
    last_user_active_at: null,
    today: localDateKey(now),
    today_count: 0,
    waiting_reply: false,
    waiting_since: null,
    backoff_until: null,
    backoff_minutes: 0,
    dispatched: {},
    pending_poke: null,
    last_inject: null,
    diagnostics: [],
  };
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

export function appendDiagnostic(state, code, requestId = '', now = new Date()) {
  if (!state || typeof state !== 'object') return;
  if (!Array.isArray(state.diagnostics)) state.diagnostics = [];
  const safeCode = String(code || 'unknown').replace(/[^A-Za-z0-9_.:-]/g, '_').slice(0, 64);
  const safeReq = typeof requestId === 'string' && REQUEST_ID_RE.test(requestId) ? requestId : '';
  state.diagnostics.push({
    at: (now instanceof Date ? now : new Date(now)).toISOString(),
    code: safeCode,
    ...(safeReq ? { request_id: safeReq } : {}),
  });
  if (state.diagnostics.length > MAX_DIAGNOSTICS) {
    state.diagnostics = state.diagnostics.slice(-MAX_DIAGNOSTICS);
  }
}

export function createHeartbeatStore({ dir, heartDir, statePath } = {}) {
  if (!dir && (!heartDir || !statePath)) {
    throw new Error('createHeartbeatStore requires dir or (heartDir + statePath)');
  }
  const resolvedHeartDir = heartDir || path.join(dir, 'heart');
  const expectDir = path.join(resolvedHeartDir, 'expect');
  const receiptsDir = path.join(resolvedHeartDir, 'receipts');
  const resolvedStatePath = statePath || path.join(dir, 'pending', 'heartbeat', 'state.json');

  let corruptFlag = false;
  let corruptBackupPath = '';

  function ensureDirs() {
    fs.mkdirSync(expectDir, { recursive: true });
    fs.mkdirSync(receiptsDir, { recursive: true });
    fs.mkdirSync(path.dirname(resolvedStatePath), { recursive: true });
  }

  function loadState(now = new Date()) {
    if (corruptFlag) {
      return {
        state: createEmptyState(now),
        corrupt: true,
        corrupt_backup: corruptBackupPath,
      };
    }
    if (!fs.existsSync(resolvedStatePath)) {
      return { state: createEmptyState(now), corrupt: false, corrupt_backup: '' };
    }
    let raw;
    try {
      raw = fs.readFileSync(resolvedStatePath, 'utf8');
    } catch {
      return { state: createEmptyState(now), corrupt: false, corrupt_backup: '' };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('state root is not an object');
      }
      const base = createEmptyState(now);
      const state = {
        ...base,
        ...parsed,
        config: normalizeConfig(parsed.config, base.config),
        dispatched: parsed.dispatched && typeof parsed.dispatched === 'object' && !Array.isArray(parsed.dispatched)
          ? parsed.dispatched
          : {},
        diagnostics: Array.isArray(parsed.diagnostics) ? parsed.diagnostics.slice(-MAX_DIAGNOSTICS) : [],
      };
      // 跨自然日自动归零今日计数
      const todayKey = localDateKey(now);
      if (state.today !== todayKey) {
        state.today = todayKey;
        state.today_count = 0;
      }
      return { state, corrupt: false, corrupt_backup: '' };
    } catch {
      // 损坏停机铁律：备份损坏文件并立 STATE_CORRUPT 标志，绝不覆盖原文件
      const stamp = backupStamp(now);
      let backup = `${resolvedStatePath}.corrupt-${stamp}`;
      if (fs.existsSync(backup)) {
        backup = `${resolvedStatePath}.corrupt-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
      }
      try {
        fs.copyFileSync(resolvedStatePath, backup);
      } catch {
        backup = '';
      }
      corruptFlag = true;
      corruptBackupPath = backup;
      return {
        state: createEmptyState(now),
        corrupt: true,
        corrupt_backup: corruptBackupPath,
      };
    }
  }

  function saveState(state) {
    if (corruptFlag) {
      throw new Error('STATE_CORRUPT: refusing to overwrite corrupt heartbeat state.json');
    }
    ensureDirs();
    atomicWriteJson(resolvedStatePath, state);
  }

  function isCorrupt() {
    return corruptFlag;
  }

  function expectPath(id) {
    if (!isValidExpectId(id)) {
      throw new Error(`Invalid expectation id: ${String(id)}`);
    }
    return path.join(expectDir, `${id}.json`);
  }

  function getExpectation(id) {
    if (!isValidExpectId(id)) return null;
    const fp = path.join(expectDir, `${id}.json`);
    if (!fs.existsSync(fp)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveExpectation(exp) {
    if (!exp || typeof exp !== 'object') throw new Error('Expectation must be an object');
    const fp = expectPath(exp.id);
    ensureDirs();
    const record = {
      id: exp.id,
      session_key: String(exp.session_key || ''),
      revision: Number.isInteger(exp.revision) && exp.revision > 0 ? exp.revision : 1,
      created_at: exp.created_at || new Date().toISOString(),
      due_at: exp.due_at,
      expires_at: exp.expires_at,
      status: exp.status || 'pending',
      why: typeof exp.why === 'string' ? exp.why.slice(0, 600) : '',
      updated_at: new Date().toISOString(),
    };
    atomicWriteJson(fp, record);
    return record;
  }

  function listExpectations() {
    if (!fs.existsSync(expectDir)) return [];
    let entries;
    try {
      entries = fs.readdirSync(expectDir);
    } catch {
      return [];
    }
    const result = [];
    for (const name of entries) {
      if (!name.endsWith('.json')) continue;
      const id = name.slice(0, -5);
      if (!isValidExpectId(id)) continue;
      const item = getExpectation(id);
      if (item && item.id === id) result.push(item);
    }
    result.sort((a, b) => {
      const ta = Date.parse(a.due_at || '') || 0;
      const tb = Date.parse(b.due_at || '') || 0;
      return ta - tb;
    });
    return result;
  }

  function writeReceipt(requestId, payload) {
    if (!REQUEST_ID_RE.test(String(requestId || ''))) {
      throw new Error('Invalid request_id for receipt');
    }
    ensureDirs();
    const safe = {
      request_id: String(requestId),
      expect_id: isValidExpectId(payload?.expect_id) ? payload.expect_id : '',
      revision: Number.isInteger(payload?.revision) ? payload.revision : 1,
      status: String(payload?.status || 'unknown'),
      delivery_status: String(payload?.delivery_status || 'unknown'),
      reason: String(payload?.reason || '').slice(0, 64),
      at: payload?.at || new Date().toISOString(),
    };
    atomicWriteJson(path.join(receiptsDir, `${requestId}.json`), safe);
    return safe;
  }

  function readReceipt(requestId) {
    if (!REQUEST_ID_RE.test(String(requestId || ''))) return null;
    const fp = path.join(receiptsDir, `${requestId}.json`);
    if (!fs.existsSync(fp)) return null;
    try {
      return JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch {
      return null;
    }
  }

  function appendHistory({ at = new Date(), kind = 'wake', reason = 'due', balance_cny = null } = {}) {
    ensureDirs();
    const d = at instanceof Date ? at : new Date(at);
    const file = path.join(resolvedHeartDir, `history-${yearMonthKey(d)}.jsonl`);
    const entry = {
      at: d.toISOString(),
      kind: String(kind || 'wake').slice(0, 32),
      reason: String(reason || 'due').slice(0, 64),
      ...(balance_cny !== null && balance_cny !== undefined ? { balance_cny } : {}),
    };
    fs.appendFileSync(file, JSON.stringify(entry) + '\n', 'utf8');
    return entry;
  }

  function getHistoryDays(days = 14, now = new Date()) {
    const count = Math.max(1, Math.min(60, Math.round(Number(days) || 14)));
    const end = now instanceof Date ? new Date(now.getTime()) : new Date(now);
    const buckets = new Map();
    const months = new Set();
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i);
      const key = localDateKey(d);
      buckets.set(key, { date: key, count: 0, wake: 0, poke: 0 });
      months.add(yearMonthKey(d));
    }
    let total = 0;
    for (const ym of months) {
      const fp = path.join(resolvedHeartDir, `history-${ym}.jsonl`);
      if (!fs.existsSync(fp)) continue;
      let lines;
      try {
        lines = fs.readFileSync(fp, 'utf8').split(/\r?\n/);
      } catch {
        continue;
      }
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const item = JSON.parse(line);
          if (!item?.at) continue;
          const dayKey = localDateKey(new Date(item.at));
          const bucket = buckets.get(dayKey);
          if (!bucket) continue;
          bucket.count += 1;
          if (item.kind === 'poke') bucket.poke += 1;
          else bucket.wake += 1;
          total += 1;
        } catch {
          /* skip malformed jsonl line */
        }
      }
    }
    return { days: [...buckets.values()], total };
  }

  function redactExpectationForApi(exp) {
    if (!exp || typeof exp !== 'object') return null;
    return {
      id: exp.id,
      revision: exp.revision || 1,
      status: exp.status || 'pending',
      why: exp.why || '',
      created_at: exp.created_at || null,
      due_at: exp.due_at || null,
      expires_at: exp.expires_at || null,
      updated_at: exp.updated_at || null,
      has_session: Boolean(exp.session_key),
    };
  }

  function redactLastInject(lastInject) {
    if (!lastInject || typeof lastInject !== 'object') return null;
    return {
      at: lastInject.at || null,
      status: String(lastInject.status || ''),
      delivery_status: String(lastInject.delivery_status || ''),
      reason: String(lastInject.reason || ''),
      ...(lastInject.request_id ? { request_id: String(lastInject.request_id) } : {}),
    };
  }

  return {
    heartDir: resolvedHeartDir,
    expectDir,
    receiptsDir,
    statePath: resolvedStatePath,
    loadState,
    saveState,
    isCorrupt,
    getExpectation,
    saveExpectation,
    listExpectations,
    writeReceipt,
    readReceipt,
    appendHistory,
    getHistoryDays,
    redactExpectationForApi,
    redactLastInject,
  };
}
