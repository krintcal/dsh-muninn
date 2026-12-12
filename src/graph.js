/**
 * 0.22.0 3D 记忆星图（Memory Constellation）图谱构建引擎（零外部依赖）。
 *
 * 将五轨记忆条目 + SOUL 核心人格 + 旁路元数据 + 双语 Jaccard 相似度
 * 转化为确定性的 3D 球面星系数据结构 `{ nodes, edges, stats }`：
 *   - 若 SOUL.md 非空且启用，原点 `(0, 0, 0)` 放置中央 SOUL 核心星；
 *   - 核心轨（memory / user / key）位于内层 3D 球壳，日志轨（project / daily）位于外层宽广星环；
 *   - 采用黄金角（Golden Angle）+ 内容 hash 确定性排布 `(x, y, z)`，保证立体饱满、永不重叠、刷新稳定；
 *   - 同轨及跨轨条目计算双语 Jaccard 相似度，>= edgeThreshold 时生成星座连线。
 */

import { entryKey } from './meta.js';
import { jaccardSimilarity } from './tokenizer.js';

const DEFAULT_EDGE_THRESHOLD = 0.22;
const DEFAULT_MAX_NODES = 160;
const DEFAULT_MAX_EDGES = 260;
const DAY_MS = 24 * 60 * 60 * 1000;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** 五轨在 3D 球面中的基准半径与纬度带（elevation 弧度）。 */
const TRACK_SHELLS = {
  memory: { radius: 0.46, elev: 0.32, azimuthOffset: 0.0 },
  user: { radius: 0.50, elev: -0.22, azimuthOffset: 2.1 },
  key: { radius: 0.56, elev: 0.12, azimuthOffset: 4.2 },
  project: { radius: 0.78, elev: -0.34, azimuthOffset: 1.05 },
  daily: { radius: 0.84, elev: 0.36, azimuthOffset: 3.15 },
};

function hashUnit(hex, offset = 0) {
  const slice = String(hex).slice(offset, offset + 6);
  const val = Number.parseInt(slice || '0', 16);
  return Number.isFinite(val) ? (val % 10000) / 10000 : 0.5;
}

