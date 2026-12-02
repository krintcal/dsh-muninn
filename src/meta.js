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

export function entryKey(target, entry) {
  return createHash('sha256')
    .update(`${String(target ?? '')}\0${String(entry ?? '')}`)
    .digest('hex')
    .slice(0, 16);
}

export function createMetaStore(dir) {
  if (!dir) throw new Error('createMetaStore requires a dir');
  const filePath = path.join(dir, META_FILE);

  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
        return parsed;
      }
    } catch {
      /* 缺失或损坏按空索引处理 */
    }
    return { version: 1, entries: {} };
  }

  function save(data) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${filePath}.tmp`;
      fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      fs.renameSync(tmp, filePath);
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
      return load().entries;
    },

    recordAdd(target, entry, { source = 'tool', now = new Date() } = {}) {
      const data = load();
      const key = entryKey(target, entry);
      const iso = now.toISOString();
      const prev = data.entries[key];
      data.entries[key] = {
        target,
        created_at: prev?.created_at ?? iso,
        updated_at: iso,
        last_hit_at: prev?.last_hit_at ?? null,
        hit_count: prev?.hit_count ?? 0,
        pinned: prev?.pinned === true,
        source,
        supersedes: prev?.supersedes ?? null,
      };
      save(data);
      return data.entries[key];
    },

    recordPatch(target, beforeEntry, afterEntry, { source = 'tool', now = new Date() } = {}) {
      const data = load();
      const oldKey = entryKey(target, beforeEntry);
      const newKey = entryKey(target, afterEntry);
      const prev = data.entries[oldKey];
      const iso = now.toISOString();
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
      };
      save(data);
      return data.entries[newKey];
    },

    recordRemove(target, entry) {
      const data = load();
      const key = entryKey(target, entry);
      if (data.entries[key]) {
        delete data.entries[key];
        save(data);
      }
    },

    recordHits(hits, { now = new Date() } = {}) {
      if (!Array.isArray(hits) || hits.length === 0) return;
      const data = load();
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
      const data = load();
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
