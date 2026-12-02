/**
 * 0.18.0 检索与冷热分层引擎（BM25 + CJK Bigram + 全历史冷库 + 时间衰减 + 可选 Hybrid RRF）。
 *
 * - 只注入 memory / user / key 三轨（快照），project / daily 日志与更早的条目
 *   不进上下文——需要时由模型主动检索。
 * - 默认零依赖：使用 `src/tokenizer.js`（英文词元 + CJK bigram）与 Lucene 风格 BM25
 *   （保证小语料下 IDF 恒正），并保留整条子串命中加权（+2）。
 * - 全历史冷库：
 *   - `daily` 默认扫描最近 `historyDays` 天（默认 30 天）的 `daily/*.md`，支持 `since` / `until`；
 *   - `scope: 'all'` 时，对 `key` / `project` 扫描 `<dir>/projects/<hash>/` 全部项目并附带 `project` 标签。
 * - 时间衰减：历史 `daily` 条目按半衰期（默认 30 天）温和衰减，核心轨不衰减。
 * - 可选 Hybrid RRF：`searchMemoryHybrid()` 支持外部 `embedder` 或 OpenAI 兼容 embedding endpoint，
 *   未配置或出错时无缝降级为纯 BM25。
 */

import fs from 'node:fs';
import path from 'node:path';

import { ENTRY_DELIMITER } from './store.js';
import { extractTerms, tokenize } from './tokenizer.js';

export { tokenize, extractTerms };

const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.md$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BM25_K1 = 1.2;
const BM25_B = 0.75;
const DEFAULT_HISTORY_DAYS = 30;
const DEFAULT_DECAY_HALF_LIFE_DAYS = 30;
const RRF_K = 60;

function parseEntriesFromFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return [];
    return raw
      .split(ENTRY_DELIMITER)
      .map((item) => item.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function dateToMs(ymd) {
  if (!ISO_DATE_RE.test(ymd)) return NaN;
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function readProjectLabel(projectDir, fallback) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(projectDir, 'meta.json'), 'utf8'));
    if (raw && typeof raw.label === 'string' && raw.label) return raw.label;
  } catch {
    /* ignore */
  }
  return fallback;
}

/** 收集目标轨候选文档（支持全历史 daily 与跨项目 key/project）。 */
function collectDocs(store, targets, { since, until, scope = 'current', historyDays = DEFAULT_HISTORY_DAYS, now = new Date() } = {}) {
  const docs = [];
  const dir = store?.dir;
  const todayStr = formatDate(now);
  const todayMs = dateToMs(todayStr);

  // 计算 daily 的默认时间窗口
  const hasExplicitRange = Boolean(since || until);
  const effectiveSince = since || (!hasExplicitRange && historyDays > 0
    ? formatDate(new Date(now.getTime() - historyDays * 86_400_000))
    : undefined);

  for (const target of targets) {
    const seenFiles = new Set();

    // 1) 当前 store 活跃文件（兼容自定义 files / memory-only store）
    let currentEntries = [];
    let currentFile;
    try {
      currentFile = typeof store.fileFor === 'function' ? path.resolve(store.fileFor(target)) : undefined;
      currentEntries = store.entries(target);
    } catch {
      currentEntries = [];
    }

    if (currentFile) seenFiles.add(currentFile);

    // 若是 daily 且指定了 since/until 排除了今天，则跳过今天条目
    const includeCurrentDaily =
      target !== 'daily' ||
      ((!since || todayStr >= since) && (!until || todayStr <= until));

    if (includeCurrentDaily) {
      const currentProjectLabel =
        (target === 'key' || target === 'project') && currentFile
          ? readProjectLabel(path.dirname(currentFile), path.basename(path.dirname(currentFile)))
          : undefined;
      for (const entry of currentEntries) {
        const doc = { target, entry };
        if (target === 'daily') doc.date = todayStr;
        if (scope === 'all' && currentProjectLabel) doc.project = currentProjectLabel;
        docs.push(doc);
      }
    }

    // 2) 全历史 daily/*.md 扫描
    if (target === 'daily' && dir && (hasExplicitRange || historyDays > 0)) {
      const dailyDir = path.join(dir, 'daily');
      let files = [];
      try {
        files = fs.readdirSync(dailyDir);
      } catch {
        files = [];
      }
      for (const name of files) {
        const match = DATE_FILE_RE.exec(name);
        if (!match) continue;
        const fileDate = match[1];
        if (effectiveSince && fileDate < effectiveSince) continue;
        if (until && fileDate > until) continue;
        const fullPath = path.resolve(dailyDir, name);
        if (seenFiles.has(fullPath)) continue;
        seenFiles.add(fullPath);
        for (const entry of parseEntriesFromFile(fullPath)) {
          docs.push({ target: 'daily', entry, date: fileDate });
        }
      }
    }

    // 3) 跨项目 key / project 扫描（scope === 'all'）
    if (scope === 'all' && (target === 'key' || target === 'project') && dir) {
      const projectsRoot = path.join(dir, 'projects');
      const fileName = target === 'key' ? 'KEY.md' : 'PROJECT.md';
      let dirs = [];
      try {
        dirs = fs.readdirSync(projectsRoot);
      } catch {
        dirs = [];
      }
      for (const hash of dirs) {
        const projectDir = path.join(projectsRoot, hash);
        const fullPath = path.resolve(projectDir, fileName);
        if (seenFiles.has(fullPath)) continue;
        seenFiles.add(fullPath);
        const entries = parseEntriesFromFile(fullPath);
        if (!entries.length) continue;
        const label = readProjectLabel(projectDir, hash);
        for (const entry of entries) {
          docs.push({ target, entry, project: label });
        }
      }
    }
    // 4) 冷归档文件扫描（<dir>/archive/<target>.md，不占热区配额但可被检索）
    if (dir && (target === 'memory' || target === 'user' || target === 'key')) {
      const archiveFile = path.resolve(dir, 'archive', `${target}.md`);
      if (!seenFiles.has(archiveFile)) {
        seenFiles.add(archiveFile);
        for (const entry of parseEntriesFromFile(archiveFile)) {
          docs.push({ target, entry, archived: true });
        }
      }
    }
  }

  return { docs, todayMs };
}

