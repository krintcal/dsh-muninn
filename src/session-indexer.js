/**
 * src/session-indexer.js — Hermes 级持久化 SQLite FTS5 会话索引与 4 模式检索。
 *
 * 1. 增量扫描 `~/.dsh/sessions/<hash>/<id>/session.v4.jsonl.zstd`（按 mtime + size 跳过未变更文件）；
 * 2. 4 种检索模式对齐 Hermes `session_search_tool.py`：
 *    - discover(query): FTS5 Top-300 → lineage_root 去重 → cron/subagent 降权 → 首条摘要展开；
 *    - scroll(session_id, around_message_id, window): 围绕锚点消息 ±window 上下文滚动；
 *    - read(session_id, head, tail): 单条 2000 字符硬截断防爆 token；
 *    - browse(limit): 按时间浏览近期会话；
 * 3. 所有返回文本统一经过 `redactSensitiveText()` 敏感凭据脱敏。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import { buildFtsMatch, toFtsTokens } from './db.js';

const READ_MAX_CONTENT = 2000;
const DISCOVER_SCAN_LIMIT = 300;
const DEMOTED_SOURCES = new Set(['cron', 'subagent', 'tool', 'kanban']);

const REDACT_PATTERNS = [
  [/\b(sk-[A-Za-z0-9_-]{16,})\b/g, '[REDACTED_API_KEY]'],
  [/\b(ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,})\b/g, '[REDACTED_GH_TOKEN]'],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, '$1[REDACTED_TOKEN]'],
  [/-----BEGIN [A-Z ]+ PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+ PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]'],
];

export function redactSensitiveText(text) {
  let out = String(text ?? '');
  for (const [re, rep] of REDACT_PATTERNS) out = out.replace(re, rep);
  return out;
}

export function defaultSessionsDir() {
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  return path.join(home, 'sessions');
}

function extractMessageText(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj.trim();
  if (Array.isArray(obj)) {
    return obj
      .map((part) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : ''))
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  if (typeof obj === 'object') {
    if (obj.content !== undefined) return extractMessageText(obj.content);
    if (typeof obj.text === 'string') return obj.text.trim();
    if (obj.message) return extractMessageText(obj.message);
  }
  return '';
}

/**
 * DSH 的 session.v4.jsonl.zstd 是**多个 zstd frame 顺序拼接**的（每次追加写一帧）。
 * zlib.zstdDecompressSync 只解第一帧就停，于是整个会话只能读到开头那行 session 头，
 * 一条消息都索引不进去 —— search_sessions 会长期是空的。
 * 所以按 frame magic 切段逐帧解，再拼回完整 JSONL。
 */
const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

export function decompressSessionBuffer(buf) {
  const offsets = [];
  let at = 0;
  while (true) {
    const found = buf.indexOf(ZSTD_MAGIC, at);
    if (found === -1) break;
    offsets.push(found);
    at = found + 4;
  }
  // 没有 magic（不是 zstd）或只有一帧：直接整块解，失败就抛给上层跳过这个文件。
  if (offsets.length <= 1) return zlib.zstdDecompressSync(buf).toString('utf8');
  const parts = [];
  for (let i = 0; i < offsets.length; i += 1) {
    const end = i + 1 < offsets.length ? offsets[i + 1] : buf.length;
    try {
      parts.push(zlib.zstdDecompressSync(buf.subarray(offsets[i], end)).toString('utf8'));
    } catch {
      /* 尾部可能是写到一半的帧：丢掉这一帧，别把整个会话废掉 */
    }
  }
  return parts.join('');
}

