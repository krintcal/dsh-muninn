/**
 * B2(b) 的模型通道：接宿主已有的 `llm` 服务，插件自己不存任何凭据。
 *
 * 为什么走 llm 服务而不是直连 provider HTTP：
 * 你已经配好的 provider / key / 模型清单都在宿主里，插件再存一份 key 等于多一份泄漏面。
 * 而且 `listProviders()` + `listModels()` 直接给出下拉要的列表，
 * 模型元信息里还带上下文长度与强度档位，强度选择不用另造一套。
 *
 * 全部字段访问都是防御式的：宿主换了形状就退化成「通道不可用」，
 * 绝不让插件在 apply 阶段炸掉。
 */

/** 强度档位（宿主的 ReasoningEffortId 取值以此为准，少一个就少一个选项）。 */
export const EFFORTS = ['off', 'minimal', 'low', 'medium', 'high'];

function asId(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value.id === 'string') return value.id;
  if (value && typeof value.provider === 'string') return value.provider;
  return '';
}

/** 把 listProviders() 的返回值归一成 [{ id, label }]。 */
export function normalizeProviders(raw) {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [];
  return list
    .map((item) => {
      const id = asId(item);
      if (!id) return null;
      const label = (item && (item.name || item.label || item.title)) || id;
      return { id, label: String(label) };
    })
    .filter(Boolean);
}

/** 把 listModels(provider) 的返回值归一成 [{ id, name, description, contextWindow, efforts }]。 */
export function normalizeModels(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((item) => {
      const id = asId(item);
      if (!id) return null;
      const efforts = Array.isArray(item?.reasoningEfforts)
        ? item.reasoningEfforts.map(asId).filter(Boolean)
        : Array.isArray(item?.efforts)
          ? item.efforts.map(asId).filter(Boolean)
          : [];
      return {
        id,
        name: String(item?.name || id),
        description: typeof item?.description === 'string' ? item.description : '',
        contextWindow: typeof item?.contextWindow === 'number' ? item.contextWindow : undefined,
        efforts: efforts.length ? efforts : EFFORTS,
      };
    })
    .filter(Boolean);
}

/**
 * 从流式 chunk 里收集可见正文。
 * 宿主的 chunk 既可能是 {type:'delta', text} 也可能是 {type:'delta', delta:{text}}，
 * 两种都认；认不出来就跳过，不抛。
 */
export function collectStreamText(chunks) {
  let out = '';
  for (const chunk of Array.isArray(chunks) ? chunks : []) {
    if (!chunk || typeof chunk !== 'object') continue;
    if (typeof chunk.text === 'string' && (chunk.type === 'delta' || chunk.type === undefined)) {
      out += chunk.text;
      continue;
    }
    const delta = chunk.delta;
    if (delta && typeof delta === 'object') {
      if (typeof delta.text === 'string') out += delta.text;
      else if (typeof delta.content === 'string') out += delta.content;
    }
  }
  return out;
}

function buildMessages(text, prompt) {
  // 宿主导出了 createSystemMessage / createUserMessage，能拿到就用它（形状与校验都对齐），
  // 拿不到就退回最小对象——回测只发纯文本，不碰工具与附件。
  return {
    system: { role: 'system', content: [{ type: 'text', text }] },
    user: { role: 'user', content: [{ type: 'text', text: prompt }] },
  };
}

/**
 * @param {object} llm 宿主的 llm 服务（可空）
 * @param {{ provider?: string, model?: string, effort?: string, signal?: AbortSignal }} select
 * @returns {{ available: boolean, reason: string, listProviders: Function, listModels: Function, callModel: Function|null }}
 */
export function createBacktestModel(llm, select = {}) {
  const callable = llm && typeof llm.stream === 'function';
  if (!callable) {
    return {
      available: false,
      reason: '宿主没有可用的 llm 服务',
      listProviders: () => [],
      listModels: () => [],
      callModel: null,
    };
  }

  const provider = typeof select.provider === 'string' ? select.provider : '';
  const model = typeof select.model === 'string' ? select.model : '';
  const effort = EFFORTS.includes(select.effort) ? select.effort : '';

  const listProviders = () => {
    try {
      const raw = typeof llm.listProviders === 'function' ? llm.listProviders() : [];
      return normalizeProviders(raw);
    } catch {
      return [];
    }
  };

  const listModels = (target) => {
    const id = typeof target === 'string' && target ? target : provider;
    if (!id || typeof llm.listModels !== 'function') return [];
    try {
      const raw = llm.listModels(id);
      return normalizeModels(raw && typeof raw.then === 'function' ? [] : raw);
    } catch {
      return [];
    }
  };

  /** 异步拉模型列表（宿主实现可能是 async）。 */
  async function listModelsAsync(target) {
    const id = typeof target === 'string' && target ? target : provider;
    if (!id || typeof llm.listModels !== 'function') return [];
    try {
      return normalizeModels(await llm.listModels(id));
    } catch {
      return [];
    }
  }

  const callModel = async ({ system, user, signal } = {}) => {
    if (!provider || !model) throw new Error('回测模型还没选（provider / model 为空）');
    const messages = buildMessages(String(system ?? ''), String(user ?? ''));
    const request = {
      provider,
      model,
      messages: [messages.system, messages.user],
      ...(effort ? { reasoningEffort: effort } : {}),
      ...(signal ? { signal } : {}),
    };
    const stream = llm.stream(request);
    if (!stream) throw new Error('llm.stream 没有返回流');
    const chunks = [];
    if (typeof stream[Symbol.asyncIterator] === 'function') {
      for await (const chunk of stream) chunks.push(chunk);
    } else if (Array.isArray(stream)) {
      chunks.push(...stream);
    } else if (stream && typeof stream.then === 'function') {
      const resolved = await stream;
      if (typeof resolved === 'string') return resolved;
      if (Array.isArray(resolved)) chunks.push(...resolved);
    }
    const text = collectStreamText(chunks);
    if (!text.trim()) throw new Error('模型没有返回可见正文');
    return text;
  };

  return { available: true, reason: '', listProviders, listModels, listModelsAsync, callModel, provider, model, effort };
}

/** 给面板用：provider / 模型 / 强度三层的可选项，一次问清楚。 */
export async function describeBacktestModel(llm, select = {}) {
  const model = createBacktestModel(llm, select);
  if (!model.available) return { available: false, reason: model.reason, providers: [], models: [] };
  const providers = model.listProviders();
  const target = select.provider || providers[0]?.id || '';
  const models = target ? await model.listModelsAsync(target) : [];
  return {
    available: true,
    reason: '',
    providers,
    selectedProvider: target,
    models,
    selectedModel: select.model || models[0]?.id || '',
    efforts: EFFORTS,
    selectedEffort: EFFORTS.includes(select.effort) ? select.effort : 'off',
  };
}
