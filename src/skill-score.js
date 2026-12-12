/**
 * B2(a) · 离线代理分（零额度，不调模型）。
 *
 * ⚠️ 诚实边界：这不是「真实效果分」。它只量技能文本本身——
 * 结构写全没有、用例里的关键要求覆盖没覆盖、有没有踩到明确的禁区、
 * metadata 是否超预算、相对上一版改得有多猛。同一份文本两次打分必须完全一致。
 *
 * 真回测（让模型拿用例跑一遍再判分）在 B2(b)，要额度，默认关闭。
 */

export const SCORE_WEIGHTS = { structure: 25, coverage: 35, forbid: 20, budget: 10, scope: 10 };

/** 结构检查：三件事缺一个就扣一份。技能最容易漏的是「验收」和「边界」。 */
const STRUCTURE_RULES = [
  { key: 'steps', label: '步骤', re: /(?:^|\n)#{1,6}[^\n]*(?:步骤|流程|做法|操作)/i },
  { key: 'verify', label: '验收', re: /(?:^|\n)#{1,6}[^\n]*(?:验收|检查|自验|验证|判定)/i },
  { key: 'bounds', label: '边界', re: /(?:^|\n)#{1,6}[^\n]*(?:边界|禁止|不要|注意|坑|限制)/i },
];

const BODY_CHARS_SOFT = 12000;
const DESC_CHARS_SOFT = 60;

function frontmatterOf(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(text ?? ''));
  return m ? m[1] : '';
}

function descriptionOf(text) {
  const fm = frontmatterOf(text);
  const m = /^description:\s*(.+)$/m.exec(fm);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

function bodyOf(text) {
  const raw = String(text ?? '');
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
}

/** 粗粒度变更比例：按行比对，用于判断「是补丁还是重写」。 */
export function changeRatio(prev, next) {
  const a = String(prev ?? '').split(/\r?\n/);
  const b = String(next ?? '').split(/\r?\n/);
  if (!a.length && !b.length) return 0;
  const setB = new Map();
  for (const line of b) setB.set(line, (setB.get(line) ?? 0) + 1);
  let kept = 0;
  for (const line of a) {
    const n = setB.get(line) ?? 0;
    if (n > 0) {
      kept += 1;
      setB.set(line, n - 1);
    }
  }
  const total = Math.max(a.length, b.length) || 1;
  return Math.min(1, Math.max(0, 1 - kept / total));
}

/**
 * @param {{ text: string, cases?: any[], previousText?: string }} input
 * @returns {{ score: number, parts: Record<string, number>, detail: any }}
 */
export function scoreSkill(input) {
  const text = String(input?.text ?? '');
  const cases = Array.isArray(input?.cases) ? input.cases : [];
  const previousText = typeof input?.previousText === 'string' ? input.previousText : undefined;
  const body = bodyOf(text);
  const lower = text.toLowerCase();

  // 1) 结构完整度
  const missing = STRUCTURE_RULES.filter((rule) => !rule.re.test(body)).map((rule) => rule.label);
  const structure = Math.round(((STRUCTURE_RULES.length - missing.length) / STRUCTURE_RULES.length) * SCORE_WEIGHTS.structure);

  // 2) 用例覆盖：一条用例的 expect 全中才算覆盖
  let covered = 0;
  const uncovered = [];
  for (const c of cases) {
    const expect = Array.isArray(c?.expect) ? c.expect : [];
    if (!expect.length) continue;
    const hit = expect.every((term) => lower.includes(String(term).toLowerCase()));
    if (hit) covered += 1;
    else uncovered.push(c.id ?? c.prompt ?? '?');
  }
  const scored = cases.filter((c) => Array.isArray(c?.expect) && c.expect.length > 0).length;
  const coverage = scored === 0 ? 0 : Math.round((covered / scored) * SCORE_WEIGHTS.coverage);

  // 3) 禁区命中
  const violations = [];
  for (const c of cases) {
    const forbid = Array.isArray(c?.forbid) ? c.forbid : [];
    for (const term of forbid) {
      if (lower.includes(String(term).toLowerCase())) violations.push({ case: c.id ?? '?', term: String(term) });
    }
  }
  const forbid = Math.max(0, SCORE_WEIGHTS.forbid - violations.length * 10);

  // 4) metadata 预算
  const desc = descriptionOf(text);
  const overBody = Math.max(0, body.length - BODY_CHARS_SOFT);
  const descPenalty = desc.length > DESC_CHARS_SOFT ? 5 : 0;
  const bodyPenalty = overBody > 0 ? 5 : 0;
  const budget = Math.max(0, SCORE_WEIGHTS.budget - descPenalty - bodyPenalty);

  // 5) 改动幅度：大改不奖，重写要自己证明自己
  let scope = SCORE_WEIGHTS.scope;
  let ratio;
  if (previousText !== undefined) {
    ratio = changeRatio(previousText, text);
    scope = Math.round((1 - Math.min(1, ratio)) * SCORE_WEIGHTS.scope);
  }

  const score = Math.max(0, Math.min(100, structure + coverage + forbid + budget + scope));
  return {
    score,
    parts: { structure, coverage, forbid, budget, scope },
    detail: { missing, covered, scored, uncovered, violations, descChars: desc.length, bodyChars: body.length, changeRatio: ratio },
  };
}

/** 采纳闸门：只做 (a) 代理分时，代理分不许当「不退步」的担保。 */
export function adoptionVerdict({ current, proposal, realBacktest = false }) {
  const a = Number(current?.score ?? 0);
  const b = Number(proposal?.score ?? 0);
  if (b < a) return { adopt: false, reason: `代理分退步 ${a} → ${b}`, delta: b - a, safe: false };
  if (!realBacktest) {
    return { adopt: false, reason: `代理分 ${a} → ${b} 未退步，但没跑真回测，不足以保证效果不退步`, delta: b - a, safe: false };
  }
  return { adopt: true, reason: `真回测未退步，代理分 ${a} → ${b}`, delta: b - a, safe: true };
}
