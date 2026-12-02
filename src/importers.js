/**
 * 0.20.0 跨工具记忆导入器（Hermes / Claude Code → dsh-memory-notes/v1 bundle）。
 *
 * 解析外部 Agent 的纯文本记忆目录，转换为标准 `dsh-memory-notes/v1` bundle，
 * 直接交给 `mergeBundle()` 执行三方基线合并与安全校验（§ 校验、注入粗筛、配额校验）。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ENTRY_DELIMITER } from './store.js';

const SYNC_FORMAT = 'dsh-memory-notes/v1';

/** 解析含 § 分隔符或 markdown 列表项的纯文本文件。 */
function parseEntries(rawText) {
  const text = String(rawText ?? '').trim();
  if (!text) return [];
  if (text.includes(ENTRY_DELIMITER)) {
    return text
      .split(ENTRY_DELIMITER)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const items = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const cleaned = trimmed.replace(/^[-*+]\s+/, '').trim();
    if (cleaned) items.push(cleaned);
  }
  return items;
}

/** 从 Hermes 记忆目录（默认 `~/.hermes/memories`）构造同步 bundle。 */
export function importFromHermes(dir = path.join(os.homedir(), '.hermes', 'memories')) {
  const targets = { memory: [], user: [] };
  const map = [
    ['memory', path.join(dir, 'MEMORY.md')],
    ['user', path.join(dir, 'USER.md')],
  ];
  for (const [target, filePath] of map) {
    try {
      if (fs.existsSync(filePath)) {
        targets[target] = parseEntries(fs.readFileSync(filePath, 'utf8'));
      }
    } catch {
      /* 单文件不可读安静跳过 */
    }
  }
  return {
    format: SYNC_FORMAT,
    device_id: `import:hermes:${path.basename(dir)}`,
    exported_at: new Date().toISOString(),
    targets,
  };
}

/** 解析 Claude Code 单条 memory markdown（带 YAML frontmatter）。 */
function parseClaudeMemoryFile(rawText) {
  const text = String(rawText ?? '').trim();
  if (!text) return null;
  let type = 'memory';
  let body = text;
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (fm) {
    const header = fm[1];
    body = fm[2].trim();
    const typeMatch = /^type:\s*([^\r\n]+)/m.exec(header);
    if (typeMatch) type = typeMatch[1].trim().toLowerCase();
  }
  if (!body) return null;
  // 压缩为单条紧凑事实，移除 § 避免破坏分隔符
  const compact = body.replace(/\s+/g, ' ').replace(/§/g, '/').trim();
  if (!compact) return null;
  const target = type === 'user' ? 'user' : type === 'project' ? 'key' : 'memory';
  return { target, entry: compact.length > 200 ? `${compact.slice(0, 199)}…` : compact };
}

/**
 * 从 Claude Code 记忆目录构造同步 bundle。
 * 支持直接传单个 `memory/` 目录，或传 `~/.claude/projects` 根目录（自动扫描各项目下 `memory/*.md`）。
 */
export function importFromClaudeCode(dir = path.join(os.homedir(), '.claude', 'projects')) {
  const targets = { memory: [], user: [], key: [] };
  const mdFiles = [];

  function collectMemoryDir(memDir) {
    let names = [];
    try {
      names = fs.readdirSync(memDir);
    } catch {
      return;
    }
    for (const name of names) {
      if (!name.endsWith('.md') || name.toUpperCase() === 'MEMORY.MD') continue;
      mdFiles.push(path.join(memDir, name));
    }
  }

  try {
    const entries = fs.readdirSync(dir);
    const hasMdDirectly = entries.some((n) => n.endsWith('.md'));
    if (hasMdDirectly) {
      collectMemoryDir(dir);
    } else {
      for (const proj of entries) {
        const memDir = path.join(dir, proj, 'memory');
        if (fs.existsSync(memDir)) collectMemoryDir(memDir);
      }
    }
  } catch {
    /* 目录不存在返回空 bundle */
  }

  for (const filePath of mdFiles) {
    try {
      const parsed = parseClaudeMemoryFile(fs.readFileSync(filePath, 'utf8'));
      if (parsed && !targets[parsed.target].includes(parsed.entry)) {
        targets[parsed.target].push(parsed.entry);
      }
    } catch {
      /* ignore */
    }
  }

  return {
    format: SYNC_FORMAT,
    device_id: `import:claude-code:${path.basename(dir)}`,
    exported_at: new Date().toISOString(),
    targets,
  };
}

export function buildImportBundle(format, dir) {
  if (format === 'hermes') return importFromHermes(dir || undefined);
  if (format === 'claude-code') return importFromClaudeCode(dir || undefined);
  throw new Error(`Unsupported import format '${String(format)}'. Use: hermes, claude-code`);
}
