/**
 * src/engine-config.js — 底层记忆引擎热配置与每日 L2 辅助模型预算熔断器。
 *
 * 持久化于 `<memoryDir>/engine-config.json`（权限 0600）；
 * 支持默认零配置（local-hrr 256 维向量 + L1 规则抽取）或热切换外部 OpenAI/Ollama 端点。
 */
import fs from 'node:fs';
import path from 'node:path';

import { LOCAL_HRR_MODEL } from './local-embedder.js';

const DEFAULT_CONFIG = {
  embedMode: 'local-hrr', // 'local-hrr' | 'http'
  embeddingEndpoint: '',
  embeddingModel: LOCAL_HRR_MODEL,
  embeddingApiKey: '',
  auxEndpoint: '',
  auxModel: 'gpt-4o-mini',
  auxApiKey: '',
  maxAuxCallsPerDay: 60,
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function createEngineConfigStore(dir, initial = {}) {
  const filePath = path.join(dir, 'engine-config.json');
  let auxCounter = { date: todayKey(), count: 0 };

  function loadRaw() {
    let disk = {};
    try {
      if (fs.existsSync(filePath)) {
        disk = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
      }
    } catch {
      disk = {};
    }
    return {
      ...DEFAULT_CONFIG,
      ...initial,
      ...disk,
    };
  }

  function save(patch = {}) {
    const current = loadRaw();
    const next = { ...current };
    if (patch.embedMode === 'http' || patch.embedMode === 'local-hrr') next.embedMode = patch.embedMode;
    if (typeof patch.embeddingEndpoint === 'string') next.embeddingEndpoint = patch.embeddingEndpoint.trim();
    if (typeof patch.embeddingModel === 'string' && patch.embeddingModel.trim()) next.embeddingModel = patch.embeddingModel.trim();
    if (typeof patch.embeddingApiKey === 'string' && patch.embeddingApiKey !== '***') next.embeddingApiKey = patch.embeddingApiKey.trim();
    if (typeof patch.auxEndpoint === 'string') next.auxEndpoint = patch.auxEndpoint.trim();
    if (typeof patch.auxModel === 'string' && patch.auxModel.trim()) next.auxModel = patch.auxModel.trim();
    if (typeof patch.auxApiKey === 'string' && patch.auxApiKey !== '***') next.auxApiKey = patch.auxApiKey.trim();
    if (patch.maxAuxCallsPerDay !== undefined) {
      const n = Number(patch.maxAuxCallsPerDay);
      if (Number.isFinite(n) && n >= 0 && n <= 2000) next.maxAuxCallsPerDay = Math.floor(n);
    }
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
    return publicView(next);
  }

  function publicView(cfg = loadRaw()) {
    return {
      embedMode: cfg.embedMode,
      embeddingEndpoint: cfg.embeddingEndpoint,
      embeddingModel: cfg.embedMode === 'http' ? cfg.embeddingModel : LOCAL_HRR_MODEL,
      hasEmbeddingKey: Boolean(cfg.embeddingApiKey),
      auxEndpoint: cfg.auxEndpoint,
      auxModel: cfg.auxModel,
      hasAuxKey: Boolean(cfg.auxApiKey),
      maxAuxCallsPerDay: cfg.maxAuxCallsPerDay,
      auxCallsToday: auxCounter.date === todayKey() ? auxCounter.count : 0,
    };
  }

  /** 每日辅助模型调用预算熔断器：超限自动返回 false，降级回零成本 L1 引擎。 */
  function consumeAuxBudget() {
    const cfg = loadRaw();
    const limit = Number(cfg.maxAuxCallsPerDay ?? 60);
    if (limit <= 0) return false;
    const today = todayKey();
    if (auxCounter.date !== today) auxCounter = { date: today, count: 0 };
    if (auxCounter.count >= limit) return false;
    auxCounter.count += 1;
    return true;
  }

  return {
    filePath,
    getRaw: loadRaw,
    getPublic: () => publicView(),
    save,
    consumeAuxBudget,
  };
}