function parseSessionFile(filePath, sessionId) {
  const rawBuf = fs.readFileSync(filePath);
  const text = filePath.endsWith('.zstd') || filePath.endsWith('.zst')
    ? decompressSessionBuffer(rawBuf)
    : rawBuf.toString('utf8');

  const lines = text.split('\n');
  let lineageRoot = sessionId;
  let source = 'interactive';
  let model = '';
  let startedAt = 0;
  const messages = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;

    if (obj.type === 'session') {
      if (obj.lineageRoot || obj.parentSessionId) lineageRoot = String(obj.lineageRoot || obj.parentSessionId);
      if (typeof obj.source === 'string' && obj.source) source = obj.source;
      if (typeof obj.model === 'string' && obj.model) model = obj.model;
      if (typeof obj.createdAt === 'number' && obj.createdAt) startedAt = obj.createdAt;
      continue;
    }

    if (obj.lineageRoot || obj.parentSessionId) {
      lineageRoot = String(obj.lineageRoot || obj.parentSessionId);
    }
    if (typeof obj.source === 'string' && obj.source) source = obj.source;
    if (typeof obj.model === 'string' && obj.model) model = obj.model;

    const ts = Number(obj.time || obj.ts || obj.timestamp || obj.createdAt || 0) || startedAt;
    if (ts && (!startedAt || ts < startedAt)) startedAt = ts;

    // 1. DSH v4 原生事件包络：user/message 与 assistant/message
    if (obj.type === 'user/message') {
      const kind = obj.data?.source?.kind;
      if (kind && kind !== 'user') continue;
      const content = extractMessageText(obj.data?.content);
      if (!content || content.startsWith('<system-reminder>')) continue;
      messages.push({ seq: messages.length, role: 'user', content, ts });
      continue;
    }
    if (obj.type === 'assistant/message') {
      const content = extractMessageText(obj.data?.message?.content ?? obj.data?.content);
      if (!content) continue;
      if (typeof obj.data?.message?.model === 'string' && !model) model = obj.data.message.model;
      messages.push({ seq: messages.length, role: 'assistant', content, ts });
      continue;
    }

    // 2. 通用 JSONL 格式（role + content）
    const role = String(obj.role || obj.message?.role || '').toLowerCase();
    if (role !== 'user' && role !== 'assistant') continue;
    const content = extractMessageText(obj);
    if (!content || content.startsWith('<system-reminder>')) continue;
    messages.push({ seq: messages.length, role, content, ts });
  }

  return { lineageRoot, source, model, startedAt, messages };
}

