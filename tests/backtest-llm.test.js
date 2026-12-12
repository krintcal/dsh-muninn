import assert from 'node:assert/strict';
import test from 'node:test';
import { EFFORTS, collectStreamText, createBacktestModel, describeBacktestModel, normalizeModels, normalizeProviders } from '../src/backtest-llm.js';

const fakeLlm = ({ models = [{ id: 'deepseek-flash', name: 'Flash' }], reply = 'ok' } = {}) => ({
  seen: [],
  listProviders: () => [{ id: 'deepseek', name: 'DeepSeek' }, 'qwen-token-plan-cn'],
  listModels: async (provider) => models.map((m) => ({ ...m, provider })),
  stream(options) {
    this.seen.push(options);
    return (async function* () {
      yield { type: 'delta', text: '答' };
      yield { type: 'delta', text: reply };
      yield { type: 'finish', reason: { kind: 'stop' } };
    })();
  },
});

test('normalizeProviders：字符串与对象都认，去重不做多余假设', () => {
  assert.deepEqual(normalizeProviders([{ id: 'a', name: 'A' }, 'b', { nope: 1 }]), [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'b' },
  ]);
  assert.deepEqual(normalizeProviders(null), []);
});

test('normalizeModels：没写强度档位就回落到全档', () => {
  const [m] = normalizeModels([{ id: 'm1', provider: 'p' }]);
  assert.deepEqual(m.efforts, EFFORTS);
  const [custom] = normalizeModels([{ id: 'm2', provider: 'p', reasoningEfforts: ['low', 'high'] }]);
  assert.deepEqual(custom.efforts, ['low', 'high']);
});

test('collectStreamText：认 text 也认 delta.text，无关 chunk 跳过', () => {
  assert.equal(collectStreamText([{ type: 'delta', text: 'a' }, { type: 'finish' }, { delta: { text: 'b' } }]), 'ab');
  assert.equal(collectStreamText(null), '');
});

test('createBacktestModel：没有 llm 服务就明说不可用，callModel 为 null', () => {
  const m = createBacktestModel(null);
  assert.equal(m.available, false);
  assert.equal(m.callModel, null);
  assert.match(m.reason, /llm/);
});

test('createBacktestModel：能列 provider / 模型', async () => {
  const m = createBacktestModel(fakeLlm(), { provider: 'deepseek', model: 'deepseek-flash' });
  assert.equal(m.available, true);
  assert.deepEqual(m.listProviders().map((p) => p.id), ['deepseek', 'qwen-token-plan-cn']);
  const models = await m.listModelsAsync('qwen-token-plan-cn');
  assert.equal(models[0].id, 'deepseek-flash');
});

test('createBacktestModel：调用时把 provider/model/强度与消息带给宿主', async () => {
  const llm = fakeLlm();
  const m = createBacktestModel(llm, { provider: 'deepseek', model: 'deepseek-flash', effort: 'high' });
  const text = await m.callModel({ system: '你是技能', user: '怎么派活' });
  assert.equal(text, '答ok');
  const req = llm.seen[0];
  assert.equal(req.provider, 'deepseek');
  assert.equal(req.model, 'deepseek-flash');
  assert.equal(req.reasoningEffort, 'high');
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.messages[0].content[0].text, '你是技能');
  assert.equal(req.messages[1].role, 'user');
});

test('createBacktestModel：非法强度不发，未选模型要报清楚的错', async () => {
  const llm = fakeLlm();
  await createBacktestModel(llm, { provider: 'deepseek', model: 'x', effort: 'turbo' }).callModel({ system: 's', user: 'u' });
  assert.equal('reasoningEffort' in llm.seen[0], false);

  const bare = createBacktestModel(llm, {});
  await assert.rejects(() => bare.callModel({ system: 's', user: 'u' }), /还没选/);
});

test('createBacktestModel：模型一个字没吐就报错，不当成空答案', async () => {
  const llm = { stream: () => (async function* () { yield { type: 'finish' }; })() };
  const m = createBacktestModel(llm, { provider: 'p', model: 'm' });
  await assert.rejects(() => m.callModel({ system: 's', user: 'u' }), /没有返回可见正文/);
});

test('describeBacktestModel：一次给出 provider / 模型 / 强度三层选项', async () => {
  const out = await describeBacktestModel(fakeLlm(), {});
  assert.equal(out.available, true);
  assert.equal(out.selectedProvider, 'deepseek');
  assert.equal(out.selectedModel, 'deepseek-flash');
  assert.deepEqual(out.efforts, EFFORTS);
  assert.equal(out.selectedEffort, 'off');
});

test('describeBacktestModel：没有 llm 服务时如实报不可用', async () => {
  const out = await describeBacktestModel(null, {});
  assert.equal(out.available, false);
  assert.deepEqual(out.providers, []);
});
