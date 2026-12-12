/**
 * B2(b) 的模型通道：接宿主已有的 `llm` 服务，插件自己不存任何凭据。
 *
 * 为什么走 llm 服务而不是直连 provider HTTP：
 * 你已经配好的 provider / key / 模型清单都在宿主里，插件再存一份 key 等于多一份泄漏面。
 *
 * ⚠️ 形状全部按 rc.5 宿主源码核对过（不是猜的）：
 * - `listProviders()` → [{ id, name }]（dsh-llm/lib/index.js:2014）
 * - `listModels(provider)` → [{ provider, id, name, description?, inputModalities?, badge? }]
 *   **不含强度档位**（同文件 2192）。档位在 `resolveModelInfo(provider, model)` 的
 *   `reasoning.efforts = [{ id, name, description? }]` 里（同文件 2225+）。
 * - `stream(options)` 产出 chunk：正文是 `{ type:'text-delta', index, text }`，
 *   思考是 `reasoning-delta`（**不能算进答案**），结束是 `{ type:'finish', reason }`。
 *   失败/取消也是 finish chunk（reason.kind = 'error' | 'aborted'），不抛异常——
 *   所以必须显式检查，否则会把「调用失败」当成「模型答了空字符串」。
 * - 消息用 createMessage 造，带 id 与 source；DeepSeek 适配器会读 message.source.kind。
 */
import { randomUUID } from 'node:crypto';

/** 兜底档位：只在拿不到模型元信息时用。真实档位一律以 resolveModelInfo 为准。 */
export const FALLBACK_EFFORTS = ['off'];

function asId(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value.id === 'string') return value.id;
  return '';
}

/** listProviders() → [{ id, label }]。 */
export function normalizeProviders(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((item) => {
      const id = asId(item);
      if (!id) return null;
      return { id, label: String(item?.name || item?.label || id) };
    })
    .filter(Boolean);
}

/** listModels(provider) → [{ id, name, description }]。注意这里没有 efforts。 */
export function normalizeModels(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((item) => {
      const id = asId(item);
      if (!id) return null;
      return {
        id,
        name: String(item?.name || id),
        description: typeof item?.description === 'string' ? item.description : '',
      };
    })
    .filter(Boolean);
}

/** resolveModelInfo(...).reasoning.efforts → [{ id, label }]。 */
export function normalizeEfforts(reasoning) {
  const list = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
  const out = list
    .map((item) => {
      const id = asId(item);
      if (!id) return null;
      return { id, label: String(item?.name || id) };
    })
    .filter(Boolean);
  return out.length ? out : FALLBACK_EFFORTS.map((id) => ({ id, label: id }));
}

/**
 * 从流式 chunk 收集**可见正文**。
 * 只认 text-delta；reasoning-delta 是思考过程，混进答案会让关键词判分虚高。
 */
export function collectStreamText(chunks) {
  let out = '';
  for (const chunk of Array.isArray(chunks) ? chunks : []) {
    if (!chunk || typeof chunk !== 'object') continue;
    if (chunk.type === 'text-delta' && typeof chunk.text === 'string') out += chunk.text;
  }
  return out;
}

/** 找出终止 chunk 里的失败/取消。没有就返回 null。 */
export function streamFailure(chunks) {
  for (const chunk of Array.isArray(chunks) ? chunks : []) {
    if (chunk?.type !== 'finish') continue;
    const kind = chunk.reason?.kind;
    if (kind === 'error' || kind === 'aborted') {
      const failure = chunk.reason?.failure;
      const detail = failure?.message || failure?.code || kind;
      return { kind, message: String(detail) };
    }
  }
  return null;
}

/** 造一条带 id 与 source 的消息（对齐宿主 createMessage 的最小形状）。 */
function message(role, text, source) {
  return {
    id: randomUUID(),
    role,
    content: text.length === 0 ? [] : [{ type: 'text', text }],
    source,
  };
}

/**
 * @param {object} llm 宿主的 llm 服务（可空）
 * @param {{ provider?: string, model?: string, effort?: string }} select
 */
