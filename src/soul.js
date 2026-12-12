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
/** 0.26.0 默认注入上限：可由 settings.soulCharLimit 覆盖。MAX_SOUL_CHARS 保留为绝对硬顶。 */
const DEFAULT_SOUL_CHARS = 3000;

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

function extractSegments(text) {
  return String(text ?? '')
    .split(/\r?\n+/)
    .map((line) => line.replace(/^#+\s*/, '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '').trim())
    .filter((line) => line.length >= 4);
}

function clipPoint(text, max = 64) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function buildEvolutionTimeline(historyNewestFirst, currentContent = '', updatedAt = null) {
  const chrono = Array.isArray(historyNewestFirst) ? [...historyNewestFirst].reverse() : [];
  const trimmedCurrent = String(currentContent ?? '').trim();
  if (trimmedCurrent && (chrono.length === 0 || chrono[chrono.length - 1].content !== trimmedCurrent)) {
    chrono.push({
      id: 'current',
      saved_at: updatedAt || new Date().toISOString(),
      note: chrono.length === 0 ? 'initial' : 'current',
      chars: trimmedCurrent.length,
      content: trimmedCurrent,
    });
  }
  return chrono.map((item, idx) => {
    const segs = extractSegments(item.content);
    const prev = idx > 0 ? chrono[idx - 1] : null;
    const prevSegs = prev ? extractSegments(prev.content) : [];
    const prevSet = new Set(prevSegs);
    const curSet = new Set(segs);
    const added = prev ? segs.filter((s) => !prevSet.has(s)) : segs.slice(0, 3);
    const removed = prev ? prevSegs.filter((s) => !curSet.has(s)) : [];
    const deltaChars = prev ? (item.chars || item.content.length) - (prev.chars || prev.content.length) : item.chars || item.content.length;
    const note = String(item.note || 'save');
    let stageLabel = '自我重塑';
    if (idx === 0) stageLabel = note.startsWith('import:') ? '初始导入' : '初始塑造';
    else if (note.startsWith('restore:')) stageLabel = '版本回滚';
    else if (note.startsWith('import:')) stageLabel = '外部导入';

    let growthSummary = '';
    if (idx === 0) {
      growthSummary = `确立初始人格基准（${item.chars || item.content.length} 字）`;
    } else if (note.startsWith('restore:')) {
      growthSummary = `回滚至历史版本（${deltaChars >= 0 ? `+${deltaChars}` : deltaChars} 字）`;
    } else if (added.length > 0 && removed.length > 0) {
      growthSummary = `新增 ${added.length} 项要点，调整 ${removed.length} 处原有表述`;
    } else if (added.length > 0) {
      growthSummary = `新增 ${added.length} 项成长要点（+${Math.max(0, deltaChars)} 字）`;
    } else if (removed.length > 0) {
      growthSummary = `精简 ${removed.length} 处旧表述（${deltaChars} 字）`;
    } else {
      growthSummary = '细节措辞微调';
    }

    return {
      id: item.id,
      version: `v${idx + 1}`,
      saved_at: item.saved_at,
      note,
      stage_label: stageLabel,
      chars: item.chars || item.content.length,
      delta_chars: deltaChars,
      added_points: added.slice(0, 3).map((s) => clipPoint(s, 68)),
      removed_points: removed.slice(0, 2).map((s) => clipPoint(s, 68)),
      growth_summary: growthSummary,
      is_current: idx === chrono.length - 1,
    };
  });
}

export function createSoulStore(dir, { charLimit } = {}) {
  if (!dir) throw new Error('createSoulStore requires a dir');
  // 0.26.0：SOUL 上限可配（默认 3000，原硬编码 8000 是 token 大头）。
  let soulLimit = Number.isFinite(charLimit) && charLimit > 0 ? Math.round(charLimit) : DEFAULT_SOUL_CHARS;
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
      const history = listHistory();
      const hermesPath = path.join(os.homedir(), '.hermes', 'SOUL.md');
      return {
        content,
        enabled: st.enabled,
        chars: content.length,
        limit: soulLimit,
        updated_at: st.updated_at,
        history,
        evolution: buildEvolutionTimeline(history, content, st.updated_at),
        presets: SOUL_PRESETS,
        hermes_available: fs.existsSync(hermesPath),
      };
    },

    /** 0.26.0：设置热改时更新注入上限（不超过绝对硬顶 MAX_SOUL_CHARS）。 */
    setCharLimit(n) {
      const v = Number(n);
      if (Number.isFinite(v) && v > 0) soulLimit = Math.min(MAX_SOUL_CHARS, Math.round(v));
      return soulLimit;
    },

    /** 供系统提示词实时读取：未启用或空内容返回空串，并附带防回声边界标记。 */
    renderPrompt() {
      const st = readState();
      if (!st.enabled) return '';
      const content = readContent().trim();
      if (!content) return '';
      return `<!-- dsh-muninn:soul:start -->\n# SOUL (Persona & Principles)\n${content}\n<!-- dsh-muninn:soul:end -->`;
    },

    save(content, { enabled, note = 'save' } = {}) {
      const text = typeof content === 'string' ? content.trim() : '';
      if (text.length > soulLimit) {
        throw new Error(`SOUL.md exceeds ${soulLimit} chars (got ${text.length})`);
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
