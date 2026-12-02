/**
 * 0.19.0 项目文档感知去重（借鉴 Claude Code `CLAUDE.md` / `AGENTS.md` 协同）。
 *
 * 扫描当前项目目录（及 git root）下的 `AGENTS.md` / `CLAUDE.md`（带 mtime 缓存），
 * 在模型向 `memory` / `key` 写入条目时检测是否已被项目文档明确覆盖，
 * 避免有限的热区配额被项目既有文档重复占用。
 */

import fs from 'node:fs';
import path from 'node:path';

import { jaccardSimilarity } from './tokenizer.js';

const DOC_FILES = ['AGENTS.md', 'CLAUDE.md'];
const DEFAULT_THRESHOLD = 0.85;
const MIN_LINE_LEN = 8;

const fileCache = new Map(); // absPath -> { mtimeMs, lines }

/** 向上查找最近的 git 根目录（最多 6 层），找不到返回 undefined。 */
function findGitRoot(cwd) {
  let current = path.resolve(cwd);
  for (let depth = 0; depth < 6; depth += 1) {
    if (fs.existsSync(path.join(current, '.git'))) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return undefined;
}

function parseDocLines(rawText) {
  const lines = [];
  let inCodeBlock = false;
  for (const rawLine of String(rawText ?? '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock || !trimmed) continue;
    const cleaned = trimmed
      .replace(/^#{1,6}\s+/, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/^\d+\.\s+/, '')
      .trim();
    if (cleaned.length >= MIN_LINE_LEN) lines.push(cleaned);
  }
  return lines;
}

function readCachedLines(filePath) {
  let st;
  try {
    st = fs.statSync(filePath);
    if (!st.isFile() || st.size === 0 || st.size > 512 * 1024) return [];
  } catch {
    return [];
  }
  const cached = fileCache.get(filePath);
  if (cached && cached.mtimeMs === st.mtimeMs) return cached.lines;
  try {
    const lines = parseDocLines(fs.readFileSync(filePath, 'utf8'));
    fileCache.set(filePath, { mtimeMs: st.mtimeMs, lines });
    return lines;
  } catch {
    return [];
  }
}

function collectDocFiles(cwd) {
  if (typeof cwd !== 'string' || !cwd) return [];
  const dirs = [path.resolve(cwd)];
  const gitRoot = findGitRoot(cwd);
  if (gitRoot && !dirs.includes(gitRoot)) dirs.push(gitRoot);

  const files = [];
  for (const dir of dirs) {
    for (const name of DOC_FILES) {
      const full = path.join(dir, name);
      if (fs.existsSync(full)) files.push({ file: name, fullPath: full });
    }
  }
  return files;
}

/**
 * 检查拟写入的记忆条目是否已被项目根目录的 AGENTS.md / CLAUDE.md 覆盖。
 * @param {string | undefined} cwd
 * @param {string} content
 * @param {{ threshold?: number }} [options]
 * @returns {{ file: string, line: string, similarity: number } | null}
 */
export function findDocOverlap(cwd, content, { threshold = DEFAULT_THRESHOLD } = {}) {
  const text = String(content ?? '').trim();
  if (!cwd || text.length < MIN_LINE_LEN) return null;
  const lowered = text.toLowerCase();
  const docs = collectDocFiles(cwd);
  if (!docs.length) return null;

  let best = null;
  for (const { file, fullPath } of docs) {
    const lines = readCachedLines(fullPath);
    for (const line of lines) {
      let score = jaccardSimilarity(text, line);
      if (score < threshold && line.length >= text.length && line.toLowerCase().includes(lowered)) {
        score = 1;
      }
      if (score >= threshold && (!best || score > best.similarity)) {
        best = { file, line: line.length > 140 ? `${line.slice(0, 139)}…` : line, similarity: Math.round(score * 100) / 100 };
      }
    }
  }
  return best;
}
