import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { CASE_LIMITS, assertSkillName, createSkillCases, parseCases, serializeCases } from '../src/skill-cases.js';
import { adoptionVerdict, changeRatio, scoreSkill } from '../src/skill-score.js';

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-cases-'));
}

function makeSkill(root, name, text = '# x\n') {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), text, 'utf8');
  return dir;
}

/* ------------------------------- B1 用例集 ------------------------------- */

test('assertSkillName 拒绝路径穿越与空名', () => {
  assert.equal(assertSkillName('opencode'), 'opencode');
  assert.equal(assertSkillName('my-skill-2'), 'my-skill-2');
  for (const bad of ['', '  ', '../etc', 'a/b', 'a\\b', '..', '.hidden']) {
    assert.throws(() => assertSkillName(bad), /invalid skill name|required/, `应拒绝 ${JSON.stringify(bad)}`);
  }
});

test('addCase/list/remove 往返，写进技能目录下的 cases.jsonl', () => {
  const root = tempRoot();
  makeSkill(root, 'demo');
  const cases = createSkillCases({ root });

  const added = cases.add('demo', { prompt: '怎么派活给 opencode', expect: ['opencode', '--dir'], forbid: ['sudo'] });
  assert.equal(added.success, true);
  assert.equal(added.case.source, 'manual', '未给 source 时默认 manual');
  assert.match(added.case.id, /^[0-9a-f]{8}$/);

  const file = path.join(root, 'demo', 'cases.jsonl');
  assert.equal(fs.existsSync(file), true, '用例要落在技能目录里，跟着技能搬');

  const list = cases.list('demo');
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].expect, ['opencode', '--dir']);

  const removed = cases.remove('demo', added.case.id);
  assert.equal(removed.success, true);
  assert.deepEqual(cases.list('demo'), []);
});

test('addCase 缺 prompt、超长 prompt、技能不存在都拒绝', () => {
  const root = tempRoot();
  makeSkill(root, 'demo');
  const cases = createSkillCases({ root });
  assert.equal(cases.add('demo', {}).success, false);
  assert.equal(cases.add('demo', { prompt: 'x'.repeat(CASE_LIMITS.promptChars + 1) }).success, false);
  assert.equal(cases.add('ghost', { prompt: 'hi' }).success, false, '技能不存在不该凭空建目录');
  assert.equal(fs.existsSync(path.join(root, 'ghost')), false);
});

test('addCase 拒绝穿越技能名', () => {
  const root = tempRoot();
  const cases = createSkillCases({ root });
  assert.throws(() => cases.add('../../evil', { prompt: 'hi' }), /invalid skill name/);
});

test('用例上限生效', () => {
  const root = tempRoot();
  makeSkill(root, 'demo');
  const cases = createSkillCases({ root });
  const items = Array.from({ length: CASE_LIMITS.perSkill }, (_, i) => ({
    id: `id${i}`, prompt: `p${i}`, expect: [], forbid: [], source: 'manual', ts: '',
  }));
  fs.writeFileSync(path.join(root, 'demo', 'cases.jsonl'), serializeCases(items), 'utf8');
  const over = cases.add('demo', { prompt: 'one more' });
  assert.equal(over.success, false);
  assert.match(over.error, /最多/);
});

test('损坏的 jsonl 容错：坏行跳过，好行照读', () => {
  const root = tempRoot();
  makeSkill(root, 'demo');
  fs.writeFileSync(
    path.join(root, 'demo', 'cases.jsonl'),
    [
      JSON.stringify({ id: 'ok1', prompt: 'good', expect: ['a'], forbid: [], source: 'manual', ts: '' }),
      '{ this is not json',
      '',
      JSON.stringify({ id: 'ok2', prompt: 'also', expect: 'single-string', source: 'bogus' }),
      JSON.stringify({ prompt: 'no id so skipped' }),
    ].join('\n'),
    'utf8',
  );
  const list = parseCases(fs.readFileSync(path.join(root, 'demo', 'cases.jsonl'), 'utf8'));
  assert.equal(list.length, 2);
  assert.deepEqual(list[1].expect, ['single-string'], '字符串 expect 归一化成数组');
  assert.equal(list[1].source, 'manual', '未知 source 回落到 manual');
});

