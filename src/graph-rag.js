/**
 * src/graph-rag.js — 零依赖实体三元组抽取 + 1-Hop 知识图谱扩展召回（Graph-RAG）。
 *
 * 激活 `memory.db` 的 `entities` 与 `relations` 表：
 *  - 自动识别项目/仓库名、文件名、工具/技术栈与核心中文概念；
 *  - 建立 (fact -[mentions]-> entity) 与 (entityA -[co_occurs]-> entityB) 三元组；
 *  - 召回时通过 1-Hop 图谱扩展，把同一实体簇下的关键约束与置顶记忆顺带拉出。
 */

const TECH_RE = /\b(?:[a-z]+-[a-z0-9-]{2,32}|[A-Za-z0-9_.-]+\.(?:js|ts|mjs|cjs|py|md|json|yaml|yml|db|sql|css|html)|(?:SQLite|FTS5|Node|React|WebGL|Canvas|Ollama|OpenAI|DeepSeek|Hermes|Claude|Honcho|Mem0|Holographic|Hindsight|Mnemosyne|pnpm|npm|yarn|git|macOS|BM25|RRF|HRR|SOUL|DSH))\b/gi;
const STOP_ENTITIES = new Set(['http', 'https', 'true', 'false', 'null', 'const', 'function', 'return', 'index']);

export function extractEntitiesFromText(text) {
  const s = String(text ?? '');
  if (!s.trim()) return [];
  const found = new Map();

  for (const m of s.matchAll(TECH_RE)) {
    const raw = m[0].trim();
    const key = raw.toLowerCase();
    if (key.length < 2 || STOP_ENTITIES.has(key)) continue;
    if (!found.has(key)) {
      const kind = raw.includes('.') ? 'file' : raw.includes('-') ? 'project' : 'tech';
      found.set(key, { name: raw, kind });
    }
  }
  return [...found.values()].slice(0, 12);
}

