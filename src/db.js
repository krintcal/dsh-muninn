/**
 * src/db.js — 基于 Node 26 原生 `node:sqlite` 的零依赖持久记忆引擎（WAL + FTS5 + 事实/实体/向量表）。
 *
 * 与现有五轨 Markdown 保持双向同步：Markdown 依然是人类可读的展示层，
 * `memory.db` 负责毫秒级中英双语 FTS5 检索、结构化事实、会话索引、实体关系与 Float32 向量存储。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { tokenize } from './tokenizer.js';

export function contentHash(track, content) {
  return crypto.createHash('sha256').update(`${track}\0${String(content ?? '').trim()}`).digest('hex').slice(0, 24);
}

const CJK_RUN = /[\u3400-\u9fff\uf900-\ufaff]+/g;

function expandBilingualTokens(text) {
  const base = tokenize(text);
  const out = [];
  for (const tok of base) {
    if (CJK_RUN.test(tok)) {
      CJK_RUN.lastIndex = 0;
      for (const m of tok.matchAll(CJK_RUN)) {
        const run = m[0];
        if (run.length <= 2) {
          out.push(run);
        } else {
          for (let i = 0; i < run.length - 1; i += 1) out.push(run.slice(i, i + 2));
        }
      }
    } else {
      out.push(tok);
    }
  }
  return out;
}

/** 将中英文文本转为 FTS5 友好的空格分隔词元（支持中文 bigram 与英文词干）。 */
export function toFtsTokens(text) {
  const tokens = expandBilingualTokens(text);
  if (tokens.length === 0) return '';
  return tokens.join(' ');
}

/** 构造安全的 FTS5 MATCH 查询，避免特殊符号导致 SQLite 语法错误。 */
export function buildFtsMatch(query) {
  const tokens = expandBilingualTokens(query);
  if (tokens.length === 0) return '';
  const uniq = [...new Set(tokens)].slice(0, 16);
  return uniq.map((t) => `"${t.replace(/"/g, '""')}"`).join(' OR ');
}