test('list 在文件不存在/目录不存在时返回空数组而不是抛', () => {
  const cases = createSkillCases({ root: path.join(tempRoot(), 'nope') });
  assert.deepEqual(cases.list('demo'), []);
});

test('totals 统计有用例的技能数与总条数', () => {
  const root = tempRoot();
  makeSkill(root, 'a');
  makeSkill(root, 'b');
  makeSkill(root, 'c');
  const cases = createSkillCases({ root });
  cases.add('a', { prompt: 'x' });
  cases.add('a', { prompt: 'y' });
  cases.add('b', { prompt: 'z' });
  assert.deepEqual(cases.totals(['a', 'b', 'c']), { skills: 2, cases: 3 });
});

/* ------------------------------ B2(a) 代理分 ------------------------------ */

const GOOD_SKILL = `---
name: demo
description: 一句话说明
---
# demo

## 步骤
1. 用 opencode --dir 限定目录

## 验收
- 跑一次 node --test

## 边界
- 不要 sudo
`;

test('scoreSkill：结构齐全的技能拿到结构满分', () => {
  const out = scoreSkill({ text: GOOD_SKILL, cases: [] });
  assert.equal(out.parts.structure, 25);
  assert.deepEqual(out.detail.missing, []);
});

test('scoreSkill：缺验收和边界要扣分并点出来', () => {
  const out = scoreSkill({ text: '---\nname: x\ndescription: y\n---\n# x\n\n## 步骤\n1. do\n', cases: [] });
  assert.equal(out.parts.structure, 8);
  assert.deepEqual(out.detail.missing.sort(), ['验收', '边界'].sort());
});

test('scoreSkill：expect 全中才算覆盖，只中一半不算', () => {
  const cases = [
    { id: 'c1', expect: ['opencode', '--dir'] },
    { id: 'c2', expect: ['opencode', 'kubernetes'] },
  ];
  const out = scoreSkill({ text: GOOD_SKILL, cases });
  assert.equal(out.detail.covered, 1);
  assert.deepEqual(out.detail.uncovered, ['c2']);
  assert.equal(out.parts.coverage, 18, '覆盖 1/2 × 35 ≈ 18');
});

test('scoreSkill：没有 expect 的用例不计入覆盖率分母', () => {
  const out = scoreSkill({ text: GOOD_SKILL, cases: [{ id: 'c1', expect: [] }] });
  assert.equal(out.parts.coverage, 0);
  assert.equal(out.detail.scored, 0);
});

test('scoreSkill：踩禁区按条扣分，扣到 0 为止', () => {
  const one = scoreSkill({ text: GOOD_SKILL, cases: [{ id: 'c1', expect: [], forbid: ['sudo'] }] });
  assert.equal(one.parts.forbid, 10);
  assert.equal(one.detail.violations.length, 1);
  const many = scoreSkill({
    text: GOOD_SKILL,
    cases: [{ id: 'c1', forbid: ['sudo'] }, { id: 'c2', forbid: ['opencode'] }, { id: 'c3', forbid: ['验收'] }],
  });
  assert.equal(many.parts.forbid, 0);
});

test('scoreSkill：description 超 60 字与正文超 12000 字各扣 5', () => {
  const longDesc = `---\nname: x\ndescription: ${'d'.repeat(61)}\n---\n## 步骤\n## 验收\n## 边界\n`;
  const out = scoreSkill({ text: longDesc, cases: [] });
  assert.equal(out.parts.budget, 5, '只扣 description 那 5 分');
  assert.equal(out.detail.descChars, 61);
});

