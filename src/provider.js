/**
 * src/provider.js — 对齐 Hermes `MemoryProvider` / `MemoryManager` 完整生命周期契约。
 *
 * 支持：initialize（自动双向同步 + 本地 HRR 向量建库 + 实体图谱建库）
 * -> prefetch（三路 RRF + 压缩后恢复锚点）-> syncTurn（抢占式 L1/L2 抽取）
 * -> onPreCompress / handleBeforeCompact（两阶段检查点 + 恢复锚点）-> reflect -> shutdown。
 */
import { syncSessionIndex, querySessionIndex } from './session-indexer.js';

export class MemoryProvider {
  get name() {
    return 'base';
  }
  async initialize() {}
  async prefetch(_query, _opts) {
    return { text: '', items: [], count: 0 };
  }
  async syncTurn(_turn, _opts) {
    return { extracted: 0 };
  }
  async onPreCompress(_payload, _opts) {
    return { checkpointId: null, extracted: 0, summary: '' };
  }
  async searchFacts(_query, _opts) {
    return [];
  }
  async searchSessions(_opts) {
    return { mode: 'browse', results: [] };
  }
  async reflect(_opts) {
    return { mode: 'local', factsAnalyzed: 0, insights: [], enqueued: 0 };
  }
  async reindex() {
    return { factsIndexed: 0, graphLinks: 0 };
  }
  async shutdown() {}
}

export class LocalSqliteProvider extends MemoryProvider {
  constructor({ db, store, meta, prefetcher, extractor, vectorStore, graphRag, reflector, engineConfig, sessionsDir, sessionIndexMaxFiles = 500 }) {
    super();
    this.db = db;
    this.store = store;
    this.meta = meta;
    this.prefetcher = prefetcher;
    this.extractor = extractor;
    this.vectorStore = vectorStore;
    this.graphRag = graphRag;
    this.reflector = reflector;
    this.engineConfig = engineConfig;
    this.sessionsDir = sessionsDir;
    this.sessionIndexMaxFiles = Math.max(50, Number(sessionIndexMaxFiles) || 500);
    this._lastSessionSync = 0;
  }

  get name() {
    return 'local-sqlite';
  }

  async initialize() {
    if (this.db && this.store) {
      this.db.syncFromStore(this.store, this.meta);
      await this.reindex();
    }
  }

  async reindex({ syncSessions = false } = {}) {
    if (!this.db) return { factsIndexed: 0, graphLinks: 0, sessionsIndexed: 0 };
    const facts = this.db.listFacts(500);
    let factsIndexed = 0;
    let graphLinks = 0;
    for (const f of facts) {
      if (this.vectorStore && typeof this.vectorStore.indexFact === 'function') {
        const ok = await this.vectorStore.indexFact(f.id, f.content);
        if (ok) factsIndexed += 1;
      }
      if (this.graphRag && typeof this.graphRag.indexFactGraph === 'function') {
        graphLinks += this.graphRag.indexFactGraph(f.id, f.content, f.track);
      }
    }
    let sessionsIndexed = 0;
    if (syncSessions) {
      const sessionSync = syncSessionIndex(this.db, { sessionsDir: this.sessionsDir, maxFiles: this.sessionIndexMaxFiles });
      this._lastSessionSync = Date.now();
      sessionsIndexed = sessionSync.indexed;
    }
    return { factsIndexed, graphLinks, sessionsIndexed };
  }

  async prefetch(query, opts = {}) {
    if (!this.prefetcher) return { text: '', items: [], count: 0 };
    return this.prefetcher.prefetch(query, opts);
  }

  async syncTurn(turn, opts = {}) {
    if (!this.extractor) return { extracted: 0 };
    return this.extractor.syncTurn(turn, opts);
  }

  async onPreCompress(payload, opts = {}) {
    if (!this.extractor) return { checkpointId: null, extracted: 0, summary: '' };
    const res = await this.extractor.onPreCompress(payload, opts);
    if (res?.summary && this.prefetcher && typeof this.prefetcher.setRecoveryAnchor === 'function') {
      this.prefetcher.setRecoveryAnchor(res.summary);
    }
    return res;
  }

  async searchFacts(query, opts = {}) {
    if (!this.db) return [];
    if (this.vectorStore && typeof this.vectorStore.hybridSearch === 'function') {
      return this.vectorStore.hybridSearch(query, opts);
    }
    return this.db.searchFactsFts(query, opts);
  }

  async searchSessions(opts = {}) {
    if (!this.db) return { mode: 'browse', results: [] };
    const now = Date.now();
    if (opts.forceSync || now - this._lastSessionSync > 15_000) {
      syncSessionIndex(this.db, { sessionsDir: opts.sessionsDir || this.sessionsDir, maxFiles: this.sessionIndexMaxFiles });
      this._lastSessionSync = now;
    }
    return querySessionIndex(this.db, opts);
  }

  async reflect(opts = {}) {
    if (!this.reflector) return { mode: 'local', factsAnalyzed: 0, insights: [], enqueued: 0 };
    return this.reflector.reflect(opts);
  }

  async shutdown() {
    if (this.db) this.db.close();
  }
}

export function createMemoryManager({ provider }) {
  let lastRecall = { count: 0, query: '', items: [], text: '', ts: 0, provider: provider?.name || 'local-sqlite' };
  const sessionAbort = new Map();

  function abortSessionBackground(sessionId) {
    const key = String(sessionId || 'default');
    const prev = sessionAbort.get(key);
    if (prev) {
      try {
        prev.abort();
      } catch {
        /* ignore */
      }
      sessionAbort.delete(key);
    }
  }

  return {
    provider,
    async initialize() {
      await provider.initialize();
    },
    async reindex(opts) {
      return provider.reindex(opts);
    },
    async prefetch(query, opts = {}) {
      if (opts.sessionId) abortSessionBackground(opts.sessionId);
      const res = await provider.prefetch(query, opts);
      if (res && res.count > 0) {
        lastRecall = {
          count: res.count,
          query: String(query || '').slice(0, 120),
          items: res.items || [],
          text: res.text || '',
          ts: Date.now(),
          provider: provider.name,
        };
      }
      return res;
    },
    async syncTurn(turn, opts = {}) {
      const key = String(turn?.sessionId || opts.sessionId || 'default');
      abortSessionBackground(key);
      const ctrl = new AbortController();
      sessionAbort.set(key, ctrl);
      try {
        return await provider.syncTurn(turn, { ...opts, signal: ctrl.signal });
      } finally {
        if (sessionAbort.get(key) === ctrl) sessionAbort.delete(key);
      }
    },
    async onPreCompress(payload, opts = {}) {
      return provider.onPreCompress(payload, opts);
    },
    /** 预留给未来 DSH 宿主同步阻塞式 beforeCompact 钩子的标准入口。 */
    async handleBeforeCompact(payload, opts = {}) {
      return provider.onPreCompress(payload, opts);
    },
    async searchFacts(query, opts = {}) {
      return provider.searchFacts(query, opts);
    },
    async searchSessions(opts = {}) {
      return provider.searchSessions(opts);
    },
    async reflect(opts = {}) {
      return provider.reflect(opts);
    },
    getLastRecall() {
      return lastRecall;
    },
    clearRecall() {
      lastRecall = { count: 0, query: '', items: [], text: '', ts: 0, provider: provider?.name || 'local-sqlite' };
    },
    async shutdown() {
      for (const ctrl of sessionAbort.values()) {
        try {
          ctrl.abort();
        } catch {
          /* ignore */
        }
      }
      sessionAbort.clear();
      await provider.shutdown();
    },
  };
}
