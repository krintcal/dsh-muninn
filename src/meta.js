/**
 * 0.20.0 旁路元数据存储（`<dir>/memory-meta.json`）。
 *
 * 保持 `MEMORY.md` / `USER.md` / `KEY.md` 100% 纯文本干净、不污染快照字节，
 * 在旁路以 `sha256(target + '\0' + entry).slice(0, 16)` 记录每条记忆的生命周期信息：
 *   - created_at / updated_at / last_hit_at / hit_count
 *   - pinned（固定核心记忆，免疫 Memory Curator 归档）
 *   - source（写入来源）
 *   - supersedes（patch 改写时记录被替代的旧条目 hash，借鉴 Zep/Graphiti）
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const META_FILE = 'memory-meta.json';
const DAY_MS = 24 * 60 * 60 * 1000;
const INLINE_UNTIL_RE = /\[until:(\d{4}-\d{2}-\d{2})\]/i;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseValidToMs(input) {
  if (input === 0 || input === null || input === '') return 0;
  if (typeof input === 'number' && Number.isFinite(input) && input > 0) return Math.round(input);
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || trimmed === '0' || trimmed.toLowerCase() === 'permanent') return 0;
    const m = ISO_DATE_RE.exec(trimmed);
    if (m) {
      const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const ms = Date.UTC(y, mo - 1, d, 23, 59, 59, 999);
      return Number.isFinite(ms) ? ms : 0;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

export function parseInlineUntil(text) {
  const m = INLINE_UNTIL_RE.exec(String(text ?? ''));
  if (!m) return 0;
  return parseValidToMs(m[1]) || 0;
}

export function resolveTtlSpec({ ttl_days, valid_to, text, now = Date.now() } = {}) {
  if (valid_to !== undefined) {
    const ms = parseValidToMs(valid_to);
    if (ms === 0) return { ttl_kind: 'permanent', valid_to: 0 };
    if (ms && ms > 0) return { ttl_kind: 'temporary', valid_to: ms };
  }
  if (ttl_days !== undefined && ttl_days !== null && ttl_days !== '') {
    const days = Number(ttl_days);
    if (Number.isFinite(days)) {
      if (days <= 0) return { ttl_kind: 'permanent', valid_to: 0 };
      return { ttl_kind: 'temporary', valid_to: now + Math.round(days) * DAY_MS };
    }
  }
  if (text) {
    const inlineMs = parseInlineUntil(text);
    if (inlineMs > 0) return { ttl_kind: 'temporary', valid_to: inlineMs };
  }
  return null;
}

export function entryKey(target, entry) {
  return createHash('sha256')
    .update(`${String(target ?? '')}\0${String(entry ?? '')}`)
    .digest('hex')
    .slice(0, 16);
}

/**
 * 计算记忆条目的温度衰减分值与四档等级（hot / warm / cool / faded）。
 * 复用意有的 hit_count / last_hit_at / updated_at / created_at / pinned，零额外持久化字段。
 */
export function computeTemperature(rec, { halfLifeDays = 30, now = Date.now() } = {}) {
  const hits = Math.max(0, Number(rec?.hit_count) || 0);
  if (rec?.pinned === true) {
    return { score: 1, level: 'hot', label: '热', hits, pinned: true };
  }
  const hl = Math.max(1, Number(halfLifeDays) || 30);
  const lastActivity = rec
    ? Math.max(
        Date.parse(rec.last_hit_at || '') || 0,
        Date.parse(rec.updated_at || '') || 0,
        Date.parse(rec.created_at || '') || 0,
      )
    : 0;
  const ageDays = lastActivity > 0 ? Math.max(0, (now - lastActivity) / DAY_MS) : hl * 0.5;
  const recency = Math.pow(0.5, ageDays / hl);
  const hitBoost = Math.min(0.35, Math.log1p(hits) * 0.14);
  const score = Math.min(1, Math.round((recency * 0.85 + hitBoost) * 100) / 100);
  let level = 'faded';
  let label = '淡';
  if (score >= 0.72) {
    level = 'hot';
    label = '热';
  } else if (score >= 0.45) {
    level = 'warm';
    label = '暖';
  } else if (score >= 0.22) {
    level = 'cool';
    label = '冷';
  }
  return { score, level, label, hits, pinned: false };
}

