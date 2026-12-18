/**
 * src/extractor.js — 增强版 L1 零成本规则抽取（10 类高信噪比模式）+ L2 异步辅助模型抽取 + 压缩前强一致落盘。
 *
 * 结合每日预算熔断器（consumeAuxBudget）与冲突检测（supersedes），确保零失控消耗、零重复噪音。
 */

const L1_RULES = [
  // 1. 中文显式长期偏好（user）
  {
    track: 'user',
    category: 'preference',
    confidence: 0.9,
    re: /(?:以后(?:都|请)?|今后|平时|我(?:偏好|习惯|喜欢|常用))[\s：:]*([^\n。！？!?]{5,140})/,
  },
  // 2. 英文显式偏好（user）
  {
    track: 'user',
    category: 'preference',
    confidence: 0.88,
    re: /\b(?:i prefer|i always use|please always|from now on)\s+([^\n.!?]{5,140})/i,
  },
  // 3. 中文强制约束 / 禁止项（key）
  {
    track: 'key',
    category: 'constraint',
    confidence: 0.92,
    re: /(?:请记住|记住|务必记住|千万不要|绝对不要|必须遵守|禁止)[\s：:，,]*([^\n。！？!?]{5,150})/,
  },
  // 4. 英文强制约束 / 禁止项（key）
  {
    track: 'key',
    category: 'constraint',
    confidence: 0.9,
    re: /\b(?:remember that|never|must always|do not ever)\s+([^\n.!?]{5,150})/i,
  },
  // 5. 纠错反馈（“不是 X 而是 Y” / “不要用 X，改用 Y” / “你又忘了…” / “别再…” / “不用一直…”）（key）
  {
    track: 'key',
    category: 'correction',
    confidence: 0.88,
    re: /(?:不要用|别用|不是)[^\n。！？!?]{1,40}(?:而是|改用|换成)[^\n。！？!?]{2,100}|(?:你又忘了|别再|以后别|不要一直|不用一直)[\s：:，,]*([^\n。！？!?]{4,120})/,
  },
  // 6. 开发环境 / 系统路径事实（memory）
  {
    track: 'memory',
    category: 'environment',
    confidence: 0.85,
    re: /(?:本机|本地|环境|仓库|目录)(?:在|是|位于|使用)[\s：:]*([^\n。！？!?]{5,140})/,
  },
  // 7. 项目技术选型 / 架构决策（key）
  {
    track: 'key',
    category: 'decision',
    confidence: 0.86,
    re: /(?:项目|架构|方案|底层)(?:采用|决定用|统一用|改为)[\s：:]*([^\n。！？!?]{5,140})/,
  },
  // 8. 沟通语言 / 风格约定（user）
  {
    track: 'user',
    category: 'preference',
    confidence: 0.88,
    re: /(?:用中文|简洁回复|先列计划|先给方案|不要废话)[^\n。！？!?]{0,80}/,
  },
  // 9. 账号/工具栈声明（user）
  {
    track: 'user',
    category: 'environment',
    confidence: 0.84,
    re: /\b(?:my stack is|i am using|we use|running on)\s+([^\n.!?]{5,120})/i,
  },
  // 10. 关键命令 / 端口 / URL 约定（memory）
  {
    track: 'memory',
    category: 'environment',
    confidence: 0.82,
    re: /(?:端口是|地址是|启动命令是|测试命令是)[\s：:]*([^\n。！？!?]{3,120})/,
  },
];

function extractSimpleEntity(text) {
  const m = String(text).match(/\b([A-Z][A-Za-z0-9_.-]{2,30}|[a-z]+-[a-z0-9-]{2,30})\b/);
  return m ? m[1] : '';
}

const INJECTED_BLOCK_RE = /(?:<!--\s*dsh-muninn:[a-z0-9_-]+:start\s*-->[\s\S]*?<!--\s*dsh-muninn:[a-z0-9_-]+:end\s*-->|<soul>[\s\S]*?<\/soul>|<memory-snapshot>[\s\S]*?<\/memory-snapshot>|^[ \t]*\[自动召回相关记忆\](?:\n[^\n]+)*|^[ \t]*\[Skill Nudge\][^\n]*|\[plugin:[a-z0-9_-]+\][^\n]*)/gim;