test('scoreSkill：给 previousText 时奖励「改动别太猛」，重写拿不到分', () => {
  const same = scoreSkill({ text: GOOD_SKILL, cases: [], previousText: GOOD_SKILL });
  assert.equal(same.detail.changeRatio, 0);
  assert.equal(same.parts.scope, 10);
  const rewritten = scoreSkill({ text: GOOD_SKILL, cases: [], previousText: 'totally\ndifferent\nlines\nhere\nand more' });
  assert.ok(rewritten.detail.changeRatio > 0.5);
  assert.ok(rewritten.parts.scope < 5);
});

test('scoreSkill：同一份文本两次打分完全一致（确定性）', () => {
  const cases = [{ id: 'c1', expect: ['opencode'] }];
  assert.deepEqual(scoreSkill({ text: GOOD_SKILL, cases }), scoreSkill({ text: GOOD_SKILL, cases }));
});

test('scoreSkill：总分永远落在 0–100', () => {
  for (const text of ['', 'x', GOOD_SKILL, '---\n---\n' + 'y'.repeat(20000)]) {
    const out = scoreSkill({ text, cases: [] });
    assert.ok(out.score >= 0 && out.score <= 100, `越界：${out.score}`);
  }
});

test('changeRatio：相同为 0，完全无关为 1', () => {
  assert.equal(changeRatio('a\nb', 'a\nb'), 0);
  assert.equal(changeRatio('a\nb', 'c\nd'), 1);
});

/* -------------------------------- B3 闸门 -------------------------------- */

test('adoptionVerdict：代理分退步直接拒', () => {
  const v = adoptionVerdict({ current: { score: 80 }, proposal: { score: 70 }, realBacktest: true });
  assert.equal(v.adopt, false);
  assert.match(v.reason, /退步/);
});

test('adoptionVerdict：只有代理分、没跑真回测 —— 不退步也不许自动采纳', () => {
  const v = adoptionVerdict({ current: { score: 60 }, proposal: { score: 90 } });
  assert.equal(v.adopt, false);
  assert.equal(v.safe, false);
  assert.match(v.reason, /没跑真回测/);
});

test('adoptionVerdict：真回测未退步才放行', () => {
  const v = adoptionVerdict({ current: { score: 60 }, proposal: { score: 90 }, realBacktest: true });
  assert.equal(v.adopt, true);
  assert.equal(v.safe, true);
  assert.equal(v.delta, 30);
});

/* ---------------------------- API 串起来（B1+B2） ---------------------------- */

async function apiWith(root, text = GOOD_SKILL, { backtestEnabled = true } = {}) {
  const { createWebApi } = await import('../src/web.js');
  const cases = createSkillCases({ root });
  const settings = { get: () => ({ backtestEnabled }) };
  const library = {
    read: (name) => (fs.existsSync(path.join(root, name, 'SKILL.md'))
      ? { name, text: fs.readFileSync(path.join(root, name, 'SKILL.md'), 'utf8'), path: path.join(root, name, 'SKILL.md') }
      : null),
    listHistory: () => [],
  };
  return { api: createWebApi({ library, skillCases: cases, settings }), cases };
}

test('skillAction read 顺手带回 cases 与代理分', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: '怎么派活', expect: ['opencode'] });

  const out = await api.skillAction({ action: 'read', name: 'demo' });
  assert.equal(out.ok, true);
  assert.equal(out.cases.length, 1);
  assert.equal(typeof out.score, 'number');
  assert.ok(out.score > 0);
});

test('skillAction case_add / case_remove 走同一套校验', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api } = await apiWith(root);

  const added = await api.skillAction({ action: 'case_add', name: 'demo', case: { prompt: 'P', expect: ['opencode'] } });
  assert.equal(added.ok, true);
  assert.equal(added.cases.length, 1);
  const id = added.case.id;

  const removed = await api.skillAction({ action: 'case_remove', name: 'demo', id });
  assert.equal(removed.ok, true);
  assert.equal(removed.cases.length, 0);

  const bad = await api.skillAction({ action: 'case_add', name: 'demo', case: {} });
  assert.equal(bad.ok, false);
});

