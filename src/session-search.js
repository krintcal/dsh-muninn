/**
 * 0.19.0 跨会话历史检索（对齐 Hermes `session_search`）。
 *
 * 直接读取 DSH 持久化的 v4 会话文件（`<dshHome>/sessions/<workspace>/<sessionId>/session.v4.jsonl.zstd`
 * 或未压缩的 `.jsonl`），使用 Node.js 内置 `zlib.zstdDecompressSync` 解压（零外部依赖），
 * 提取真实用户消息与助手正文回复（跳过 system-reminder 与 reasoning），按 `src/tokenizer.js`
 * + BM25 检索并返回紧凑 snippet（<= 260 字符）。
 *
 * 带按文件 mtime 的内存缓存与单文件大小上限，确保只读、安全、低延迟。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import { extractTerms } from './tokenizer.js';

const DEFAULT_MAX_SESSIONS = 40;
const DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MiB
const SNIPPET_MAX_CHARS = 260;
const BM25_K1 = 1.2;
const BM25_B = 0.75;
const DECAY_HALF_LIFE_DAYS = 30;

const parseCache = new Map(); // filePath -> { mtimeMs, session }

/** 解析 DSH sessions 根目录。 */
export function resolveSessionsDir(explicitDir) {
  if (typeof explicitDir === 'string' && explicitDir) return explicitDir;
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  return path.join(home, 'sessions');
}

function decompressSessionFile(filePath) {
  const buf = fs.readFileSync(filePath);
  if (filePath.endsWith('.zstd') || filePath.endsWith('.zst')) {
    if (typeof zlib.zstdDecompressSync !== 'function') return null;
    return zlib.zstdDecompressSync(buf).toString('utf8');
  }
  return buf.toString('utf8');
}

function extractTextParts(content) {
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const part of content) {
    if (part && part.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
      parts.push(part.text.trim());
    }
  }
  return parts.join('\n').trim();
}

/** 解析单个 DSH v4 JSONL 会话文本，抽出元数据与可检索消息列表。 */
export function parseSessionJsonl(rawText, fallbackId = 'unknown') {
  const lines = String(rawText ?? '').split('\n');
  let sessionId = fallbackId;
  let cwd = null;
  let title = '';
  let createdAt = 0;
  const messages = [];

  for (const line of lines) {
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;

    if (obj.type === 'session') {
      if (typeof obj.id === 'string' && obj.id) sessionId = obj.id;
      if (typeof obj.cwd === 'string' && obj.cwd) cwd = obj.cwd;
      if (typeof obj.createdAt === 'number') createdAt = obj.createdAt;
      continue;
    }

    if (obj.type === 'session/title') {
      const nextTitle = obj.data?.title;
      if (typeof nextTitle === 'string' && nextTitle.trim()) title = nextTitle.trim();
      continue;
    }

    if (obj.type === 'user/message') {
      // 只收录真实用户输入，跳过 <system-reminder> 与插件 notice
      const kind = obj.data?.source?.kind;
      if (kind && kind !== 'user') continue;
      const text = extractTextParts(obj.data?.content);
      if (!text || text.startsWith('<system-reminder>')) continue;
      messages.push({
        role: 'user',
        text,
        time: typeof obj.time === 'number' ? obj.time : createdAt,
      });
      continue;
    }

    if (obj.type === 'assistant/message') {
      const text = extractTextParts(obj.data?.message?.content ?? obj.data?.content);
      if (!text) continue;
      messages.push({
        role: 'assistant',
        text,
        time: typeof obj.time === 'number' ? obj.time : createdAt,
      });
    }
  }

  return { id: sessionId, cwd, title, createdAt, messages };
}

function loadSessionFile(filePath, mtimeMs, fallbackId) {
  const cached = parseCache.get(filePath);
  if (cached && cached.mtimeMs === mtimeMs) return cached.session;
  try {
    const text = decompressSessionFile(filePath);
    if (text === null) return null;
    const session = parseSessionJsonl(text, fallbackId);
    parseCache.set(filePath, { mtimeMs, session });
    // 控制缓存上限，防止常驻内存膨胀
    if (parseCache.size > 100) {
      const oldestKey = parseCache.keys().next().value;
      if (oldestKey) parseCache.delete(oldestKey);
    }
    return session;
  } catch {
    return null;
  }
}