/** 判断整段文本是否是插件自身注入的运行时快照/上下文（例如 memory:snapshot / memory:skill-nudge）。 */
export function isInjectedContextText(text) {
  const s = String(text ?? '').trim().replace(/\r\n/g, '\n');
  if (/^Persistent memory is injected as a runtime context message\.(?: When its contents change,|\n\n|$)/.test(s)) return true;
  if (/^═{46}\n[^\n]+ \[\d+% — [^\n]+ chars[^\n]*\]\n═{46}\n/.test(s)) return true;
  if (/^={2,} *(?:MEMORY|USER PROFILE|KEY|PROJECT|DAILY)\b/.test(s) && s.includes('\n§\n')) return true;
  return /^(?:\[Skill Nudge\][^\n]*|\[自动召回相关记忆\](?:\n[^\n]+)*)$/.test(s);
}

/** 剥离插件自身注入的 SOUL / 记忆快照 / 召回块，杜绝自我回声室二次蒸馏。 */
export function stripInjectedBlocks(text) {
  const raw = String(text ?? '');
  if (isInjectedContextText(raw)) return '';
  return raw.replace(/\r\n/g, '\n').replace(INJECTED_BLOCK_RE, ' ').trim();
}

/** L1 零成本规则抽取：从用户输入中提取 10 类高价值事实与约束。 */
export function extractFactsL1(userText) {
  const s = stripInjectedBlocks(userText);
  if (!s || s.length < 5) return [];
  const results = [];
  const seen = new Set();

  for (const rule of L1_RULES) {
    const m = s.match(rule.re);
    if (!m) continue;
    const raw = (m[0] || m[1] || '').trim().replace(/^[\s：:，,]+/, '');
    if (raw.length < 5 || raw.length > 180) continue;
    if (raw.includes('§')) continue;
    const key = `${rule.track}:${raw}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      track: rule.track,
      category: rule.category,
      content: raw,
      entity: extractSimpleEntity(raw),
      confidence: rule.confidence,
      source: 'extractor-l1',
    });
  }
  return results;
}

/** L2 可选异步辅助模型抽取（兼容 OpenAI Chat Completions / Ollama /v1/chat/completions）。 */
export async function extractFactsL2(messages, { endpoint, apiKey, model = 'gpt-4o-mini', signal } = {}) {
  if (!endpoint || !Array.isArray(messages) || messages.length === 0) return { facts: [], relations: [] };
  const transcript = messages
    .slice(-8)
    .map((m) => `${m.role || 'user'}: ${stripInjectedBlocks(m.content || '').slice(0, 500)}`)
    .filter((line) => line.length > 8)
    .join('\n');

  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;

  const body = {
    model,
    temperature: 0,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'Extract durable user preferences, project facts, constraints, and entity relations. Return JSON: {"facts":[{"track":"memory|user|key","category":"fact|preference|constraint|decision","content":"<=160 chars","entity":"optional","confidence":0.0-1.0}],"relations":[{"src":"entityA","rel":"uses|prefers|depends_on|part_of","dst":"entityB"}]}. Return empty arrays if nothing durable.',
      },
      { role: 'user', content: transcript },
    ],
  };

  try {
    const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body), signal });
    if (!res.ok) return { facts: [], relations: [] };
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw !== 'string') return { facts: [], relations: [] };
    const parsed = JSON.parse(raw);
    const facts = Array.isArray(parsed?.facts)
      ? parsed.facts
          .filter((f) => f && typeof f.content === 'string' && f.content.trim().length >= 6 && !f.content.includes('§'))
          .map((f) => ({
            track: ['memory', 'user', 'key', 'project', 'daily'].includes(f.track) ? f.track : 'memory',
            category: String(f.category || 'fact'),
            content: f.content.trim().slice(0, 180),
            entity: String(f.entity || extractSimpleEntity(f.content)),
            confidence: Math.max(0, Math.min(1, Number(f.confidence) || 0.75)),
            source: 'extractor-l2',
          }))
      : [];
    const relations = Array.isArray(parsed?.relations)
      ? parsed.relations.filter((r) => r && r.src && r.dst && r.rel)
      : [];
    return { facts, relations };
  } catch {
    return { facts: [], relations: [] };
  }
}

export function createExtractor({ store, db, vectorStore, graphRag, engineConfig, auxModel } = {}) {
  function resolveAux() {
    if (engineConfig && typeof engineConfig.getRaw === 'function') {
      const cfg = engineConfig.getRaw();
      if (cfg.auxEndpoint) {
        return { endpoint: cfg.auxEndpoint, apiKey: cfg.auxApiKey, model: cfg.auxModel || 'gpt-4o-mini' };
      }
    }
    return auxModel?.endpoint ? auxModel : null;
  }

  async function persistFacts(facts, relations = []) {
    let added = 0;
    for (const f of facts) {
      if ((f.confidence ?? 0.8) < 0.75) continue;
      let target = f.track;
      if (store && Array.isArray(store.targets) && !store.targets.includes(target)) target = 'memory';
      let persisted = false;
      if (store && typeof store.add === 'function') {
        try {
          const res = store.add(target, f.content, { source: f.source || 'extractor' });
          if (res && res.success) persisted = true;
        } catch {
          /* ignore */
        }
      }
      if (db && (persisted || !store)) {
        const id = db.upsertFact({
          track: target,
          category: f.category,
          content: f.content,
          entity: f.entity,
          trust_score: f.confidence,
          source: f.source,
        });
        if (id && graphRag && typeof graphRag.indexFactGraph === 'function') {
          graphRag.indexFactGraph(id, f.content, target);
        } else if (f.entity) {
          db.upsertEntity(f.entity, 'concept');
        }
        if (id && vectorStore && typeof vectorStore.indexFact === 'function') {
          void vectorStore.indexFact(id, f.content).catch(() => undefined);
        }
        added += 1;
      } else if (persisted) {
        added += 1;
      }
    }
    if (db && relations.length > 0) {
      for (const r of relations) {
        const sId = db.upsertEntity(r.src, 'concept');
        const dId = db.upsertEntity(r.dst, 'concept');
        if (sId && dId) db.upsertRelation(sId, dId, String(r.rel || 'related'), 1.0);
      }
    }
    return added;
  }

  async function syncTurn({ userText = '', assistantText = '', messages = [] } = {}, { signal } = {}) {
    if (signal?.aborted) return { extracted: 0 };
    const candidates = [...extractFactsL1(userText)];
    let relations = [];
    const aux = resolveAux();
    if (aux && !signal?.aborted && (!engineConfig || engineConfig.consumeAuxBudget())) {
      const turnMsgs =
        messages.length > 0
          ? messages
          : [
              ...(userText ? [{ role: 'user', content: userText }] : []),
              ...(assistantText ? [{ role: 'assistant', content: assistantText }] : []),
            ];
      const l2 = await extractFactsL2(turnMsgs, { ...aux, signal });
      candidates.push(...l2.facts);
      relations = l2.relations;
    }
    if (signal?.aborted || (candidates.length === 0 && relations.length === 0)) return { extracted: 0 };
    const extracted = await persistFacts(candidates, relations);
    return { extracted };
  }

  async function onPreCompress({ sessionId = 'default', messages = [], turnCount = 0 } = {}, { signal } = {}) {
    const userMsgs = Array.isArray(messages) ? messages.filter((m) => m && m.role === 'user') : [];
    const candidates = [];
    for (const m of userMsgs.slice(-12)) {
      candidates.push(...extractFactsL1(m.content));
    }
    let relations = [];
    const aux = resolveAux();
    if (aux && messages.length > 0 && !signal?.aborted && (!engineConfig || engineConfig.consumeAuxBudget())) {
      const l2 = await extractFactsL2(messages.slice(-12), { ...aux, signal });
      candidates.push(...l2.facts);
      relations = l2.relations;
    }
    const extracted = await persistFacts(candidates, relations);

    // 生成紧凑的压缩后恢复摘要（≤ 400 字），供压缩后首轮自动恢复锚点使用
    const highlights = candidates
      .slice(0, 4)
      .map((c) => `- (${c.track}) ${c.content}`)
      .join('\n');
    const summary = highlights
      ? `[压缩前检查点 · 已落盘 ${extracted} 条]\n${highlights}`.slice(0, 400)
      : `Pre-compress checkpoint: scanned ${messages.length} messages, extracted ${extracted} durable facts.`;
    const checkpointId = db ? db.recordCheckpoint({ sessionId, kind: 'pre_compress', turnCount, summary }) : null;
    return { checkpointId, extracted, summary };
  }

  return { syncTurn, onPreCompress, extractFactsL1, extractFactsL2 };
}