export function openMemoryDb(dir, { filename = 'memory.db' } = {}) {
  const isMemory = dir === ':memory:';
  const dbPath = isMemory ? ':memory:' : path.join(dir, filename);
  if (!isMemory) fs.mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS facts (
      id TEXT PRIMARY KEY,
      track TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      content TEXT NOT NULL,
      content_tokenized TEXT NOT NULL DEFAULT '',
      entity TEXT NOT NULL DEFAULT '',
      trust_score REAL NOT NULL DEFAULT 0.8,
      hit_count INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      supersedes_id TEXT,
      source TEXT NOT NULL DEFAULT 'user',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      last_hit_at INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      ttl_kind TEXT NOT NULL DEFAULT 'permanent',
      valid_to INTEGER NOT NULL DEFAULT 0,
      workspace TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_facts_track ON facts(track, archived);
    CREATE INDEX IF NOT EXISTS idx_facts_updated ON facts(updated_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS facts_fts USING fts5(
      fact_id UNINDEXED,
      track UNINDEXED,
      content_tokenized
    );

    CREATE TABLE IF NOT EXISTS session_index_state (
      session_id TEXT PRIMARY KEY,
      file_path TEXT NOT NULL,
      mtime_ms REAL NOT NULL,
      file_size INTEGER NOT NULL,
      lineage_root TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'interactive',
      model TEXT NOT NULL DEFAULT '',
      started_at INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      lineage_root TEXT NOT NULL,
      seq INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      content_tokenized TEXT NOT NULL DEFAULT '',
      ts INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'interactive',
      model TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_sess_msg_sid ON session_messages(session_id, seq);
    CREATE INDEX IF NOT EXISTS idx_sess_msg_ts ON session_messages(ts DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS session_messages_fts USING fts5(
      msg_id UNINDEXED,
      session_id UNINDEXED,
      content_tokenized
    );

    CREATE TABLE IF NOT EXISTS entities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'concept',
      summary TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS relations (
      src_id TEXT NOT NULL,
      dst_id TEXT NOT NULL,
      rel_type TEXT NOT NULL DEFAULT 'related',
      weight REAL NOT NULL DEFAULT 1.0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (src_id, dst_id, rel_type)
    );

    CREATE TABLE IF NOT EXISTS embeddings (
      owner_type TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      model TEXT NOT NULL,
      dims INTEGER NOT NULL,
      vec BLOB NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (owner_type, owner_id, model)
    );

    CREATE TABLE IF NOT EXISTS checkpoints (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'pre_compress',
      turn_count INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
  `);

  // 幂等列迁移：老库升级自动补齐 ttl_kind / valid_to / workspace
  const factCols = new Set(db.prepare('PRAGMA table_info(facts)').all().map((c) => c.name));
  if (!factCols.has('ttl_kind')) db.exec("ALTER TABLE facts ADD COLUMN ttl_kind TEXT NOT NULL DEFAULT 'permanent'");
  if (!factCols.has('valid_to')) db.exec('ALTER TABLE facts ADD COLUMN valid_to INTEGER NOT NULL DEFAULT 0');
  if (!factCols.has('workspace')) db.exec("ALTER TABLE facts ADD COLUMN workspace TEXT NOT NULL DEFAULT ''");

  const stmts = {
    upsertFact: db.prepare(`
      INSERT INTO facts (id, track, category, content, content_tokenized, entity, trust_score, hit_count, pinned, supersedes_id, source, created_at, updated_at, last_hit_at, archived, ttl_kind, valid_to, workspace)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        category = excluded.category,
        content = excluded.content,
        content_tokenized = excluded.content_tokenized,
        entity = CASE WHEN excluded.entity != '' THEN excluded.entity ELSE facts.entity END,
        trust_score = MAX(facts.trust_score, excluded.trust_score),
        hit_count = MAX(facts.hit_count, excluded.hit_count),
        pinned = excluded.pinned,
        supersedes_id = COALESCE(excluded.supersedes_id, facts.supersedes_id),
        source = excluded.source,
        updated_at = excluded.updated_at,
        last_hit_at = MAX(facts.last_hit_at, excluded.last_hit_at),
        archived = excluded.archived,
        ttl_kind = excluded.ttl_kind,
        valid_to = excluded.valid_to,
        workspace = CASE WHEN excluded.workspace != '' THEN excluded.workspace ELSE facts.workspace END
    `),
    updateFactExpiry: db.prepare('UPDATE facts SET ttl_kind = ?, valid_to = ?, updated_at = ? WHERE id = ?'),
    deleteFactFts: db.prepare('DELETE FROM facts_fts WHERE fact_id = ?'),
    insertFactFts: db.prepare('INSERT INTO facts_fts (fact_id, track, content_tokenized) VALUES (?, ?, ?)'),
    deleteFact: db.prepare('DELETE FROM facts WHERE id = ?'),
    hitFact: db.prepare('UPDATE facts SET hit_count = hit_count + 1, last_hit_at = ? WHERE id = ?'),
    getFact: db.prepare('SELECT * FROM facts WHERE id = ?'),
    listFacts: db.prepare('SELECT * FROM facts WHERE archived = 0 ORDER BY pinned DESC, updated_at DESC LIMIT ?'),
    listFactsByTrack: db.prepare('SELECT * FROM facts WHERE track = ? AND archived = 0 ORDER BY pinned DESC, updated_at DESC LIMIT ?'),
    searchFactsFts: db.prepare(`
      SELECT f.*, -bm25(facts_fts) AS bm25_score
      FROM facts_fts
      JOIN facts f ON f.id = facts_fts.fact_id
      WHERE facts_fts MATCH ? AND f.archived = 0
      ORDER BY bm25(facts_fts) ASC
      LIMIT ?
    `),
    searchFactsFtsTrack: db.prepare(`
      SELECT f.*, -bm25(facts_fts) AS bm25_score
      FROM facts_fts
      JOIN facts f ON f.id = facts_fts.fact_id
      WHERE facts_fts MATCH ? AND f.track = ? AND f.archived = 0
      ORDER BY bm25(facts_fts) ASC
      LIMIT ?
    `),
    upsertEmbedding: db.prepare(`
      INSERT INTO embeddings (owner_type, owner_id, model, dims, vec, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(owner_type, owner_id, model) DO UPDATE SET
        dims = excluded.dims,
        vec = excluded.vec,
        updated_at = excluded.updated_at
    `),
    listEmbeddings: db.prepare('SELECT owner_id, dims, vec FROM embeddings WHERE owner_type = ? AND model = ?'),
    upsertEntity: db.prepare(`
      INSERT INTO entities (id, name, kind, summary, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        kind = excluded.kind,
        summary = CASE WHEN excluded.summary != '' THEN excluded.summary ELSE entities.summary END,
        updated_at = excluded.updated_at
    `),
    upsertRelation: db.prepare(`
      INSERT INTO relations (src_id, dst_id, rel_type, weight, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(src_id, dst_id, rel_type) DO UPDATE SET
        weight = MAX(relations.weight, excluded.weight),
        updated_at = excluded.updated_at
    `),
    insertCheckpoint: db.prepare(`
      INSERT OR REPLACE INTO checkpoints (id, session_id, kind, turn_count, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `),
  };

  function upsertFact(record) {
    const now = Date.now();
    const track = String(record.track || 'memory');
    const content = String(record.content || '').trim();
    if (!content) return null;
    const id = record.id || contentHash(track, content);
    const tokenized = toFtsTokens(content);
    stmts.upsertFact.run(
      id,
      track,
      String(record.category || 'general'),
      content,
      tokenized,
      String(record.entity || ''),
      Number.isFinite(record.trust_score) ? record.trust_score : 0.8,
      Number.isFinite(record.hit_count) ? record.hit_count : 0,
      record.pinned ? 1 : 0,
      record.supersedes_id ?? null,
      String(record.source || 'user'),
      Number.isFinite(record.created_at) ? record.created_at : now,
      Number.isFinite(record.updated_at) ? record.updated_at : now,
      Number.isFinite(record.last_hit_at) ? record.last_hit_at : 0,
      record.archived ? 1 : 0,
      record.ttl_kind === 'temporary' && Number(record.valid_to) > 0 ? 'temporary' : 'permanent',
      Number.isFinite(Number(record.valid_to)) && Number(record.valid_to) > 0 ? Math.round(Number(record.valid_to)) : 0,
      String(record.workspace || ''),
    );
    stmts.deleteFactFts.run(id);
    if (tokenized) stmts.insertFactFts.run(id, track, tokenized);
    return id;
  }

  function removeFact(track, content) {
    const id = contentHash(track, content);
    stmts.deleteFactFts.run(id);
    stmts.deleteFact.run(id);
    return id;
  }

  function recordFactHit(id) {
    if (!id) return;
    stmts.hitFact.run(Date.now(), id);
  }

  function updateFactExpiry(track, content, { ttl_kind = 'permanent', valid_to = 0 } = {}) {
    const id = contentHash(track, content);
    const vt = Number.isFinite(Number(valid_to)) && Number(valid_to) > 0 ? Math.round(Number(valid_to)) : 0;
    const kind = ttl_kind === 'temporary' && vt > 0 ? 'temporary' : 'permanent';
    stmts.updateFactExpiry.run(kind, vt, Date.now(), id);
    return id;
  }

  function searchFactsFts(query, { track, limit = 10, halfLifeDays = 30, includeExpired = true, workspace = '' } = {}) {
    const match = buildFtsMatch(query);
    if (!match) return [];
    const scanLimit = Math.max(limit * 3, 24);
    let rows;
    try {
      rows = track
        ? stmts.searchFactsFtsTrack.all(match, track, scanLimit)
        : stmts.searchFactsFts.all(match, scanLimit);
    } catch {
      return [];
    }
    const now = Date.now();
    const halfLifeMs = Math.max(1, halfLifeDays) * 86400_000;
    const ws = String(workspace || '').trim().toLowerCase();
    return rows
      .map((row) => {
        const expired = !row.pinned && Number(row.valid_to) > 0 && Number(row.valid_to) <= now;
        if (expired && !includeExpired) return null;
        const ageMs = Math.max(0, now - (row.updated_at || now));
        const recency = row.pinned ? 1.0 : Math.pow(0.5, ageMs / halfLifeMs);
        const bm25 = Math.max(0.01, Number(row.bm25_score) || 0.1);
        const trust = Math.max(0.2, Number(row.trust_score) || 0.8);
        const pinBoost = row.pinned ? 1.25 : 1.0;
        const expiryPenalty = expired ? 0.35 : 1.0;
        let wsWeight = 1.0;
        if (ws && (row.track === 'key' || row.track === 'project') && row.workspace) {
          wsWeight = String(row.workspace).toLowerCase() === ws ? 1.35 : 0.65;
        }
        const score = bm25 * trust * (0.65 + 0.35 * recency) * pinBoost * expiryPenalty * wsWeight;
        return {
          id: row.id,
          track: row.track,
          target: row.track,
          category: row.category,
          entry: row.content,
          content: row.content,
          entity: row.entity,
          trust_score: row.trust_score,
          hit_count: row.hit_count,
          pinned: Boolean(row.pinned),
          ttl_kind: row.ttl_kind || 'permanent',
          valid_to: Number(row.valid_to) || 0,
          expired,
          workspace: row.workspace || '',
          updated_at: row.updated_at,
          score,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /** 将现有五轨 Markdown + memory-meta.json 镜像同步到 SQLite facts 表。 */
  function syncFromStore(store, meta, { workspace = '' } = {}) {
    if (!store) return { synced: 0 };
    const targets = Array.isArray(store.targets) ? store.targets : ['memory', 'user'];
    let synced = 0;
    for (const target of targets) {
      let entries;
      try {
        if (typeof store.entries === 'function') entries = store.entries(target) || [];
        else if (typeof store.readEntries === 'function') entries = store.readEntries(target) || [];
        else if (typeof store.view === 'function') entries = store.view(target)?.entries || [];
        else if (typeof store.read === 'function') entries = store.read(target) || [];
        else continue;
      } catch {
        continue;
      }
      for (const entry of entries) {
        const m = meta && typeof meta.get === 'function' ? meta.get(target, entry) : null;
        upsertFact({
          track: target,
          content: entry,
          pinned: Boolean(m && m.pinned),
          hit_count: (m && m.hit_count) || 0,
          created_at: (m && m.created_at) || Date.now(),
          updated_at: (m && m.updated_at) || Date.now(),
          last_hit_at: (m && m.last_hit_at) || 0,
          ttl_kind: m?.ttl_kind || 'permanent',
          valid_to: Number(m?.valid_to) || 0,
          workspace: target === 'key' || target === 'project' ? workspace : '',
          source: 'markdown-sync',
        });
        synced += 1;
      }
    }
    return { synced };
  }

  function pruneOrphanEntities() {
    try {
      const delRel = db.prepare(`
        DELETE FROM relations
        WHERE (src_id LIKE 'fact:%' AND substr(src_id, 6) NOT IN (SELECT id FROM facts WHERE archived = 0))
           OR (dst_id LIKE 'fact:%' AND substr(dst_id, 6) NOT IN (SELECT id FROM facts WHERE archived = 0))
      `).run();
      const delEnt = db.prepare(`
        DELETE FROM entities
        WHERE id NOT IN (SELECT src_id FROM relations)
          AND id NOT IN (SELECT dst_id FROM relations)
      `).run();
      return { relationsRemoved: delRel?.changes ?? 0, entitiesRemoved: delEnt?.changes ?? 0 };
    } catch {
      return { relationsRemoved: 0, entitiesRemoved: 0 };
    }
  }

  function upsertEmbedding(ownerType, ownerId, model, vector) {
    const arr = vector instanceof Float32Array ? vector : Float32Array.from(vector);
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    stmts.upsertEmbedding.run(ownerType, ownerId, model, arr.length, buf, Date.now());
  }

  function getEmbeddings(ownerType, model) {
    return stmts.listEmbeddings.all(ownerType, model).map((row) => ({
      ownerId: row.owner_id,
      dims: row.dims,
      vector: new Float32Array(row.vec.buffer, row.vec.byteOffset, row.vec.byteLength / 4),
    }));
  }

  function upsertEntity(name, kind = 'concept', summary = '') {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const id = `ent:${crypto.createHash('sha1').update(`${kind}:${clean.toLowerCase()}`).digest('hex').slice(0, 16)}`;
    stmts.upsertEntity.run(id, clean, kind, summary, Date.now());
    return id;
  }

  function upsertRelation(srcId, dstId, relType = 'related', weight = 1.0) {
    if (!srcId || !dstId || srcId === dstId) return;
    stmts.upsertRelation.run(srcId, dstId, relType, weight, Date.now());
  }

  function recordCheckpoint({ sessionId, kind = 'pre_compress', turnCount = 0, summary = '' }) {
    const id = `cp:${sessionId}:${kind}:${turnCount}:${Date.now()}`;
    stmts.insertCheckpoint.run(id, String(sessionId || 'unknown'), kind, turnCount, summary, Date.now());
    return id;
  }

  function getStats() {
    try {
      const facts = db.prepare('SELECT COUNT(*) AS c FROM facts WHERE archived = 0').get()?.c ?? 0;
      const sessions = db.prepare('SELECT COUNT(*) AS c FROM session_index_state').get()?.c ?? 0;
      const messages = db.prepare('SELECT COUNT(*) AS c FROM session_messages').get()?.c ?? 0;
      const embeddings = db.prepare('SELECT COUNT(*) AS c FROM embeddings').get()?.c ?? 0;
      const checkpoints = db.prepare('SELECT COUNT(*) AS c FROM checkpoints').get()?.c ?? 0;
      return { facts, sessions, messages, embeddings, checkpoints };
    } catch {
      return { facts: 0, sessions: 0, messages: 0, embeddings: 0, checkpoints: 0 };
    }
  }

  return {
    db,
    dbPath,
    upsertFact,
    updateFactExpiry,
    removeFact,
    recordFactHit,
    getFact: (id) => stmts.getFact.get(id),
    listFacts: (limit = 200, track) => (track ? stmts.listFactsByTrack.all(track, limit) : stmts.listFacts.all(limit)),
    searchFactsFts,
    syncFromStore,
    pruneOrphanEntities,
    upsertEmbedding,
    getEmbeddings,
    upsertEntity,
    upsertRelation,
    recordCheckpoint,
    getStats,
    close: () => {
      try {
        db.close();
      } catch {
        /* ignore */
      }
    },
  };
}
