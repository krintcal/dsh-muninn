import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectStreamText,
  createBacktestModel,
  describeBacktestModel,
  normalizeEfforts,
  normalizeModels,
  normalizeProviders,
  streamFailure,
} from '../src/backtest-llm.js';

/**
 * 这些形状按 rc.5 宿主源码核对：
 * - listProviders → [{id,name}]；listModels → 无 efforts
 * - 档位在 resolveModelInfo().reasoning.efforts
 * - 正文 chunk 是 text-delta；reasoning-delta 不算答案
 * - 失败/取消是 finish chunk，不抛异常
 */
const fakeLlm = ({ chunks, models = [{ id: 'deepseek-chat', name: 'Chat', provider: 'deepseek' }], efforts } = {}) => {
  const seen = [];
  return {
    seen,
    listProviders: () => [{ id: 'deepseek', name: 'DeepSeek' }, { id: 'qwen-token-plan-cn', name: 'Qwen' }],
    listModels: async () => models,
    resolveModelInfo: async () => ({
      reasoning: efforts ?? { efforts: [{ id: 'off', name: 'Off' }, { id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }] },
    }),
    stream(options) {
      seen.push(options);
      const list = chunks ?? [{ type: 'text-delta', index: 0, text: '答' }, { type: 'finish', reason: { kind: 'stop' } }];
      return (async function* () { yield* list; })();
    },
  };
};

test('normalizeProviders：只认 id/name，脏项丢掉', () => {
  assert.deepEqual(normalizeProviders([{ id: 'a', name: 'A' }, { nope: 1 }, null]), [{ id: 'a', label: 'A' }]);
  assert.deepEqual(normalizeProviders(null), []);
});

test('normalizeModels：不再假造 efforts（listModels 里没有这个字段）', () => {
  const [m] = normalizeModels([{ id: 'm1', name: 'M', provider: 'p' }]);
  assert.equal(m.id, 'm1');
  assert.equal('efforts' in m, false, '档位必须来自 resolveModelInfo，不能在这里编');
});

test('normalizeEfforts：从 reasoning.efforts 取，空则回落 off', () => {
  assert.deepEqual(normalizeEfforts({ efforts: [{ id: 'off', name: 'Off' }, { id: 'max', name: 'Max' }] }), [
    { id: 'off', label: 'Off' },
    { id: 'max', label: 'Max' },
  ]);
  assert.deepEqual(normalizeEfforts(undefined), [{ id: 'off', label: 'off' }]);
  assert.deepEqual(normalizeEfforts({ efforts: [] }), [{ id: 'off', label: 'off' }]);
});

test('collectStreamText：只收 text-delta，思考过程不算答案', () => {
  const text = collectStreamText([
    { type: 'reasoning-delta', index: 0, text: '我在想 opencode --dir' },
    { type: 'text-delta', index: 1, text: '答案' },
    { type: 'finish', reason: { kind: 'stop' } },
  ]);
  assert.equal(text, '答案', 'reasoning 混进来会让关键词判分虚高');
});

test('collectStreamText：不认旧的 delta / delta.text 形状（那是我先前猜错的）', () => {
  assert.equal(collectStreamText([{ type: 'delta', text: 'x' }, { delta: { text: 'y' } }]), '');
});

test('streamFailure：error / aborted 都要认出来', () => {
  assert.equal(streamFailure([{ type: 'finish', reason: { kind: 'stop' } }]), null);
  const err = streamFailure([{ type: 'finish', reason: { kind: 'error', failure: { code: 'QUOTA_EXCEEDED', message: '额度用尽' } } }]);
  assert.equal(err.kind, 'error');
  assert.match(err.message, /额度用尽/);
  assert.equal(streamFailure([{ type: 'finish', reason: { kind: 'aborted' } }]).kind, 'aborted');
});

test('createBacktestModel：没有 llm 服务就明说不可用', () => {
  const m = createBacktestModel(null);
  assert.equal(m.available, false);
  assert.equal(m.callModel, null);
});

test('createBacktestModel：请求带 provider/model/messages，消息有 id 与 source', async () => {
  const llm = fakeLlm();
  const m = createBacktestModel(llm, { provider: 'deepseek', model: 'deepseek-chat', effort: 'high' });
  assert.equal(await m.callModel({ system: '你是技能', user: '怎么派活' }), '答');
  const req = llm.seen[0];
  assert.equal(req.provider, 'deepseek');
  assert.equal(req.model, 'deepseek-chat');
  assert.equal(req.reasoningEffort, 'high');
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.messages[0].source.kind, 'system-prompt');
  assert.equal(typeof req.messages[0].id, 'string');
  assert.ok(req.messages[0].id.length > 0, 'DeepSeek 适配器读 message.source，消息要像宿主造的那样');
  assert.equal(req.messages[1].role, 'user');
});