function recencyMultiplier(doc, todayMs, halfLifeDays) {
  if (doc.target !== 'daily' || !doc.date || !halfLifeDays || halfLifeDays <= 0) return 1;
  const docMs = dateToMs(doc.date);
  if (!Number.isFinite(docMs) || !Number.isFinite(todayMs)) return 1;
  const ageDays = Math.max(0, (todayMs - docMs) / 86_400_000);
  if (ageDays === 0) return 1;
  return 0.5 + 0.5 * Math.exp((-Math.LN2 * ageDays) / halfLifeDays);
}

/**
 * 跨轨检索（同步 BM25 + CJK Bigram + 全历史 + 时间衰减）。
 * @param {import('./store.js').MemoryStore} store
 * @param {string} query
 * @param {{
 *   target?: string,
 *   limit?: number,
 *   since?: string,
 *   until?: string,
 *   scope?: 'current'|'all',
 *   historyDays?: number,
 *   decayHalfLifeDays?: number,
 *   now?: Date,
 * }} [options]
 * @returns {Array<{target: string, entry: string, score: number, date?: string, project?: string}>}
 */
export function searchMemory(
  store,
  query,
  {
    target,
    limit = 5,
    since,
    until,
    scope = 'current',
    historyDays = DEFAULT_HISTORY_DAYS,
    decayHalfLifeDays = DEFAULT_DECAY_HALF_LIFE_DAYS,
    now = new Date(),
  } = {},
) {
  if (!store) throw new Error('searchMemory requires a store');
  const text = String(query ?? '').trim();
  if (!text) return [];

  const lowered = text.toLowerCase();
  const queryTerms = [...new Set(extractTerms(text))];
  const targets = target ? [target] : store.targets;
  const max = Math.min(Math.max(1, Number(limit) || 5), 20);

  const { docs, todayMs } = collectDocs(store, targets, { since, until, scope, historyDays, now });
  if (!docs.length) return [];

  // 预计算文档词元、TF 与文档频次 DF
  const prepared = docs.map((doc) => {
    const terms = extractTerms(doc.entry);
    const tf = new Map();
    for (const term of terms) tf.set(term, (tf.get(term) ?? 0) + 1);
    return {
      doc,
      lowered: doc.entry.toLowerCase(),
      dl: terms.length,
      tf,
    };
  });

  const N = prepared.length;
  const totalLen = prepared.reduce((sum, item) => sum + item.dl, 0);
  const avgdl = totalLen > 0 ? totalLen / N : 1;

  const df = new Map();
  for (const term of queryTerms) {
    let count = 0;
    for (const item of prepared) {
      if (item.tf.has(term) || item.lowered.includes(term)) count += 1;
    }
    df.set(term, count);
  }

  const results = [];
  for (const item of prepared) {
    let score = 0;
    if (lowered && item.lowered.includes(lowered)) {
      score += 2;
    }

    if (queryTerms.length) {
      let bm25 = 0;
      for (const term of queryTerms) {
        const freq = item.tf.get(term) ?? (item.lowered.includes(term) ? 0.5 : 0);
        if (freq <= 0) continue;
        const docFreq = df.get(term) ?? 0;
        const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
        const denom = freq + BM25_K1 * (1 - BM25_B + BM25_B * (item.dl / avgdl));
        bm25 += idf * ((freq * (BM25_K1 + 1)) / denom);
      }
      score += bm25;
    }

    if (score > 0) {
      const decayed = score * recencyMultiplier(item.doc, todayMs, decayHalfLifeDays);
      const hit = {
        target: item.doc.target,
        entry: item.doc.entry,
        score: Math.round(decayed * 100) / 100,
      };
      if (item.doc.date) hit.date = item.doc.date;
      if (item.doc.project) hit.project = item.doc.project;
      if (item.doc.archived) hit.archived = true;
      results.push(hit);
    }
  }

  results.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.length - b.entry.length ||
      String(b.date ?? '').localeCompare(String(a.date ?? '')),
  );
  return results.slice(0, max);
}

