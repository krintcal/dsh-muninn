/**
 * src/prefetch.js — 三路 RRF 自动召回（FTS5 BM25 + 256维本地/外接向量 + 1-Hop 实体图谱）+ 压缩后锚点恢复。
 */
import { querySessionIndex } from './session-indexer.js';
import { tokenize } from './tokenizer.js';

const TRIVIAL_EN = /^(yes|no|ok|okay|sure|thanks|thank you|thx|ty|y|n|yep|nope|yeah|nah|hi|hey|hello|yo|sup|continue|go ahead|do it|proceed|got it|cool|nice|great|done|next|lgtm|k)[\s!?.:;,"'~…()[\]{}<>*&^%$#@!+=`]*$/i;
const TRIVIAL_ZH = /^(好的?|好呀|好滴|谢谢|感谢|多谢|继续|可以|行|嗯+|哦+|明白|了解|收到|没问题|是的|对的?|不错|挺好|加油|你好|嗨|在吗|开始吧?|执行吧?|确认)[\s！!？?。.,，、~…]*$/;

export function isTrivialPrompt(text) {
  const s = String(text ?? '').trim();
  if (!s || s.startsWith('/')) return true;
  if (s.length <= 1) return true;
  if (TRIVIAL_EN.test(s) || TRIVIAL_ZH.test(s)) return true;
  return false;
}

export function rewriteQuery(text, recentTopic = '') {
  const clean = String(text ?? '').trim();
  if (!clean) return '';
  const toks = tokenize(clean);
  if (toks.length <= 3 && recentTopic) {
    return `${clean} ${recentTopic}`.trim();
  }
  return clean;
}

export function createPrefetcher({
  db,
  vectorStore,
  graphRag,
  workspace = '',
  getWorkspace,
  maxChars = 1200,
  maxFacts = 5,
  maxSessions = 2,
  minFactScore = 0.005,
  rrfK = 60,
} = {}) {
  let lastTopic = '';
  let recoveryAnchor = '';

  function setRecoveryAnchor(summary) {
    recoveryAnchor = String(summary ?? '').trim().slice(0, 400);
  }

  function consumeRecoveryAnchor() {
    const s = recoveryAnchor;
    recoveryAnchor = '';
    return s;
  }

  async function prefetch(userText, { recentTopic } = {}) {
    const anchor = consumeRecoveryAnchor();
    if (!db || isTrivialPrompt(userText)) {
      if (anchor) {
        return {
          text: anchor,
          items: [{ kind: 'checkpoint', text: anchor }],
          count: 1,
          skipped: false,
        };
      }
      return { text: '', items: [], count: 0, skipped: true };
    }

    const query = rewriteQuery(userText, recentTopic ?? lastTopic);
    if (!query) return { text: '', items: [], count: 0, skipped: true };
    lastTopic = String(userText).trim().slice(0, 80);

    const activeWorkspace = String(typeof getWorkspace === 'function' ? getWorkspace() : workspace || '').trim().toLowerCase();
    const now = Date.now();
    const isExpiredFact = (f) => {
      if (!f || f.pinned) return false;
      const vt = Number(f.valid_to) || 0;
      return vt > 0 && vt <= now;
    };
    const workspaceFactor = (f) => {
      if (!activeWorkspace || !f) return 1.0;
      const track = f.track || f.target;
      if (track !== 'key' && track !== 'project') return 1.0;
      const ws = String(f.workspace || '').trim().toLowerCase();
      if (!ws) return 1.0;
      return ws === activeWorkspace ? 1.35 : 0.65;
    };

    // 路 1 + 路 2：FTS5 BM25 + Float32 向量 RRF 混合检索
    let primaryFacts = [];
    try {
      primaryFacts = vectorStore && typeof vectorStore.hybridSearch === 'function'
        ? await vectorStore.hybridSearch(query, { limit: maxFacts * 2 })
        : db.searchFactsFts(query, { limit: maxFacts * 2, includeExpired: false, workspace: activeWorkspace });
    } catch {
      primaryFacts = [];
    }

    // 路 3：1-Hop 实体关系图谱扩展召回
    let graphFacts = [];
    if (graphRag && typeof graphRag.expandOneHopFacts === 'function') {
      try {
        graphFacts = graphRag.expandOneHopFacts(query, { limit: maxFacts });
      } catch {
        graphFacts = [];
      }
    }

    // 三路统一 RRF 融合（过滤已过期临时记忆 + 工作区作用域加权）
    const rrfMap = new Map();
    const itemMap = new Map();
    primaryFacts.forEach((f, idx) => {
      if (isExpiredFact(f)) return;
      if ((f.score ?? 1) < minFactScore) return;
      rrfMap.set(f.id, (rrfMap.get(f.id) || 0) + (1 / (rrfK + idx + 1)) * workspaceFactor(f));
      itemMap.set(f.id, f);
    });
    graphFacts.forEach((f, idx) => {
      if (isExpiredFact(f)) return;
      rrfMap.set(f.id, (rrfMap.get(f.id) || 0) + (0.85 / (rrfK + idx + 1)) * workspaceFactor(f));
      if (!itemMap.has(f.id)) itemMap.set(f.id, f);
    });

    const facts = [...rrfMap.entries()]
      .map(([id, score]) => {
        const it = itemMap.get(id);
        return it ? { ...it, score } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxFacts);

    let sessions = [];
    if (maxSessions > 0) {
      try {
        const res = querySessionIndex(db, { query, limit: maxSessions });
        sessions = Array.isArray(res.results) ? res.results : [];
      } catch {
        sessions = [];
      }
    }

    if (facts.length === 0 && sessions.length === 0 && !anchor) {
      return { text: '', items: [], count: 0, skipped: false };
    }

    for (const f of facts) {
      if (f.id) db.recordFactHit(f.id);
    }

    const lines = anchor ? [anchor, '[自动召回相关记忆]'] : ['[自动召回相关记忆]'];
    const items = anchor ? [{ kind: 'checkpoint', text: anchor }] : [];
    let used = lines.join('\n').length;

    for (const f of facts) {
      const via = f.via === 'graph-1hop' ? '·图谱' : '';
      const line = `- (${f.track || f.target}${via}) ${f.entry || f.content}`;
      if (used + line.length + 1 > maxChars) break;
      lines.push(line);
      used += line.length + 1;
      items.push({ kind: 'fact', id: f.id, track: f.track || f.target, text: f.entry || f.content, score: f.score, via: f.via || 'rrf' });
    }

    for (const s of sessions) {
      const snippet = String(s.snippet || '').replace(/\s+/g, ' ').slice(0, 180);
      const line = `- (历史会话 ${s.session_id.slice(0, 8)}) ${snippet}`;
      if (used + line.length + 1 > maxChars) break;
      lines.push(line);
      used += line.length + 1;
      items.push({ kind: 'session', session_id: s.session_id, message_id: s.message_id, text: snippet, score: s.score });
    }

    if (items.length === 0) return { text: '', items: [], count: 0, skipped: false };
    return {
      text: lines.join('\n'),
      items,
      count: items.length,
      skipped: false,
    };
  }

  return { prefetch, isTrivialPrompt, rewriteQuery, setRecoveryAnchor };
}