export function cleanNodeLabel(text, max = 18) {
  let clean = String(text ?? '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/(?:^|\n)\s*#+\s*/g, ' ')
    .replace(/(?:^|\n)\s*[-*+]\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '未命名记忆';
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function clipLabel(text, max = 18) {
  return cleanNodeLabel(text, max);
}

export function buildEntityGraph(db, { maxEntities = 36, maxEdges = 90 } = {}) {
  const rawDb = db && db.db ? db.db : db;
  if (!rawDb || typeof rawDb.prepare !== 'function') return { nodes: [], edges: [] };
  try {
    const entRows = rawDb.prepare('SELECT id, name, kind, summary FROM entities').all();
    if (!entRows || entRows.length === 0) return { nodes: [], edges: [] };

    const coRows = rawDb
      .prepare("SELECT src_id, dst_id, weight FROM relations WHERE rel_type = 'co_occurs'")
      .all();
    const mentionRows = rawDb
      .prepare("SELECT src_id, dst_id FROM relations WHERE rel_type = 'mentions'")
      .all();

    const degMap = new Map();
    const factIdsByEnt = new Map();
    for (const r of mentionRows) {
      if (!String(r.src_id).startsWith('fact:')) continue;
      const fid = String(r.src_id).slice(5);
      const list = factIdsByEnt.get(r.dst_id) ?? [];
      list.push(fid);
      factIdsByEnt.set(r.dst_id, list);
      degMap.set(r.dst_id, (degMap.get(r.dst_id) ?? 0) + 1);
    }
    for (const r of coRows) {
      degMap.set(r.src_id, (degMap.get(r.src_id) ?? 0) + 1);
      degMap.set(r.dst_id, (degMap.get(r.dst_id) ?? 0) + 1);
    }

    const sortedEnts = [...entRows]
      .map((e) => ({ ...e, degree: degMap.get(e.id) ?? 0 }))
      .sort((a, b) => b.degree - a.degree || a.name.localeCompare(b.name))
      .slice(0, maxEntities);

    const keepIds = new Set(sortedEnts.map((e) => e.id));
    const getFact = rawDb.prepare('SELECT id, track, content FROM facts WHERE id = ? AND archived = 0');

    const nodes = sortedEnts.map((e) => {
      const allFids = [...new Set(factIdsByEnt.get(e.id) ?? [])];
      const facts = [];
      const trackSet = new Set();
      for (const fid of allFids) {
        const row = getFact.get(fid);
        if (!row) continue;
        if (row.track) trackSet.add(row.track);
        if (facts.length < 6) {
          facts.push({ id: row.id, track: row.track, content: row.content, label: cleanNodeLabel(row.content, 28) });
        }
      }
      return {
        id: e.id,
        name: e.name,
        kind: e.kind || 'concept',
        degree: e.degree,
        factCount: allFids.length,
        tracks: [...trackSet],
        facts,
      };
    });

    const seen = new Set();
    const edges = [];
    for (const r of coRows) {
      if (!keepIds.has(r.src_id) || !keepIds.has(r.dst_id) || r.src_id === r.dst_id) continue;
      const key = r.src_id < r.dst_id ? `${r.src_id}::${r.dst_id}` : `${r.dst_id}::${r.src_id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: r.src_id, target: r.dst_id, weight: Number(r.weight) || 0.8 });
      if (edges.length >= maxEdges) break;
    }

    return { nodes, edges };
  } catch {
    return { nodes: [], edges: [] };
  }
}

function computeFreshness(rec, nowMs) {
  if (!rec) return 0.86;
  const ts = Math.max(
    Date.parse(rec.last_hit_at || '') || 0,
    Date.parse(rec.updated_at || '') || 0,
    Date.parse(rec.created_at || '') || 0,
  );
  if (!ts) return 0.86;
  const ageDays = Math.max(0, (nowMs - ts) / DAY_MS);
  return Math.round((0.44 + 0.56 * Math.exp((-Math.LN2 * ageDays) / 30)) * 100) / 100;
}

export function buildConstellationGraph({
  store,
  meta,
  soul,
  db,
  edgeThreshold = DEFAULT_EDGE_THRESHOLD,
  maxNodes = DEFAULT_MAX_NODES,
  maxEdges = DEFAULT_MAX_EDGES,
  now = new Date(),
} = {}) {
  if (!store) {
    return {
      nodes: [],
      edges: [],
      entityGraph: { nodes: [], edges: [] },
      stats: { nodeCount: 0, edgeCount: 0, pinnedCount: 0, hasSoul: false },
    };
  }
  const nowMs = now.getTime();
  const targets = Array.isArray(store.targets) ? store.targets : ['memory', 'user'];
  const rawNodes = [];

  for (const target of targets) {
    let entries = [];
    try {
      entries = store.entries(target);
    } catch {
      continue;
    }
    for (let i = 0; i < entries.length; i += 1) {
      if (rawNodes.length >= maxNodes) break;
      const entry = entries[i];
      const id = entryKey(target, entry);
      const rec = meta && typeof meta.get === 'function' ? meta.get(target, entry) : null;
      rawNodes.push({
        id,
        target,
        index: i,
        label: clipLabel(entry),
        entry,
        pinned: rec?.pinned === true,
        hits: Number(rec?.hit_count) || 0,
        freshness: computeFreshness(rec, nowMs),
        degree: 0,
      });
    }
  }

  // 两两计算语义相似度生成星座连线
  const allEdges = [];
  const threshold = Number.isFinite(edgeThreshold) ? Math.max(0.05, Math.min(0.95, edgeThreshold)) : DEFAULT_EDGE_THRESHOLD;
  for (let i = 0; i < rawNodes.length; i += 1) {
    for (let j = i + 1; j < rawNodes.length; j += 1) {
      const weight = jaccardSimilarity(rawNodes[i].entry, rawNodes[j].entry);
      if (weight >= threshold) {
        allEdges.push({
          source: rawNodes[i].id,
          target: rawNodes[j].id,
          weight: Math.round(weight * 100) / 100,
          kind: 'semantic',
        });
      }
    }
  }
  allEdges.sort((a, b) => b.weight - a.weight);
  const edges = allEdges.slice(0, maxEdges);

  const degreeMap = new Map();
  for (const edge of edges) {
    degreeMap.set(edge.source, (degreeMap.get(edge.source) ?? 0) + 1);
    degreeMap.set(edge.target, (degreeMap.get(edge.target) ?? 0) + 1);
  }

  // 按 3D 球壳 + 黄金角分布计算确定性 (x, y, z)
  const byTrack = new Map();
  for (const node of rawNodes) {
    node.degree = degreeMap.get(node.id) ?? 0;
    const list = byTrack.get(node.target) ?? [];
    list.push(node);
    byTrack.set(node.target, list);
  }

  const nodes = [];
  for (const [target, list] of byTrack.entries()) {
    const shell = TRACK_SHELLS[target] ?? { radius: 0.62, elev: 0, azimuthOffset: 0 };
    list.forEach((node, idx) => {
      const az = shell.azimuthOffset + idx * GOLDEN_ANGLE + (hashUnit(node.id, 0) - 0.5) * 0.45;
      const el = shell.elev + (hashUnit(node.id, 4) - 0.5) * 0.72;
      const hubPull = Math.min(0.12, node.degree * 0.02) + (node.pinned ? 0.06 : 0);
      const r = Math.max(0.28, Math.min(0.92, shell.radius + (hashUnit(node.id, 8) - 0.5) * 0.14 - hubPull));
      const cosEl = Math.cos(el);
      const x = Math.round(r * cosEl * Math.cos(az) * 1000) / 1000;
      const y = Math.round(r * Math.sin(el) * 1000) / 1000;
      const z = Math.round(r * cosEl * Math.sin(az) * 1000) / 1000;
      nodes.push({
        id: node.id,
        target: node.target,
        label: node.label,
        entry: node.entry,
        pinned: node.pinned,
        hits: node.hits,
        freshness: node.freshness,
        degree: node.degree,
        x,
        y,
        z,
      });
    });
  }

  // 3D 防重叠微调（5 步确定性排斥）
  const minDist = 0.22;
  for (let step = 0; step < 5; step += 1) {
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const dz = nodes[j].z - nodes[i].z;
        const dist = Math.hypot(dx, dy, dz) || 0.001;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.35;
          const ux = dx / dist;
          const uy = dy / dist;
          const uz = dz / dist;
          nodes[i].x = Math.round((nodes[i].x - ux * push) * 1000) / 1000;
          nodes[i].y = Math.round((nodes[i].y - uy * push) * 1000) / 1000;
          nodes[i].z = Math.round((nodes[i].z - uz * push) * 1000) / 1000;
          nodes[j].x = Math.round((nodes[j].x + ux * push) * 1000) / 1000;
          nodes[j].y = Math.round((nodes[j].y + uy * push) * 1000) / 1000;
          nodes[j].z = Math.round((nodes[j].z + uz * push) * 1000) / 1000;
        }
      }
    }
  }

  // 中央 SOUL 核心星：SOUL.md 非空时锚定在原点 (0, 0, 0)
  const soulState = soul && typeof soul.get === 'function' ? soul.get() : null;
  const hasSoul = Boolean(soulState && soulState.content && soulState.content.trim());
  if (hasSoul) {
    const soulNode = {
      id: 'soul:core',
      target: 'soul',
      label: 'SOUL',
      entry: soulState.content.trim(),
      pinned: true,
      enabled: soulState.enabled,
      hits: 0,
      freshness: 1,
      degree: 0,
      x: 0,
      y: 0,
      z: 0,
    };
    // 选取最多 6 颗核心星辰（优先 pinned / memory / user）与 SOUL 形成微弱引力脉络
    const anchorCandidates = nodes
      .filter((n) => n.pinned || n.target === 'memory' || n.target === 'user')
      .slice(0, 6);
    for (const targetNode of anchorCandidates) {
      edges.push({ source: 'soul:core', target: targetNode.id, weight: 0.35, kind: 'soul' });
      soulNode.degree += 1;
      targetNode.degree += 1;
    }
    nodes.unshift(soulNode);
  }

  const pinnedCount = nodes.filter((n) => n.target !== 'soul' && n.pinned).length;
  const entityGraph = buildEntityGraph(db);
  return {
    nodes,
    edges,
    entityGraph,
    stats: {
      nodeCount: nodes.filter((n) => n.target !== 'soul').length,
      edgeCount: edges.filter((e) => e.kind !== 'soul').length,
      entityCount: entityGraph.nodes.length,
      pinnedCount,
      hasSoul,
    },
  };
}
