/**
 * B1 · 技能用例集（零额度）。
 *
 * 每个技能目录下一条 `cases.jsonl`，一行一个用例：
 *   { id, prompt, expect: string[], forbid: string[], source: 'replay'|'recorded'|'manual', ts }
 *
 * 为什么放技能目录里而不是集中一个文件：技能被 disable / remove / 打包搬运时用例跟着走，
 * 不会留下孤儿用例。写入口沿用技能名白名单校验，禁止 `..` 与路径分隔符穿越。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const CASE_FILE = 'cases.jsonl';
export const CASE_LIMITS = {
  /** 单技能用例上限：再多也没人看，且回测成本会爆炸 */
  perSkill: 200,
  promptChars: 2000,
  termsPerCase: 24,
  termChars: 120,
};
export const CASE_SOURCES = new Set(['replay', 'recorded', 'manual']);

/** 技能名只允许 kebab-case，杜绝 `..` / `/` / `\` 穿越。 */
export function assertSkillName(name) {
  const n = String(name ?? '');
  if (!n.trim()) throw new Error('skill name is required');
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(n)) throw new Error(`invalid skill name: ${n}`);
  return n;
}

function cleanTerms(value, limit = CASE_LIMITS.termsPerCase) {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
  const out = [];
  for (const item of list) {
    const term = String(item ?? '').trim();
    if (!term) continue;
    if (term.length > CASE_LIMITS.termChars) continue;
    if (!out.includes(term)) out.push(term);
    if (out.length >= limit) break;
  }
  return out;
}

/** 容忍坏行：解析不了就跳过，不因为一行脏数据把整份用例读不出来。 */
export function parseCases(text) {
  const items = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object') continue;
      if (typeof parsed.id !== 'string' || !parsed.id) continue;
      if (typeof parsed.prompt !== 'string') continue;
      items.push({
        id: parsed.id,
        prompt: parsed.prompt,
        expect: cleanTerms(parsed.expect),
        forbid: cleanTerms(parsed.forbid),
        source: CASE_SOURCES.has(parsed.source) ? parsed.source : 'manual',
        ts: typeof parsed.ts === 'string' ? parsed.ts : '',
      });
    } catch {
      /* 坏行跳过 */
    }
  }
  return items;
}

export function serializeCases(items) {
  return `${items.map((it) => JSON.stringify(it)).join('\n')}\n`;
}

export function createSkillCases({ root, onWarn }) {
  const warn = typeof onWarn === 'function' ? onWarn : () => {};

  function fileFor(name) {
    const dir = path.join(String(root), assertSkillName(name));
    const file = path.join(dir, CASE_FILE);
    for (const target of [dir, file, path.join(dir, 'SKILL.md')]) {
      const stat = fs.lstatSync(target, { throwIfNoEntry: false });
      if (stat?.isSymbolicLink() || (stat?.isFile() && stat.nlink > 1)) throw new Error('unsafe linked skill path');
    }
    return { dir, file };
  }

  function list(name) {
    try {
      const { file } = fileFor(name);
      if (!fs.existsSync(file)) return [];
      return parseCases(fs.readFileSync(file, 'utf8'));
    } catch {
      return [];
    }
  }

  function save(name, items) {
    const { dir, file } = fileFor(name);
    if (!fs.existsSync(path.join(dir, 'SKILL.md'))) {
      return { success: false, error: `skill ${name} not found` };
    }
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, serializeCases(items), 'utf8');
    return { success: true, name, count: items.length };
  }

  function add(name, input) {
    const c = input && typeof input === 'object' ? input : {};
    const prompt = String(c.prompt ?? '').trim();
    if (!prompt) return { success: false, error: 'prompt is required' };
    if (prompt.length > CASE_LIMITS.promptChars) {
      return { success: false, error: `prompt must be at most ${CASE_LIMITS.promptChars} chars` };
    }
    const items = list(name);
    if (items.length >= CASE_LIMITS.perSkill) {
      return { success: false, error: `最多 ${CASE_LIMITS.perSkill} 条用例，先删掉旧的` };
    }
    const item = {
      id: createHash('sha256').update(`${Date.now()}:${prompt}`).digest('hex').slice(0, 8),
      prompt,
      expect: cleanTerms(c.expect),
      forbid: cleanTerms(c.forbid),
      source: CASE_SOURCES.has(c.source) ? c.source : 'manual',
      ts: new Date().toISOString(),
    };
    items.push(item);
    const saved = save(name, items);
    return saved.success ? { ...saved, case: item } : saved;
  }

  function remove(name, id) {
    const target = String(id ?? '');
    const items = list(name);
    const rest = items.filter((it) => it.id !== target);
    if (rest.length === items.length) return { success: false, error: `case ${target} not found` };
    return save(name, rest);
  }

  /** 所有技能的用例总数，面板上显示进度用。 */
  function totals(names) {
    const list0 = Array.isArray(names) ? names : [];
    let skills = 0;
    let cases = 0;
    for (const name of list0) {
      const n = list(name).length;
      if (n > 0) skills += 1;
      cases += n;
    }
    return { skills, cases };
  }

  return { root: String(root), list, add, remove, totals, fileFor, warn };
}
