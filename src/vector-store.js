/**
 * src/vector-store.js — 零依赖本地 SQLite 向量存储 + BM25/Vector RRF 混合重排。
 *
 * 将 Float32Array 向量持久化在 `memory.db` 的 `embeddings` 表中；
 * 若配置了 embedder（Ollama / OpenAI 兼容端点），执行 FTS5 BM25 + Cosine Similarity 的 RRF 混合检索；
 * 未配置 embedder 时零开销自动降级为 SQLite FTS5 BM25。
 */

export function cosineSimilarity(a, b) {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

export function createVectorStore({ db, embedder, model = 'default', rrfK = 60 } = {}) {
  const resolveModel = () => (typeof model === 'function' ? model() : model) || 'default';

  async function indexFact(factId, content) {
    if (!db || typeof embedder !== 'function' || !factId || !content) return false;
    try {
      const vec = await embedder(content);
      if (!vec || !vec.length) return false;
      db.upsertEmbedding('fact', factId, resolveModel(), vec);
      return true;
    } catch {
      return false;
    }
  }

  async function hybridSearch(query, { track, limit = 8, halfLifeDays = 30 } = {}) {
    if (!db) return [];
    const ftsHits = db.searchFactsFts(query, { track, limit: Math.max(limit * 2, 16), halfLifeDays });
    if (typeof embedder !== 'function') {
      return ftsHits.slice(0, limit);
    }

    let qVec;
    try {
      qVec = await embedder(query);
    } catch {
      return ftsHits.slice(0, limit);
    }
    if (!qVec || !qVec.length) return ftsHits.slice(0, limit);

    const stored = db.getEmbeddings('fact', resolveModel());
    if (stored.length === 0) return ftsHits.slice(0, limit);

    const vecRanked = stored
      .map((row) => ({ id: row.ownerId, sim: cosineSimilarity(qVec, row.vector) }))
      .filter((x) => x.sim > 0.15)
      .sort((a, b) => b.sim - a.sim)
      .slice(0, Math.max(limit * 2, 16));

    const scoreMap = new Map();
    const itemMap = new Map();

    ftsHits.forEach((hit, rank) => {
      scoreMap.set(hit.id, (scoreMap.get(hit.id) || 0) + 1 / (rrfK + rank + 1));
      itemMap.set(hit.id, hit);
    });

    vecRanked.forEach((v, rank) => {
      scoreMap.set(v.id, (scoreMap.get(v.id) || 0) + 1 / (rrfK + rank + 1));
      if (!itemMap.has(v.id)) {
        const fact = db.getFact(v.id);
        if (fact && !fact.archived && (!track || fact.track === track)) {
          itemMap.set(v.id, {
            id: fact.id,
            track: fact.track,
            target: fact.track,
            category: fact.category,
            entry: fact.content,
            content: fact.content,
            entity: fact.entity,
            trust_score: fact.trust_score,
            hit_count: fact.hit_count,
            pinned: Boolean(fact.pinned),
            updated_at: fact.updated_at,
            score: v.sim,
          });
        }
      }
    });

    return [...scoreMap.entries()]
      .map(([id, rrfScore]) => {
        const item = itemMap.get(id);
        return item ? { ...item, score: rrfScore } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  return { indexFact, hybridSearch, cosineSimilarity };
}