test('skillAction case_add 对穿越技能名回 ok:false 而不是抛出去', async () => {
  const root = tempRoot();
  const { api } = await apiWith(root);
  const out = await api.skillAction({ action: 'case_add', name: '../evil', case: { prompt: 'P' } });
  assert.equal(out.ok, false);
  assert.match(out.error, /invalid skill name/);
});

test('skillAction score：不带草案只评当前分；带草案额外给 verdict', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: 'P', expect: ['opencode'] });

  const base = await api.skillAction({ action: 'score', name: 'demo' });
  assert.equal(base.ok, true);
  assert.equal(base.current.score > 0, true);
  assert.equal(base.proposal, undefined);
  assert.equal(base.proxyOnly, true);

  const withDraft = await api.skillAction({ action: 'score', name: 'demo', text: '# 只有正文\n' });
  assert.equal(withDraft.ok, true);
  assert.ok(withDraft.proposal.score < withDraft.current.score);
  assert.equal(withDraft.verdict.adopt, false, '代理分退步必须拒');
});

test('skillAction 在 library 缺省时仍报 skills are disabled', async () => {
  const { createWebApi } = await import('../src/web.js');
  const out = await createWebApi({}).skillAction({ action: 'case_list', name: 'demo' });
  assert.equal(out.ok, false);
  assert.match(out.error, /disabled/);
});

/* ------------------------ 客户端用例区接线（静态断言） ------------------------ */

test('client.js 的用例区把增删接到 skillAction 上', () => {
  const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  for (const action of ['case_add', 'case_remove']) {
    assert.ok(client.includes(`"${action}"`), `client.js 应发 ${action}`);
  }
  assert.ok(client.includes('Array.isArray(res.cases)'), '读技能时要把 cases 带进内容缓存');
  assert.ok(client.includes('API.skills'), '用例操作走 /skills 路由，不新开路由');
  assert.ok(client.includes('runSkillCase'), '需要统一的用例 action 包装');
  assert.ok(/代理分[\s\S]{0,40}不代表真实效果/.test(client), '界面上必须标明代理分不是真实效果分');
});

/* ----------------------------- B2(b) 真回测引擎 ----------------------------- */

const { BACKTEST_LIMITS, estimateBacktest, judgeReply, runBacktest } = await import('../src/skill-backtest.js');

const mkCase = (id, prompt, expect = ['opencode'], forbid = []) => ({ id, prompt, expect, forbid });

test('estimateBacktest：成本是 用例数 × 2，超限要说明原因', () => {
  assert.deepEqual(estimateBacktest({ cases: [mkCase('a', 'p'), mkCase('b', 'q')] }), {
    cases: 2, calls: 4, allowed: true, reason: '',
  });
  assert.equal(estimateBacktest({ cases: [] }).allowed, false);
  const tooMany = estimateBacktest({ cases: Array.from({ length: BACKTEST_LIMITS.maxCases + 1 }, (_, i) => mkCase(`c${i}`, 'p')) });
  assert.equal(tooMany.allowed, false);
  assert.match(tooMany.reason, /超过单次上限/);
});

test('estimateBacktest：空 prompt 的用例不计成本', () => {
  const out = estimateBacktest({ cases: [mkCase('a', 'p'), mkCase('b', '   ')] });
  assert.equal(out.cases, 1);
  assert.equal(out.calls, 2);
});

test('judgeReply：expect 全中且 forbid 不中才算过', () => {
  assert.equal(judgeReply(mkCase('a', 'p', ['--dir', 'opencode']), '用 opencode --dir 干活').pass, true);
  const miss = judgeReply(mkCase('a', 'p', ['--dir', 'kubernetes']), '用 opencode --dir');
  assert.equal(miss.pass, false);
  assert.deepEqual(miss.missing, ['kubernetes']);
  const bad = judgeReply(mkCase('a', 'p', [], ['sudo']), '跑 sudo 吧');
  assert.equal(bad.pass, false);
  assert.deepEqual(bad.violated, ['sudo']);
});