/** 扫描 sessions 目录下按 mtime 降序排列的会话文件。 */
function listSessionFiles(sessionsDir, { maxSessions = DEFAULT_MAX_SESSIONS, maxFileBytes = DEFAULT_MAX_FILE_BYTES } = {}) {
  const candidates = [];
  let workspaceDirs = [];
  try {
    workspaceDirs = fs.readdirSync(sessionsDir);
  } catch {
    return [];
  }

  for (const ws of workspaceDirs) {
    const wsPath = path.join(sessionsDir, ws);
    let sessionDirs = [];
    try {
      if (!fs.statSync(wsPath).isDirectory()) continue;
      sessionDirs = fs.readdirSync(wsPath);
    } catch {
      continue;
    }

    for (const sid of sessionDirs) {
      const dirPath = path.join(wsPath, sid);
      for (const name of ['session.v4.jsonl.zstd', 'session.v4.jsonl']) {
        const filePath = path.join(dirPath, name);
        try {
          const st = fs.statSync(filePath);
          if (!st.isFile() || st.size === 0 || st.size > maxFileBytes) continue;
          candidates.push({ filePath, mtimeMs: st.mtimeMs, fallbackId: sid });
          break; // 同一目录优先取 .zstd
        } catch {
          /* ignore */
        }
      }
    }
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return candidates.slice(0, maxSessions);
}

/** 在匹配位置附近截取紧凑 snippet，控制在 SNIPPET_MAX_CHARS 以内。 */
function buildSnippet(text, queryLower, queryTerms) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= SNIPPET_MAX_CHARS) return normalized;
  const lowered = normalized.toLowerCase();
  let idx = queryLower ? lowered.indexOf(queryLower) : -1;
  if (idx < 0) {
    for (const term of queryTerms) {
      idx = lowered.indexOf(term);
      if (idx >= 0) break;
    }
  }
  if (idx < 0) return `${normalized.slice(0, SNIPPET_MAX_CHARS - 1)}…`;
  const start = Math.max(0, idx - 60);
  const end = Math.min(normalized.length, start + SNIPPET_MAX_CHARS);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < normalized.length ? '…' : '';
  return `${prefix}${normalized.slice(start, end)}${suffix}`;
}

/**
 * 检索 DSH 历史会话。
 * @param {string} query
 * @param {{
 *   sessionsDir?: string,
 *   limit?: number,
 *   excludeSessionId?: string,
 *   maxSessions?: number,
 *   maxFileBytes?: number,
 *   now?: Date,
 * }} [options]
 */
export function searchSessions(
  query,
  {
    sessionsDir,
    limit = 5,
    excludeSessionId,
    maxSessions = DEFAULT_MAX_SESSIONS,
    maxFileBytes = DEFAULT_MAX_FILE_BYTES,
    now = new Date(),
  } = {},
) {
  const text = String(query ?? '').trim();
  if (!text) return [];
  const root = resolveSessionsDir(sessionsDir);
  const files = listSessionFiles(root, { maxSessions, maxFileBytes });
  if (!files.length) return [];

  const loweredQuery = text.toLowerCase();
  const queryTerms = [...new Set(extractTerms(text))];
  const max = Math.min(Math.max(1, Number(limit) || 5), 20);
  const nowMs = now.getTime();

  const docs = [];
  for (const item of files) {
    const session = loadSessionFile(item.filePath, item.mtimeMs, item.fallbackId);
    if (!session) continue;
    if (excludeSessionId && session.id === excludeSessionId) continue;
    for (const msg of session.messages) {
      const terms = extractTerms(msg.text);
      const tf = new Map();
      for (const term of terms) tf.set(term, (tf.get(term) ?? 0) + 1);
      docs.push({
        session,
        msg,
        lowered: msg.text.toLowerCase(),
        dl: terms.length,
        tf,
      });
    }
  }

  if (!docs.length) return [];
  const N = docs.length;
  const totalLen = docs.reduce((sum, d) => sum + d.dl, 0);
  const avgdl = totalLen > 0 ? totalLen / N : 1;

  const df = new Map();
  for (const term of queryTerms) {
    let count = 0;
    for (const doc of docs) {
      if (doc.tf.has(term) || doc.lowered.includes(term)) count += 1;
    }
    df.set(term, count);
  }

  const hits = [];
  for (const doc of docs) {
    let score = 0;
    if (loweredQuery && doc.lowered.includes(loweredQuery)) score += 2;
    for (const term of queryTerms) {
      const freq = doc.tf.get(term) ?? (doc.lowered.includes(term) ? 0.5 : 0);
      if (freq <= 0) continue;
      const docFreq = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const denom = freq + BM25_K1 * (1 - BM25_B + BM25_B * (doc.dl / avgdl));
      score += idf * ((freq * (BM25_K1 + 1)) / denom);
    }
    if (score <= 0) continue;

    const ageDays = doc.msg.time > 0 ? Math.max(0, (nowMs - doc.msg.time) / 86_400_000) : 0;
    const decay = ageDays > 0 ? 0.5 + 0.5 * Math.exp((-Math.LN2 * ageDays) / DECAY_HALF_LIFE_DAYS) : 1;
    hits.push({
      session_id: doc.session.id,
      ...(doc.session.title ? { title: doc.session.title } : {}),
      ...(doc.session.cwd ? { cwd: doc.session.cwd } : {}),
      role: doc.msg.role,
      timestamp: doc.msg.time ? new Date(doc.msg.time).toISOString() : null,
      snippet: buildSnippet(doc.msg.text, loweredQuery, queryTerms),
      score: Math.round(score * decay * 100) / 100,
    });
  }

  hits.sort((a, b) => b.score - a.score || String(b.timestamp ?? '').localeCompare(String(a.timestamp ?? '')));
  return hits.slice(0, max);
}