/* --------------------- 可选 Hybrid Embedding 检索 (RRF) --------------------- */

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/** 构造 OpenAI 兼容 `/v1/embeddings` 的默认 embedder（按需配置，默认不调用）。 */
export function createHttpEmbedder({ endpoint, apiKey, model = 'text-embedding-3-small', timeoutMs = 5000 } = {}) {
  if (!endpoint) return undefined;
  return async (texts) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = { 'content-type': 'application/json' };
      if (apiKey) headers.authorization = `Bearer ${apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model, input: texts }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`embedding HTTP ${res.status}`);
      const json = await res.json();
      const items = Array.isArray(json?.data) ? json.data : [];
      return items
        .slice()
        .sort((x, y) => (x.index ?? 0) - (y.index ?? 0))
        .map((item) => item.embedding);
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * 可选混合检索（BM25 + Embedding，Reciprocal Rank Fusion 融合）。
 * 未提供 `embedder` 或 `embedder` 失败时，静默降级为纯 BM25 结果。
 */
export async function searchMemoryHybrid(store, query, options = {}) {
  const { embedder, limit = 5, ...rest } = options;
  const max = Math.min(Math.max(1, Number(limit) || 5), 20);
  const bm25Hits = searchMemory(store, query, { ...rest, limit: Math.max(max * 2, 10) });
  if (typeof embedder !== 'function') return bm25Hits.slice(0, max);

  const text = String(query ?? '').trim();
  if (!text) return [];

  const targets = rest.target ? [rest.target] : store.targets;
  const { docs, todayMs } = collectDocs(store, targets, rest);
  if (!docs.length) return [];

  let vectors;
  try {
    vectors = await embedder([text, ...docs.map((d) => d.entry)]);
  } catch {
    return bm25Hits.slice(0, max);
  }
  if (!Array.isArray(vectors) || vectors.length !== docs.length + 1) {
    return bm25Hits.slice(0, max);
  }

  const queryVec = vectors[0];
  const vectorRanked = docs
    .map((doc, idx) => ({
      doc,
      sim:
        cosineSimilarity(queryVec, vectors[idx + 1]) *
        recencyMultiplier(doc, todayMs, rest.decayHalfLifeDays ?? DEFAULT_DECAY_HALF_LIFE_DAYS),
    }))
    .filter((item) => item.sim > 0.15)
    .sort((a, b) => b.sim - a.sim);

  const keyOf = (hit) => `${hit.target}\0${hit.date ?? ''}\0${hit.project ?? ''}\0${hit.entry}`;
  const fused = new Map();

  bm25Hits.forEach((hit, rank) => {
    const key = keyOf(hit);
    const prev = fused.get(key) ?? { ...hit, rrf: 0 };
    prev.rrf += 1 / (RRF_K + rank + 1);
    fused.set(key, prev);
  });

  vectorRanked.forEach(({ doc }, rank) => {
    const hit = { target: doc.target, entry: doc.entry, ...(doc.date ? { date: doc.date } : {}), ...(doc.project ? { project: doc.project } : {}) };
    const key = keyOf(hit);
    const prev = fused.get(key) ?? { ...hit, rrf: 0 };
    prev.rrf += 1 / (RRF_K + rank + 1);
    fused.set(key, prev);
  });

  return [...fused.values()]
    .sort((a, b) => b.rrf - a.rrf || a.entry.length - b.entry.length)
    .slice(0, max)
    .map(({ rrf, ...hit }) => ({ ...hit, score: Math.round(rrf * 10000) / 10000 }));
}