export function createGraphRag({ db } = {}) {
  function indexFactGraph(factId, content, track = 'memory') {
    if (!db || !factId || !content) return 0;
    const entities = extractEntitiesFromText(content);
    if (entities.length === 0) return 0;

    const entIds = [];
    for (const ent of entities) {
      const eid = db.upsertEntity(ent.name, ent.kind, `${track} entity`);
      if (eid) {
        entIds.push(eid);
        db.upsertRelation(`fact:${factId}`, eid, 'mentions', 1.0);
      }
    }
    // 同条事实共现的实体之间建立无向 co_occurs 边
    for (let i = 0; i < entIds.length; i += 1) {
      for (let j = i + 1; j < entIds.length; j += 1) {
        db.upsertRelation(entIds[i], entIds[j], 'co_occurs', 0.8);
        db.upsertRelation(entIds[j], entIds[i], 'co_occurs', 0.8);
      }
    }
    return entIds.length;
  }

  function rebuildAllFactGraphs() {
    if (!db) return { facts: 0, links: 0 };
    const facts = db.listFacts(500);
    let links = 0;
    for (const f of facts) {
      links += indexFactGraph(f.id, f.content, f.track);
    }
    return { facts: facts.length, links };
  }

  /**
   * 1-Hop 图谱扩展召回：
   *  1. 从查询中抽取实体 -> 匹配 `entities` 表；
   *  2. 沿 `co_occurs` 扩展 1 跳关联实体；
   *  3. 通过 `mentions` 反查关联事实，按置顶 + 信任度 + 热度排序。
   */
  function expandOneHopFacts(query, { track, limit = 6 } = {}) {
    if (!db || !db.db) return [];
    const qEnts = extractEntitiesFromText(query);
    if (qEnts.length === 0) return [];

    const names = qEnts.map((e) => e.name.toLowerCase());
    const placeholders = names.map(() => '?').join(',');
    let seedEnts;
    try {
      seedEnts = db.db
        .prepare(`SELECT id, name FROM entities WHERE LOWER(name) IN (${placeholders})`)
        .all(...names);
    } catch {
      return [];
    }
    if (seedEnts.length === 0) return [];

    const entScore = new Map();
    for (const e of seedEnts) entScore.set(e.id, 1.0);

    // 1-Hop co_occurs 扩展
    const seedIds = seedEnts.map((e) => e.id);
    const seedPh = seedIds.map(() => '?').join(',');
    try {
      const neighbors = db.db
        .prepare(`SELECT dst_id, weight FROM relations WHERE rel_type = 'co_occurs' AND src_id IN (${seedPh})`)
        .all(...seedIds);
      for (const nb of neighbors) {
        const prev = entScore.get(nb.dst_id) || 0;
        entScore.set(nb.dst_id, Math.max(prev, 0.55 * (nb.weight || 0.8)));
      }
    } catch {
      /* ignore */
    }

    const allEntIds = [...entScore.keys()];
    const allPh = allEntIds.map(() => '?').join(',');
    let mentionRows;
    try {
      mentionRows = db.db
        .prepare(`SELECT src_id, dst_id FROM relations WHERE rel_type = 'mentions' AND dst_id IN (${allPh})`)
        .all(...allEntIds);
    } catch {
      return [];
    }

    const factScore = new Map();
    for (const row of mentionRows) {
      if (!String(row.src_id).startsWith('fact:')) continue;
      const fid = String(row.src_id).slice(5);
      const w = entScore.get(row.dst_id) || 0.5;
      factScore.set(fid, (factScore.get(fid) || 0) + w);
    }

    const results = [];
    for (const [fid, gScore] of factScore) {
      const fact = db.getFact(fid);
      if (!fact || fact.archived) continue;
      if (track && fact.track !== track) continue;
      const score = gScore * (fact.pinned ? 1.35 : 1.0) * (fact.trust_score || 0.8);
      results.push({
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
        ttl_kind: fact.ttl_kind || 'permanent',
        valid_to: Number(fact.valid_to) || 0,
        workspace: fact.workspace || '',
        updated_at: fact.updated_at,
        score,
        via: 'graph-1hop',
      });
    }

    return results.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /** 按关键词搜索实体节点（供模型主动 graph_search 探索），返回关联事实数与邻居预览。 */
  function searchEntities(query = '', { limit = 10 } = {}) {
    if (!db || !db.db) return [];
    const q = String(query ?? '').trim().toLowerCase();
    const lim = Math.max(1, Math.min(20, Number(limit) || 10));
    let rows;
    try {
      if (q) {
        rows = db.db
          .prepare(
            `SELECT e.id, e.name, e.kind, e.summary,
                    (SELECT COUNT(*) FROM relations r WHERE r.rel_type = 'mentions' AND r.dst_id = e.id) AS mentions
             FROM entities e
             WHERE LOWER(e.name) LIKE ?
             ORDER BY mentions DESC, e.updated_at DESC
             LIMIT ?`,
          )
          .all(`%${q}%`, lim);
      } else {
        rows = db.db
          .prepare(
            `SELECT e.id, e.name, e.kind, e.summary,
                    (SELECT COUNT(*) FROM relations r WHERE r.rel_type = 'mentions' AND r.dst_id = e.id) AS mentions
             FROM entities e
             ORDER BY mentions DESC, e.updated_at DESC
             LIMIT ?`,
          )
          .all(lim);
      }
    } catch {
      return [];
    }

    const nbStmt = db.db.prepare(
      `SELECT e.id, e.name, e.kind, r.weight
       FROM relations r
       JOIN entities e ON e.id = r.dst_id
       WHERE r.rel_type = 'co_occurs' AND r.src_id = ?
       ORDER BY r.weight DESC
       LIMIT 6`,
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      mentions: Number(row.mentions) || 0,
      neighbors: nbStmt.all(row.id).map((n) => ({ id: n.id, name: n.name, kind: n.kind, weight: n.weight })),
    }));
  }

  /** 展开指定实体节点（支持 entity id 或实体名），返回 1-Hop/2-Hop 邻居与关联事实正文。 */
  function expandEntity(entityIdOrName, { depth = 1, limit = 12 } = {}) {
    if (!db || !db.db) return null;
    const key = String(entityIdOrName ?? '').trim();
    if (!key) return null;
    const maxDepth = Math.max(1, Math.min(2, Number(depth) || 1));
    const lim = Math.max(1, Math.min(25, Number(limit) || 12));

    let root = null;
    try {
      root =
        db.db.prepare('SELECT id, name, kind, summary FROM entities WHERE id = ?').get(key) ||
        db.db.prepare('SELECT id, name, kind, summary FROM entities WHERE LOWER(name) = ? LIMIT 1').get(key.toLowerCase());
    } catch {
      return null;
    }
    if (!root) return null;

    const visited = new Map([[root.id, 0]]);
    let frontier = [root.id];
    const edges = [];

    for (let d = 1; d <= maxDepth && frontier.length > 0; d += 1) {
      const ph = frontier.map(() => '?').join(',');
      let rows = [];
      try {
        rows = db.db
          .prepare(
            `SELECT r.src_id, r.dst_id, r.weight, e.name, e.kind
             FROM relations r
             JOIN entities e ON e.id = r.dst_id
             WHERE r.rel_type = 'co_occurs' AND r.src_id IN (${ph})
             ORDER BY r.weight DESC
             LIMIT 30`,
          )
          .all(...frontier);
      } catch {
        rows = [];
      }
      const nextFrontier = [];
      for (const r of rows) {
        edges.push({ src: r.src_id, dst: r.dst_id, dst_name: r.name, dst_kind: r.kind, weight: r.weight, hop: d });
        if (!visited.has(r.dst_id)) {
          visited.set(r.dst_id, d);
          nextFrontier.push(r.dst_id);
        }
      }
      frontier = nextFrontier;
    }

    const entIds = [...visited.keys()];
    const entPh = entIds.map(() => '?').join(',');
    let mentionRows = [];
    try {
      mentionRows = db.db
        .prepare(`SELECT DISTINCT src_id, dst_id FROM relations WHERE rel_type = 'mentions' AND dst_id IN (${entPh})`)
        .all(...entIds);
    } catch {
      mentionRows = [];
    }

    const factBestHop = new Map();
    for (const row of mentionRows) {
      if (!String(row.src_id).startsWith('fact:')) continue;
      const fid = String(row.src_id).slice(5);
      const hop = visited.get(row.dst_id) ?? 2;
      if (!factBestHop.has(fid) || hop < factBestHop.get(fid)) factBestHop.set(fid, hop);
    }

    const facts = [];
    for (const [fid, hop] of factBestHop) {
      const f = db.getFact(fid);
      if (!f || f.archived) continue;
      facts.push({
        id: f.id,
        track: f.track,
        content: f.content,
        pinned: Boolean(f.pinned),
        hop,
        valid_to: Number(f.valid_to) || 0,
      });
    }
    facts.sort((a, b) => a.hop - b.hop || Number(b.pinned) - Number(a.pinned));

    const neighborMap = new Map();
    for (const e of edges) {
      if (e.dst === root.id) continue;
      if (!neighborMap.has(e.dst)) {
        neighborMap.set(e.dst, { id: e.dst, name: e.dst_name, kind: e.dst_kind, hop: e.hop, weight: e.weight });
      }
    }

    return {
      entity: root,
      neighbors: [...neighborMap.values()].slice(0, 16),
      facts: facts.slice(0, lim),
    };
  }

  return { indexFactGraph, rebuildAllFactGraphs, expandOneHopFacts, searchEntities, expandEntity, extractEntitiesFromText };
}