test('judgeReply：大小写不敏感', () => {
  assert.equal(judgeReply(mkCase('a', 'p', ['OpenCode']), 'opencode 好用').pass, true);
});

test('runBacktest：每条用例两个变体各调一次，汇总当前/草案分与 delta', async () => {
  const calls = [];
  const callModel = async ({ system, user, variant }) => {
    calls.push({ variant, user });
    // 草案写得好→回答里带关键词；当前版本漏词
    return variant === 'draft' ? 'opencode --dir 走起' : '就那么干吧';
  };
  const out = await runBacktest({
    cases: [mkCase('a', '怎么派活', ['opencode', '--dir']), mkCase('b', '再问一次', ['opencode'])],
    currentText: '# 当前\n旧内容',
    draftText: '# 草案\n新内容',
    callModel,
  });
  assert.equal(out.ok, true);
  assert.equal(out.calls, 4);
  assert.equal(calls.length, 4);
  assert.deepEqual(calls.map((c) => c.variant), ['current', 'draft', 'current', 'draft'], '先当前后草案，逐条推进');
  assert.equal(out.current.score, 0);
  assert.equal(out.draft.score, 100);
  assert.equal(out.delta, 100);
  assert.equal(out.realBacktest, true, '真跑过才有这个凭据');
});

test('runBacktest：没有模型通道 / 空文本 / 超限，一律不调模型', async () => {
  let touched = 0;
  const spy = async () => { touched += 1; return ''; };
  assert.equal((await runBacktest({ cases: [mkCase('a', 'p')], currentText: 'x', draftText: 'y' })).ok, false);
  assert.equal((await runBacktest({ cases: [mkCase('a', 'p')], currentText: '', draftText: 'y', callModel: spy })).ok, false);
  assert.equal((await runBacktest({ cases: [mkCase('a', 'p')], currentText: 'x', draftText: '', callModel: spy })).ok, false);
  const many = Array.from({ length: BACKTEST_LIMITS.maxCases + 1 }, (_, i) => mkCase(`c${i}`, 'p'));
  assert.equal((await runBacktest({ cases: many, currentText: 'x', draftText: 'y', callModel: spy })).ok, false);
  assert.equal(touched, 0, '任何前置校验失败都不许消耗额度');
});

test('runBacktest：进度回调拿到 (done,total)，中途取消会停下', async () => {
  const seen = [];
  const controller = new AbortController();
  let n = 0;
  const out = await runBacktest({
    cases: [mkCase('a', 'p', ['k']), mkCase('b', 'q', ['k'])],
    currentText: 'x',
    draftText: 'y',
    signal: controller.signal,
    onProgress: (done, total) => { seen.push([done, total]); if (done === 1) controller.abort(); },
    callModel: async () => { n += 1; return 'k'; },
  });
  assert.equal(out.ok, false);
  assert.match(out.error, /取消/);
  assert.equal(n, 1, '取消后不该继续调用');
  assert.deepEqual(seen[0], [1, 4]);
});

/* -------------------------- B2(b) 的 API 闸门 -------------------------- */

test('backtest 不带 confirm：只报「本次约 N 次调用」，一次模型都不调', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  let calls = 0;
  const backtester = async () => { calls += 1; return { ok: true }; };
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: 'p1', expect: ['opencode'] });
  cases.add('demo', { prompt: 'p2', expect: ['--dir'] });

  const out = await api.skillAction({ action: 'backtest', name: 'demo', text: GOOD_SKILL });
  assert.equal(out.ok, true);
  assert.equal(out.needsConfirm, true);
  assert.equal(out.estimate.calls, 4);
  assert.equal(calls, 0, '没确认就不许调模型');
});

test('backtest 带 confirm 但宿主没配模型通道：明确报错，也不调模型', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: 'p1', expect: ['opencode'] });
  const out = await api.skillAction({ action: 'backtest', name: 'demo', text: GOOD_SKILL, confirm: true });
  assert.equal(out.ok, false);
  assert.match(out.error, /还没接上/);
});