test('createBacktestModel：未选强度就不发 reasoningEffort（交给适配器默认）', async () => {
  const llm = fakeLlm();
  await createBacktestModel(llm, { provider: 'p', model: 'm' }).callModel({ system: 's', user: 'u' });
  assert.equal('reasoningEffort' in llm.seen[0], false);
});

test('createBacktestModel：调用失败要抛错，不能当成空答案静默通过', async () => {
  const llm = fakeLlm({ chunks: [{ type: 'finish', reason: { kind: 'error', failure: { message: '401 InvalidApiKey' } } }] });
  const m = createBacktestModel(llm, { provider: 'p', model: 'm' });
  await assert.rejects(() => m.callModel({ system: 's', user: 'u' }), /401 InvalidApiKey/);
});

test('createBacktestModel：取消也要报出来', async () => {
  const llm = fakeLlm({ chunks: [{ type: 'finish', reason: { kind: 'aborted' } }] });
  const m = createBacktestModel(llm, { provider: 'p', model: 'm' });
  await assert.rejects(() => m.callModel({ system: 's', user: 'u' }), /取消/);
});

test('createBacktestModel：只有思考没有正文 → 报错', async () => {
  const llm = fakeLlm({ chunks: [{ type: 'reasoning-delta', text: '想了想' }, { type: 'finish', reason: { kind: 'stop' } }] });
  const m = createBacktestModel(llm, { provider: 'p', model: 'm' });
  await assert.rejects(() => m.callModel({ system: 's', user: 'u' }), /没有返回可见正文/);
});

test('createBacktestModel：未选模型报清楚的错，且不调用', async () => {
  const llm = fakeLlm();
  await assert.rejects(() => createBacktestModel(llm, {}).callModel({ system: 's', user: 'u' }), /还没选/);
  assert.equal(llm.seen.length, 0);
});

test('describeBacktestModel：三层选项齐全，档位来自 exact-model 元信息', async () => {
  const out = await describeBacktestModel(fakeLlm(), {});
  assert.equal(out.available, true);
  assert.equal(out.selectedProvider, 'deepseek');
  assert.equal(out.selectedModel, 'deepseek-chat');
  assert.deepEqual(out.efforts.map((e) => e.id), ['off', 'low', 'high', 'max']);
  assert.equal(out.selectedEffort, 'off');
});

test('describeBacktestModel：thinking 被禁的模型只给 off', async () => {
  const out = await describeBacktestModel(fakeLlm({ efforts: { efforts: [{ id: 'off', name: 'Off' }] } }), { effort: 'high' });
  assert.deepEqual(out.efforts.map((e) => e.id), ['off']);
  assert.equal(out.selectedEffort, 'off', '选了不支持的档位要回落到可用项');
});

test('describeBacktestModel：没有 llm 服务时如实报不可用', async () => {
  const out = await describeBacktestModel(null, {});
  assert.equal(out.available, false);
  assert.deepEqual(out.providers, []);
  assert.deepEqual(out.efforts, []);
});

test('describeBacktestModel：跳过没有模型的 provider（未配 key 的目录是空的）', async () => {
  const llm = {
    listProviders: () => [{ id: 'empty-one', name: 'Empty' }, { id: 'real-one', name: 'Real' }],
    listModels: async (p) => (p === 'real-one' ? [{ id: 'm1', name: 'M1', provider: p }] : []),
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'off', name: 'Off' }] } }),
    stream: () => (async function* () {})(),
  };
  const out = await describeBacktestModel(llm, {});
  assert.equal(out.selectedProvider, 'real-one', '不能盲取第一个 provider');
  assert.equal(out.selectedModel, 'm1');
  assert.deepEqual(out.providers.map((p) => p.modelCount), [0, 1], '要把每个 provider 的模型数报出来便于诊断');
});

test('describeBacktestModel：显式指定的 provider 优先，即使它是空的', async () => {
  const llm = {
    listProviders: () => [{ id: 'empty-one', name: 'Empty' }, { id: 'real-one', name: 'Real' }],
    listModels: async (p) => (p === 'real-one' ? [{ id: 'm1', name: 'M1', provider: p }] : []),
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'off', name: 'Off' }] } }),
    stream: () => (async function* () {})(),
  };
  const out = await describeBacktestModel(llm, { provider: 'empty-one' });
  assert.equal(out.selectedProvider, 'empty-one', '用户选了就尊重，不偷偷换掉');
  assert.deepEqual(out.models, []);
});
