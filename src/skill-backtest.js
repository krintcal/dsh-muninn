/**
 * B2(b) · 真回测引擎（要额度，默认关闭）。
 *
 * 语义：对每条用例，分别用「当前 SKILL.md」和「草案」各跑一次模型，
 * 再用该用例的 expect / forbid 关键词判分——判分是确定性字符串匹配，不再多调一次模型，
 * 所以成本是「用例数 × 2 次调用」，不是「用例数 × 3」。
 *
 * 这一层只做编排与判分，模型调用是注入进来的 `callModel({system, user})`。
 * 谁提供 callModel 谁负责额度；这里不认识任何 provider。
 */

export const BACKTEST_LIMITS = {
  /** 单次回测最多几条用例：再多就没人看结果，成本也没边 */
  maxCases: 20,
  /** 硬上限调用数：用例数 × 2 不许超过这个数 */
  maxCalls: 40,
};

/** 只报成本，不打电话。 */
export function estimateBacktest({ cases } = {}) {
  const list = Array.isArray(cases) ? cases.filter((c) => c && typeof c.prompt === 'string' && c.prompt.trim()) : [];
  const calls = list.length * 2;
  return {
    cases: list.length,
    calls,
    allowed: list.length > 0 && list.length <= BACKTEST_LIMITS.maxCases && calls <= BACKTEST_LIMITS.maxCalls,
    reason:
      list.length === 0
        ? '没有可用例，先给这个技能加几条'
        : list.length > BACKTEST_LIMITS.maxCases
          ? `用例 ${list.length} 条，超过单次上限 ${BACKTEST_LIMITS.maxCases} 条`
          : calls > BACKTEST_LIMITS.maxCalls
            ? `预计 ${calls} 次调用，超过单次上限 ${BACKTEST_LIMITS.maxCalls} 次`
            : '',
  };
}

/** 一条用例判分：expect 全中且 forbid 一个不中才算过。 */
export function judgeReply(caseItem, reply) {
  const text = String(reply ?? '').toLowerCase();
  const expect = Array.isArray(caseItem?.expect) ? caseItem.expect : [];
  const forbid = Array.isArray(caseItem?.forbid) ? caseItem.forbid : [];
  const missing = expect.filter((term) => !text.includes(String(term).toLowerCase()));
  const violated = forbid.filter((term) => text.includes(String(term).toLowerCase()));
  return {
    id: caseItem?.id ?? '',
    pass: missing.length === 0 && violated.length === 0,
    missing,
    violated,
  };
}

function tally(results) {
  const total = results.length;
  const passed = results.filter((r) => r.pass).length;
  return {
    total,
    passed,
    failed: total - passed,
    score: total === 0 ? 0 : Math.round((passed / total) * 100),
    results,
  };
}

/**
 * @param {{
 *   cases: any[],
 *   currentText: string,
 *   draftText: string,
 *   callModel: (input: { system: string, user: string, variant: 'current'|'draft', caseId: string }) => Promise<string>,
 *   onProgress?: (done: number, total: number) => void,
 *   signal?: AbortSignal,
 * }} input
 */
export async function runBacktest(input) {
  const cases = Array.isArray(input?.cases) ? input.cases : [];
  const callModel = input?.callModel;
  if (typeof callModel !== 'function') return { ok: false, error: '回测没有可用的模型通道' };

  const plan = estimateBacktest({ cases });
  if (!plan.allowed) return { ok: false, error: plan.reason, estimate: plan };

  const currentText = String(input?.currentText ?? '');
  const draftText = String(input?.draftText ?? '');
  if (!currentText.trim()) return { ok: false, error: '当前 SKILL.md 是空的，没法回测' };
  if (!draftText.trim()) return { ok: false, error: '草案是空的，没法回测' };

  const total = plan.calls;
  let done = 0;
  const bump = () => {
    done += 1;
    if (typeof input?.onProgress === 'function') input.onProgress(done, total);
  };

  const perCase = [];
  for (const caseItem of cases) {
    if (input?.signal?.aborted) return { ok: false, error: '已取消', calls: done, total };
    const prompt = String(caseItem.prompt ?? '');
    const currentReply = await callModel({ system: currentText, user: prompt, variant: 'current', caseId: caseItem.id });
    bump();
    // 取消要立刻停手：已经花了的那次算数，别再为草案多花一次。
    if (input?.signal?.aborted) return { ok: false, error: '已取消', calls: done, total };
    const draftReply = await callModel({ system: draftText, user: prompt, variant: 'draft', caseId: caseItem.id });
    bump();
    const before = judgeReply(caseItem, currentReply);
    const after = judgeReply(caseItem, draftReply);
    perCase.push({ id: caseItem.id, prompt, before, after });
  }

  const current = tally(perCase.map((item) => item.before));
  const draft = tally(perCase.map((item) => item.after));
  return {
    ok: true,
    calls: done,
    total,
    current,
    draft,
    delta: draft.score - current.score,
    /** 回测真的跑过了：这个标记是 B3 闸门放行自动采纳的唯一凭据。 */
    realBacktest: true,
    perCase,
  };
}