export function createBacktestModel(llm, select = {}) {
  if (!llm || typeof llm.stream !== 'function') {
    return {
      available: false,
      reason: '宿主没有可用的 llm 服务',
      listProviders: () => [],
      listModelsAsync: async () => [],
      listEffortsAsync: async () => [],
      callModel: null,
    };
  }

  const provider = typeof select.provider === 'string' ? select.provider : '';
  const model = typeof select.model === 'string' ? select.model : '';
  const effort = typeof select.effort === 'string' ? select.effort : '';

  const listProviders = () => {
    try {
      return normalizeProviders(typeof llm.listProviders === 'function' ? llm.listProviders() : []);
    } catch {
      return [];
    }
  };

  async function listModelsAsync(target) {
    const id = typeof target === 'string' && target ? target : provider;
    if (!id || typeof llm.listModels !== 'function') return [];
    try {
      return normalizeModels(await llm.listModels(id));
    } catch {
      return [];
    }
  }

  /** 档位只能从 exact-model 元信息拿；listModels 里没有。 */
  async function listEffortsAsync(targetProvider, targetModel) {
    const p = targetProvider || provider;
    const m = targetModel || model;
    if (!p || !m || typeof llm.resolveModelInfo !== 'function') {
      return FALLBACK_EFFORTS.map((id) => ({ id, label: id }));
    }
    try {
      const info = await llm.resolveModelInfo(p, m);
      return normalizeEfforts(info?.reasoning);
    } catch {
      return FALLBACK_EFFORTS.map((id) => ({ id, label: id }));
    }
  }

  const callModel = async ({ system, user, signal } = {}) => {
    if (!provider || !model) throw new Error('回测模型还没选（provider / model 为空）');
    const request = {
      provider,
      model,
      messages: [
        message('system', String(system ?? ''), { kind: 'system-prompt' }),
        message('user', String(user ?? ''), { kind: 'user-input' }),
      ],
      // 空串表示「用适配器默认」，不要硬塞一个档位进去。
      ...(effort ? { reasoningEffort: effort } : {}),
      ...(signal ? { signal } : {}),
    };
    const stream = llm.stream(request);
    if (!stream || typeof stream[Symbol.asyncIterator] !== 'function') {
      throw new Error('llm.stream 没有返回可迭代的流');
    }
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);

    // 失败与取消都走 finish chunk，不抛异常——必须先看它，否则会把失败当空答案。
    const failure = streamFailure(chunks);
    if (failure) throw new Error(`模型调用${failure.kind === 'aborted' ? '被取消' : '失败'}：${failure.message}`);

    const text = collectStreamText(chunks);
    if (!text.trim()) throw new Error('模型没有返回可见正文');
    return text;
  };

  return { available: true, reason: '', listProviders, listModelsAsync, listEffortsAsync, callModel, provider, model, effort };
}

/** 给面板用：provider / 模型 / 强度三层选项，一次问清楚。 */
export async function describeBacktestModel(llm, select = {}) {
  const channel = createBacktestModel(llm, select);
  if (!channel.available) {
    return { available: false, reason: channel.reason, providers: [], models: [], efforts: [] };
  }
  const providers = channel.listProviders();
  // 没配 key 的 provider 目录是空的（实测 deepseek-official 在未配置时返回 0 个模型）。
  // 所以不能盲取第一个 provider，要挑真有模型的那个，否则面板下拉全是空的。
  const catalogs = new Map();
  for (const p of providers) {
    catalogs.set(p.id, await channel.listModelsAsync(p.id));
  }
  const explicit = typeof select.provider === 'string' && select.provider ? select.provider : '';
  const firstNonEmpty = providers.find((p) => (catalogs.get(p.id) ?? []).length > 0)?.id ?? '';
  const selectedProvider = explicit || firstNonEmpty || providers[0]?.id || '';
  const models = catalogs.get(selectedProvider) ?? [];
  const selectedModel = select.model || models[0]?.id || '';
  const efforts = await channel.listEffortsAsync(selectedProvider, selectedModel);
  const selectedEffort = efforts.some((e) => e.id === select.effort) ? select.effort : efforts[0]?.id || 'off';
  return {
    available: true,
    reason: '',
    providers: providers.map((p) => ({ ...p, modelCount: (catalogs.get(p.id) ?? []).length })),
    selectedProvider,
    models,
    selectedModel,
    efforts,
    selectedEffort,
  };
}