test('backtest 配上通道才真跑，并把 estimate 与结果一起回', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: 'p1', expect: ['opencode'] });

  const seen = [];
  const { createWebApi } = await import('../src/web.js');
  const library = {
    read: (n) => ({ name: n, text: fs.readFileSync(path.join(root, n, 'SKILL.md'), 'utf8'), path: '' }),
    listHistory: () => [],
  };
  const backtester = async (input) => {
    seen.push(input);
    return { ok: true, calls: 2, current: { score: 0 }, draft: { score: 100 }, delta: 100, realBacktest: true };
  };
  const api2 = createWebApi({ library, skillCases: cases, backtester, settings: { get: () => ({ backtestEnabled: true }) } });

  const out = await api2.skillAction({ action: 'backtest', name: 'demo', text: GOOD_SKILL, confirm: true });
  assert.equal(out.ok, true);
  assert.equal(out.delta, 100);
  assert.equal(seen.length, 1, '只跑一次');
  assert.equal(seen[0].estimate.calls, 2);
  assert.equal(seen[0].cases.length, 1);
});

test('backtest 缺少草案时拒跑', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  const { api, cases } = await apiWith(root);
  cases.add('demo', { prompt: 'p1' });
  const out = await api.skillAction({ action: 'backtest', name: 'demo', text: '   ', confirm: true });
  assert.equal(out.ok, false);
  assert.match(out.error, /草案是空的/);
});

test('backtest 总开关默认关：带了 confirm 也不许真跑', async () => {
  const root = tempRoot();
  makeSkill(root, 'demo', GOOD_SKILL);
  let calls = 0;
  const { createWebApi } = await import('../src/web.js');
  const cases = createSkillCases({ root });
  cases.add('demo', { prompt: 'p1', expect: ['opencode'] });
  const library = {
    read: (n) => ({ name: n, text: fs.readFileSync(path.join(root, n, 'SKILL.md'), 'utf8'), path: '' }),
    listHistory: () => [],
  };
  const api = createWebApi({
    library,
    skillCases: cases,
    settings: { get: () => ({ backtestEnabled: false }) },
    backtester: async () => { calls += 1; return { ok: true }; },
  });
  const out = await api.skillAction({ action: 'backtest', name: 'demo', text: GOOD_SKILL, confirm: true });
  assert.equal(out.ok, false);
  assert.match(out.error, /开关还没打开/);
  assert.equal(calls, 0, '开关关着就一次都不许调');
});

test('backtest_options：llm 在但目录全空 → ok:true + warning，不是笼统的不可用', async () => {
  const { createWebApi } = await import('../src/web.js');
  const api = createWebApi({
    backtestOptions: async () => ({
      available: true,
      providers: [{ id: 'p1', label: 'P1', modelCount: 0 }, { id: 'p2', label: 'P2', modelCount: 0 }],
      models: [],
      efforts: [],
    }),
  });
  const out = await api.skillAction({ action: 'backtest_options' });
  assert.equal(out.ok, true);
  assert.match(out.warning, /模型目录都是空的/);
  assert.match(out.warning, /API key/);
});

test('backtest_options：有模型时不带 warning', async () => {
  const { createWebApi } = await import('../src/web.js');
  const api = createWebApi({
    backtestOptions: async () => ({
      available: true,
      providers: [{ id: 'p1', label: 'P1', modelCount: 2 }],
      models: [{ id: 'm1', name: 'M1' }],
      efforts: [{ id: 'off', label: 'Off' }],
    }),
  });
  const out = await api.skillAction({ action: 'backtest_options' });
  assert.equal(out.ok, true);
  assert.equal(out.warning, undefined);
});

test('backtest_options：真的没有 llm 服务才报 ok:false', async () => {
  const { createWebApi } = await import('../src/web.js');
  const api = createWebApi({ backtestOptions: async () => ({ available: false, reason: '宿主没有可用的 llm 服务' }) });
  const out = await api.skillAction({ action: 'backtest_options' });
  assert.equal(out.ok, false);
  assert.match(out.error, /llm/);
});