/** 增量扫描 sessionsDir，仅重索引新增或发生变化的会话文件，并清理落出窗口的旧会话索引防止 memory.db 无限膨胀。 */
export function syncSessionIndex(
  memDb,
  { sessionsDir = defaultSessionsDir(), maxFiles = 500, prune = true, vacuumThreshold = 10 } = {},
) {
  if (!memDb || !memDb.db || !sessionsDir || !fs.existsSync(sessionsDir)) {
    return { scanned: 0, indexed: 0, skipped: 0, pruned: 0 };
  }
  const db = memDb.db;
  const getState = db.prepare('SELECT mtime_ms, file_size FROM session_index_state WHERE session_id = ?');
  const listStates = db.prepare('SELECT session_id FROM session_index_state');
  const delState = db.prepare('DELETE FROM session_index_state WHERE session_id = ?');
  const upsertState = db.prepare(`
    INSERT INTO session_index_state (session_id, file_path, mtime_ms, file_size, lineage_root, source, model, started_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id) DO UPDATE SET
      file_path = excluded.file_path,
      mtime_ms = excluded.mtime_ms,
      file_size = excluded.file_size,
      lineage_root = excluded.lineage_root,
      source = excluded.source,
      model = excluded.model,
      started_at = excluded.started_at,
      updated_at = excluded.updated_at
  `);
  const delFts = db.prepare('DELETE FROM session_messages_fts WHERE session_id = ?');
  const delMsgs = db.prepare('DELETE FROM session_messages WHERE session_id = ?');
  const insMsg = db.prepare(`
    INSERT INTO session_messages (session_id, lineage_root, seq, role, content, content_tokenized, ts, source, model)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insFts = db.prepare('INSERT INTO session_messages_fts (msg_id, session_id, content_tokenized) VALUES (?, ?, ?)');

  const candidates = [];
  let projects;
  try {
    projects = fs.readdirSync(sessionsDir, { withFileTypes: true });
  } catch {
    return { scanned: 0, indexed: 0, skipped: 0 };
  }
  for (const proj of projects) {
    if (!proj.isDirectory()) continue;
    const projDir = path.join(sessionsDir, proj.name);
    let sessDirs;
    try {
      sessDirs = fs.readdirSync(projDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const sDir of sessDirs) {
      if (!sDir.isDirectory()) continue;
      const zstdPath = path.join(projDir, sDir.name, 'session.v4.jsonl.zstd');
      const jsonlPath = path.join(projDir, sDir.name, 'session.jsonl');
      const filePath = fs.existsSync(zstdPath) ? zstdPath : fs.existsSync(jsonlPath) ? jsonlPath : null;
      if (!filePath) continue;
      try {
        const st = fs.statSync(filePath);
        candidates.push({ sessionId: sDir.name, filePath, mtimeMs: st.mtimeMs, size: st.size });
      } catch {
        /* ignore */
      }
    }
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const slice = candidates.slice(0, maxFiles);
  let indexed = 0;
  let skipped = 0;

  for (const cand of slice) {
    const prev = getState.get(cand.sessionId);
    if (prev && prev.mtime_ms === cand.mtimeMs && prev.file_size === cand.size) {
      skipped += 1;
      continue;
    }
    try {
      const parsed = parseSessionFile(cand.filePath, cand.sessionId);
      db.exec('BEGIN');
      delFts.run(cand.sessionId);
      delMsgs.run(cand.sessionId);
      for (const msg of parsed.messages) {
        const tokenized = toFtsTokens(msg.content);
        const info = insMsg.run(
          cand.sessionId,
          parsed.lineageRoot,
          msg.seq,
          msg.role,
          msg.content,
          tokenized,
          msg.ts || Math.floor(cand.mtimeMs),
          parsed.source,
          parsed.model,
        );
        if (tokenized) insFts.run(Number(info.lastInsertRowid), cand.sessionId, tokenized);
      }
      upsertState.run(
        cand.sessionId,
        cand.filePath,
        cand.mtimeMs,
        cand.size,
        parsed.lineageRoot,
        parsed.source,
        parsed.model,
        parsed.startedAt || Math.floor(cand.mtimeMs),
        Date.now(),
      );
      db.exec('COMMIT');
      indexed += 1;
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
    }
  }

  let pruned = 0;
  if (prune) {
    try {
      const keepIds = new Set(slice.map((c) => c.sessionId));
      const existingRows = listStates.all();
      const staleIds = existingRows.map((r) => r.session_id).filter((sid) => sid && !keepIds.has(sid));
      if (staleIds.length > 0) {
        db.exec('BEGIN');
        for (const sid of staleIds) {
          delFts.run(sid);
          delMsgs.run(sid);
          delState.run(sid);
        }
        db.exec('COMMIT');
        pruned = staleIds.length;
        try {
          db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        } catch {
          /* 内存库不支持 wal_checkpoint，静默跳过 */
        }
        if (vacuumThreshold > 0 && pruned >= vacuumThreshold) {
          try {
            db.exec('VACUUM;');
          } catch {
            /* VACUUM 失败不影响主流程 */
          }
        }
      }
    } catch {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
    }
  }

  return { scanned: slice.length, indexed, skipped, pruned };
}

function clipContent(text, max = READ_MAX_CONTENT) {
  const safe = redactSensitiveText(text);
  if (safe.length <= max) return safe;
  return `${safe.slice(0, max)}… [truncated ${safe.length - max} chars]`;
}

/**
 * Hermes 4 模式 SQLite FTS5 会话检索：
 *  - query -> DISCOVERY (lineage 去重 + cron/subagent 降权)
 *  - sessionId + aroundMessageId -> SCROLL (±window 上下文滚动)
 *  - sessionId -> READ (单条 2000 字符截断)
 *  - 无参 -> BROWSE (近期会话列表)
 */
export function querySessionIndex(
  memDb,
  { query, sessionId, aroundMessageId, window = 4, limit = 8, head = 6, tail = 6, excludeSessionIds = [] } = {},
) {
  if (!memDb || !memDb.db) return { mode: 'browse', results: [] };
  const db = memDb.db;

  // Mode 2: SCROLL
  if (sessionId && Number.isFinite(Number(aroundMessageId))) {
    const anchor = db.prepare('SELECT id, seq FROM session_messages WHERE session_id = ? AND id = ?').get(sessionId, Number(aroundMessageId));
    if (!anchor) return { mode: 'scroll', session_id: sessionId, messages: [] };
    const w = Math.max(1, Math.min(20, Number(window) || 4));
    const rows = db
      .prepare('SELECT id, seq, role, content, ts FROM session_messages WHERE session_id = ? AND seq BETWEEN ? AND ? ORDER BY seq ASC')
      .all(sessionId, anchor.seq - w, anchor.seq + w);
    return {
      mode: 'scroll',
      session_id: sessionId,
      anchor_message_id: anchor.id,
      messages: rows.map((r) => ({ id: r.id, seq: r.seq, role: r.role, content: clipContent(r.content, 4000), ts: r.ts })),
    };
  }

  // Mode 3: READ
  if (sessionId) {
    const all = db
      .prepare('SELECT id, seq, role, content, ts FROM session_messages WHERE session_id = ? ORDER BY seq ASC')
      .all(sessionId);
    let selected = all;
    if (all.length > head + tail) {
      selected = [...all.slice(0, head), ...all.slice(-tail)];
    }
    return {
      mode: 'read',
      session_id: sessionId,
      total_messages: all.length,
      messages: selected.map((r) => ({ id: r.id, seq: r.seq, role: r.role, content: clipContent(r.content, READ_MAX_CONTENT), ts: r.ts })),
    };
  }

  // Mode 1: DISCOVERY
  if (typeof query === 'string' && query.trim()) {
    const match = buildFtsMatch(query);
    if (!match) return { mode: 'discover', results: [] };
    let rows;
    try {
      rows = db
        .prepare(`
          SELECT m.id, m.session_id, m.lineage_root, m.seq, m.role, m.content, m.ts, m.source, m.model,
                 -bm25(session_messages_fts) AS bm25_score
          FROM session_messages_fts
          JOIN session_messages m ON m.id = session_messages_fts.msg_id
          WHERE session_messages_fts MATCH ?
          ORDER BY bm25(session_messages_fts) ASC
          LIMIT ?
        `)
        .all(match, DISCOVER_SCAN_LIMIT);
    } catch {
      return { mode: 'discover', results: [] };
    }

    const excluded = new Set(Array.isArray(excludeSessionIds) ? excludeSessionIds.slice(0, 20) : []);
    // 按 lineage_root 去重，同时对 cron/subagent 降权防止召回盲区
    const byLineage = new Map();
    for (const r of rows) {
      if (excluded.has(r.session_id)) continue;
      const demoted = DEMOTED_SOURCES.has(r.source) ? 0.35 : 1.0;
      const score = Math.max(0.01, Number(r.bm25_score) || 0.1) * demoted;
      const existing = byLineage.get(r.lineage_root);
      if (!existing || score > existing.score) {
        byLineage.set(r.lineage_root, { ...r, score });
      }
    }

    const ranked = [...byLineage.values()].sort((a, b) => b.score - a.score).slice(0, limit);
    return {
      mode: 'discover',
      results: ranked.map((r, idx) => ({
        message_id: r.id,
        session_id: r.session_id,
        lineage_root: r.lineage_root,
        role: r.role,
        source: r.source,
        model: r.model,
        ts: r.ts,
        score: Number(r.score.toFixed(4)),
        snippet: clipContent(r.content, idx === 0 ? 1200 : 320),
      })),
    };
  }

  // Mode 4: BROWSE
  const sessions = db
    .prepare(`
      SELECT s.session_id, s.lineage_root, s.source, s.model, s.started_at, s.updated_at,
             COUNT(m.id) AS message_count,
             (SELECT content FROM session_messages m2 WHERE m2.session_id = s.session_id AND m2.role = 'user' ORDER BY m2.seq ASC LIMIT 1) AS preview
      FROM session_index_state s
      LEFT JOIN session_messages m ON m.session_id = s.session_id
      GROUP BY s.session_id
      ORDER BY s.started_at DESC
      LIMIT ?
    `)
    .all(limit);

  return {
    mode: 'browse',
    results: sessions.map((s) => ({
      session_id: s.session_id,
      lineage_root: s.lineage_root,
      source: s.source,
      model: s.model,
      started_at: s.started_at,
      message_count: s.message_count,
      preview: clipContent(s.preview || '', 180),
    })),
  };
}
