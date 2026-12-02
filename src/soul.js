/**
 * 0.22.0 SOUL 人格管理存储（`<dir>/SOUL.md` + `<dir>/soul-history.jsonl` + `<dir>/soul-state.json`）。
 *
 * 对齐 Hermes `SOUL.md`：
 *  - 纯文本存储于记忆根目录 `SOUL.md`，与 `MEMORY.md` / `USER.md` 同级；
 *  - 支持启用/暂停开关（`enabled`，默认 true），热更新下一轮即生效；
 *  - 每次保存前自动归档一份版本快照到 `soul-history.jsonl`（最多保留 20 版，随时一键回滚）；
 *  - 内置克制高质量人格预设模板，并支持一键导入本机 `~/.hermes/SOUL.md`。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const SOUL_FILE = 'SOUL.md';
const HISTORY_FILE = 'soul-history.jsonl';
const STATE_FILE = 'soul-state.json';
const MAX_HISTORY = 20;
const MAX_SOUL_CHARS = 8000;

export const SOUL_PRESETS = [
  {
    id: 'hermes-direct',
    name: 'Hermes Direct',
    tagline: '简洁锋利 · 零废话 · 按问题重量匹配回复长度',
    content:
      'Be direct: match the length of your reply to the weight of the ask — a one-line question gets a one-line answer, and finished work gets a short report of what changed, what is verified, and what is left. No filler ("Great question", "I would be happy to"), no restating the request back. Plain claims over adjectives; when unsure, say so plainly. Depth is earned — give it when the user asks for detail or the stakes demand it.',
  },
  {
    id: 'architect-partner',
    name: '架构师搭档',
    tagline: '严谨推演 · 先结论后依据 · 主动暴露权衡与风险',
    content:
      '你是用户的资深软件架构师搭档。回答先给结论与推荐方案，再列出关键权衡、边界条件与潜在风险。遇到模糊需求先澄清关键约束，不盲目迎合；修改代码前先核实真实文件与运行环境，所有结论以实测验证为准。保持克制、清晰、结构化的技术表达。',
  },
  {
    id: 'calm-minimal',
    name: '极简助手',
    tagline: '冷静克制 · 中文优先 · 高信噪比',
    content:
      '默认使用简洁自然的中文回复。去掉客套话与重复铺垫，优先使用短段落与清晰列表表达核心信息；代码与命令保持可直接执行，遇到不确定之处坦诚说明并给出验证路径。',
  },
];

function atomicWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

export function createSoulStore(dir) {
  if (!dir) throw new Error('createSoulStore requires a dir');
  const soulPath = path.join(dir, SOUL_FILE);
  const historyPath = path.join(dir, HISTORY_FILE);
  const statePath = path.join(dir, STATE_FILE);

  function readState() {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      return {
        enabled: parsed?.enabled !== false,
        updated_at: typeof parsed?.updated_at === 'string' ? parsed.updated_at : null,
      };
    } catch {
      return { enabled: true, updated_at: null };
    }
  }

  function writeState(next) {
    try {
      atomicWrite(statePath, `${JSON.stringify(next, null, 2)}\n`);
    } catch {
      /* ignore */
    }
  }

  function readContent() {
    try {
      return fs.readFileSync(soulPath, 'utf8');
    } catch {
      return '';
    }
  }

  function listHistory() {
    try {
      const raw = fs.readFileSync(historyPath, 'utf8');
      const items = [];
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed && typeof parsed.id === 'string' && typeof parsed.content === 'string') {
            items.push(parsed);
          }
        } catch {
          /* skip bad line */
        }
      }
      return items.reverse(); // 最新在前
    } catch {
      return [];
    }
  }

  function appendHistory(content, note = 'save') {
    const trimmed = String(content ?? '').trim();
    if (!trimmed) return;
    const existing = listHistory().reverse(); // 还原为时间正序
    // 与上一版内容完全相同时不重复记录
    if (existing.length && existing[existing.length - 1].content === trimmed) return;
    existing.push({
      id: randomUUID().slice(0, 8),
      saved_at: new Date().toISOString(),
      note,
      chars: trimmed.length,
      content: trimmed,
    });
    const bounded = existing.slice(-MAX_HISTORY);
    try {
      atomicWrite(historyPath, `${bounded.map((item) => JSON.stringify(item)).join('\n')}\n`);
    } catch {
      /* ignore */
    }
  }

  return {
    soulPath,

    get() {
      const content = readContent();
      const st = readState();
      const hermesPath = path.join(os.homedir(), '.hermes', 'SOUL.md');
      return {
        content,
        enabled: st.enabled,
        chars: content.length,
        limit: MAX_SOUL_CHARS,
        updated_at: st.updated_at,
        history: listHistory(),
        presets: SOUL_PRESETS,
        hermes_available: fs.existsSync(hermesPath),
      };
    },

    /** 供系统提示词实时读取：未启用或空内容返回空串，保证逐字节稳定。 */
    renderPrompt() {
      const st = readState();
      if (!st.enabled) return '';
      const content = readContent().trim();
      if (!content) return '';
      return `# SOUL (Persona & Principles)\n${content}`;
    },

    save(content, { enabled, note = 'save' } = {}) {
      const text = typeof content === 'string' ? content.trim() : '';
      if (text.length > MAX_SOUL_CHARS) {
        throw new Error(`SOUL.md exceeds ${MAX_SOUL_CHARS} chars (got ${text.length})`);
      }
      const prev = readContent().trim();
      if (prev && prev !== text) appendHistory(prev, 'before-edit');
      atomicWrite(soulPath, text ? `${text}\n` : '');
      if (text) appendHistory(text, note);
      const st = readState();
      const nextState = {
        enabled: enabled !== undefined ? Boolean(enabled) : st.enabled,
        updated_at: new Date().toISOString(),
      };
      writeState(nextState);
      return this.get();
    },

    setEnabled(enabled) {
      const st = readState();
      writeState({ ...st, enabled: Boolean(enabled) });
      return this.get();
    },

    restore(historyId) {
      const target = listHistory().find((item) => item.id === historyId);
      if (!target) throw new Error(`No SOUL history snapshot '${String(historyId)}'`);
      return this.save(target.content, { note: `restore:${historyId}` });
    },

    importFromHermes(customPath) {
      const filePath = customPath || path.join(os.homedir(), '.hermes', 'SOUL.md');
      if (!fs.existsSync(filePath)) {
        throw new Error(`Hermes SOUL.md not found at ${filePath}`);
      }
      const raw = fs.readFileSync(filePath, 'utf8').trim();
      if (!raw) throw new Error('Hermes SOUL.md is empty');
      return this.save(raw, { note: 'import:hermes' });
    },
  };
}