export function createMetaStore(dir) {
  if (!dir) throw new Error('createMetaStore requires a dir');
  const filePath = path.join(dir, META_FILE);
  let cached = null;
  let cachedMtimeMs = -1;
  let cachedSize = -1;
  let cachedExists = false;

  function load() {
    let st;
    try {
      st = fs.statSync(filePath);
    } catch {
      if (cached && !cachedExists) return cached;
      cached = { version: 1, entries: {} };
      cachedExists = false;
      cachedMtimeMs = -1;
      cachedSize = -1;
      return cached;
    }
    if (cached && cachedExists && st.mtimeMs === cachedMtimeMs && st.size === cachedSize) {
      return cached;
    }
    let next = { version: 1, entries: {} };
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
        next = parsed;
      }
    } catch {
      /* 缺失或损坏按空索引处理 */
    }
    cached = next;
    cachedExists = true;
    cachedMtimeMs = st.mtimeMs;
    cachedSize = st.size;
    return cached;
  }

  function loadMutable() {
    return structuredClone(load());
  }

  function save(data) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${filePath}.tmp`;
      fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      fs.renameSync(tmp, filePath);
      cached = structuredClone(data);
      cachedExists = true;
      try {
        const st = fs.statSync(filePath);
        cachedMtimeMs = st.mtimeMs;
        cachedSize = st.size;
      } catch {
        cachedMtimeMs = -1;
        cachedSize = -1;
      }
    } catch {
      /* 元数据写失败绝不阻塞真实记忆写入 */
    }
  }

  return {
    filePath,

    get(target, entry) {
      const data = load();
      return data.entries[entryKey(target, entry)] ?? null;
    },

    all() {
      return { ...load().entries };
    },

    recordAdd(target, entry, { source = 'tool', now = new Date(), ttl_days, valid_to } = {}) {
      const data = loadMutable();
      const key = entryKey(target, entry);
      const iso = now.toISOString();
      const prev = data.entries[key];
      const ttl = resolveTtlSpec({ ttl_days, valid_to, text: entry, now: now.getTime() });
      data.entries[key] = {
        target,
        created_at: prev?.created_at ?? iso,
        updated_at: iso,
        last_hit_at: prev?.last_hit_at ?? null,
        hit_count: prev?.hit_count ?? 0,
        pinned: prev?.pinned === true,
        source,
        supersedes: prev?.supersedes ?? null,
        ttl_kind: ttl ? ttl.ttl_kind : prev?.ttl_kind ?? 'permanent',
        valid_to: ttl ? ttl.valid_to : prev?.valid_to ?? 0,
      };
      save(data);
      return data.entries[key];
    },

    recordPatch(target, beforeEntry, afterEntry, { source = 'tool', now = new Date(), ttl_days, valid_to } = {}) {
      const data = loadMutable();
      const oldKey = entryKey(target, beforeEntry);
      const newKey = entryKey(target, afterEntry);
      const prev = data.entries[oldKey];
      const iso = now.toISOString();
      const ttl = resolveTtlSpec({ ttl_days, valid_to, text: afterEntry, now: now.getTime() });
      if (oldKey !== newKey) delete data.entries[oldKey];
      data.entries[newKey] = {
        target,
        created_at: prev?.created_at ?? iso,
        updated_at: iso,
        last_hit_at: prev?.last_hit_at ?? null,
        hit_count: prev?.hit_count ?? 0,
        pinned: prev?.pinned === true,
        source,
        supersedes: oldKey !== newKey ? oldKey : prev?.supersedes ?? null,
        ttl_kind: ttl ? ttl.ttl_kind : prev?.ttl_kind ?? 'permanent',
        valid_to: ttl ? ttl.valid_to : prev?.valid_to ?? 0,
      };
      save(data);
      return data.entries[newKey];
    },

    recordRemove(target, entry) {
      const data = loadMutable();
      const key = entryKey(target, entry);
      if (data.entries[key]) {
        delete data.entries[key];
        save(data);
      }
    },

    recordHits(hits, { now = new Date() } = {}) {
      if (!Array.isArray(hits) || hits.length === 0) return;
      const data = loadMutable();
      const iso = now.toISOString();
      let changed = false;
      for (const hit of hits) {
        if (!hit?.target || !hit?.entry) continue;
        const key = entryKey(hit.target, hit.entry);
        const prev = data.entries[key] ?? {
          target: hit.target,
          created_at: iso,
          updated_at: iso,
          last_hit_at: null,
          hit_count: 0,
          pinned: false,
          source: 'unknown',
          supersedes: null,
        };
        prev.hit_count = (Number(prev.hit_count) || 0) + 1;
        prev.last_hit_at = iso;
        data.entries[key] = prev;
        changed = true;
      }
      if (changed) save(data);
    },

    setPinned(target, entry, pinned) {
      const data = loadMutable();
      const key = entryKey(target, entry);
      const now = new Date().toISOString();
      const prev = data.entries[key] ?? {
        target,
        created_at: now,
        updated_at: now,
        last_hit_at: null,
        hit_count: 0,
        pinned: false,
        source: 'panel',
        supersedes: null,
      };
      prev.pinned = Boolean(pinned);
      data.entries[key] = prev;
      save(data);
      return prev;
    },

    isPinned(target, entry) {
      const rec = this.get(target, entry);
      return rec?.pinned === true;
    },

    setExpiry(target, entry, { ttl_days, valid_to, now = new Date() } = {}) {
      const data = loadMutable();
      const key = entryKey(target, entry);
      const iso = now.toISOString();
      const prev = data.entries[key] ?? {
        target,
        created_at: iso,
        updated_at: iso,
        last_hit_at: null,
        hit_count: 0,
        pinned: false,
        source: 'panel',
        supersedes: null,
        ttl_kind: 'permanent',
        valid_to: 0,
      };
      const ttl = resolveTtlSpec({ ttl_days, valid_to, now: now.getTime() }) ?? { ttl_kind: 'permanent', valid_to: 0 };
      prev.ttl_kind = ttl.ttl_kind;
      prev.valid_to = ttl.valid_to;
      prev.updated_at = iso;
      data.entries[key] = prev;
      save(data);
      return prev;
    },

    isExpired(target, entry, nowMs = Date.now()) {
      const rec = this.get(target, entry);
      if (rec?.pinned) return false;
      const vt = Number(rec?.valid_to) || parseInlineUntil(entry);
      return vt > 0 && vt <= nowMs;
    },

    /** 列出在 store 中存在、未 pinned、且已过期的临时条目（支持旁路 valid_to 与内联 [until:YYYY-MM-DD]）。 */
    findExpiredEntries(store, { targets = ['memory', 'user', 'key', 'project', 'daily'], now = new Date() } = {}) {
      if (!store) return [];
      const data = load();
      const nowMs = now.getTime();
      const expired = [];
      for (const target of targets) {
        if (!store.targets?.includes(target)) continue;
        let entries = [];
        try {
          entries = store.entries(target);
        } catch {
          continue;
        }
        for (const entry of entries) {
          const rec = data.entries[entryKey(target, entry)];
          if (rec?.pinned) continue;
          const vt = Number(rec?.valid_to) || parseInlineUntil(entry);
          if (vt > 0 && vt <= nowMs) {
            expired.push({
              target,
              entry,
              ttl_kind: rec?.ttl_kind || 'temporary',
              valid_to: vt,
              expired_at: new Date(vt).toISOString(),
            });
          }
        }
      }
      return expired;
    },

    /** 列出在 store 中存在、未 pinned、且超过 archiveAfterDays 未更新/未命中的热区条目。 */
    findStaleEntries(store, { targets = ['memory', 'user', 'key'], archiveAfterDays = 60, now = new Date() } = {}) {
      if (!store || archiveAfterDays <= 0) return [];
      const data = load();
      const cutoff = now.getTime() - archiveAfterDays * DAY_MS;
      const stale = [];

      for (const target of targets) {
        if (!store.targets?.includes(target)) continue;
        let entries = [];
        try {
          entries = store.entries(target);
        } catch {
          continue;
        }
        for (const entry of entries) {
          const rec = data.entries[entryKey(target, entry)];
          if (!rec || rec.pinned) continue;
          const lastActivity = Math.max(
            Date.parse(rec.updated_at || '') || 0,
            Date.parse(rec.last_hit_at || '') || 0,
            Date.parse(rec.created_at || '') || 0,
          );
          if (lastActivity > 0 && lastActivity < cutoff) {
            stale.push({
              target,
              entry,
              last_activity_at: new Date(lastActivity).toISOString(),
              hit_count: rec.hit_count ?? 0,
            });
          }
        }
      }
      return stale;
    },
  };
}
