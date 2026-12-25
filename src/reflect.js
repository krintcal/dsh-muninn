/**
 * src/reflect.js — 认知反思引擎（对齐 Hermes Hindsight / Honcho `reflect`）。
 *
 * 定期或按需汇总高频事实、实体图谱簇与近期日志，提炼高阶用户画像/项目洞察：
 *  - 默认零成本离线模式：基于实体聚簇 + 分类统计生成结构化反思摘要；
 *  - 配置 `auxEndpoint` 时：调用辅助 LLM（受每日预算熔断保护）做深度认知归纳；
 *  - 提炼结果可推送到 `suggestions` 队列供用户安全采纳。
 */

export function createReflector({ db, engineConfig, suggestions, auxModel, hostReflect, store, settingsStore } = {}) {
  function resolveAux() {
    if (engineConfig && typeof engineConfig.getRaw === 'function') {
      const cfg = engineConfig.getRaw();
      if (cfg.auxEndpoint) {
        return { endpoint: cfg.auxEndpoint, apiKey: cfg.auxApiKey, model: cfg.auxModel || 'gpt-4o-mini' };
      }
    }
    return auxModel?.endpoint ? auxModel : null;
  }

  const SELF_REFLECT_RE = /^(?:高频偏好汇总（|关键约束（|围绕\s+\S+\s+沉淀了)/;

  function localReflect(facts, topic = '') {
    const byTrack = new Map();
    const byEntity = new Map();
    for (const f of facts) {
      const text = String(f.content || '').trim();
      if (!text || SELF_REFLECT_RE.test(text)) continue;
      if (topic && !text.toLowerCase().includes(topic.toLowerCase())) continue;
      if (!byTrack.has(f.track)) byTrack.set(f.track, []);
      byTrack.get(f.track).push(f);
      if (f.entity) {
        if (!byEntity.has(f.entity)) byEntity.set(f.entity, []);
        byEntity.get(f.entity).push(f);
      }
    }

    const insights = [];
    // 1. 高频用户偏好归纳
    const userFacts = (byTrack.get('user') || []).slice(0, 5);
    if (userFacts.length >= 2) {
      insights.push({
        track: 'user',
        title: '用户核心偏好画像',
        summary: `高频偏好汇总（${userFacts.length} 条）：${userFacts.map((f) => f.content.slice(0, 48)).join('；')}`,
        evidenceCount: userFacts.length,
      });
    }

    // 2. 关键约束与项目决策归纳
    const keyFacts = (byTrack.get('key') || []).slice(0, 5);
    if (keyFacts.length >= 2) {
      insights.push({
        track: 'key',
        title: '核心架构与约束共识',
        summary: `关键约束（${keyFacts.length} 条）：${keyFacts.map((f) => f.content.slice(0, 48)).join('；')}`,
        evidenceCount: keyFacts.length,
      });
    }

    // 3. 实体聚簇洞察（关联 ≥ 2 条记忆的热点实体）
    const topEntities = [...byEntity.entries()]
      .filter(([, list]) => list.length >= 2)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 3);
    for (const [ent, list] of topEntities) {
      insights.push({
        track: 'memory',
        entity: ent,
        title: `热点主题「${ent}」`,
        summary: `围绕 ${ent} 沉淀了 ${list.length} 条记忆：${list.slice(0, 3).map((f) => f.content.slice(0, 42)).join('；')}`,
        evidenceCount: list.length,
      });
    }

    // 4. 若记忆较少但有条目，给出简洁总览
    if (insights.length === 0 && facts.length > 0) {
      const top = facts.slice(0, 3);
      insights.push({
        track: top[0].track || 'memory',
        title: topic ? `关于「${topic}」的记忆摘要` : '近期记忆要点',
        summary: top.map((f) => f.content.slice(0, 60)).join('；'),
        evidenceCount: top.length,
      });
    }

    return insights;
  }

  async function llmReflect(facts, topic, aux) {
    const headers = { 'content-type': 'application/json' };
    if (aux.apiKey) headers.authorization = `Bearer ${aux.apiKey}`;
    const lines = facts.slice(0, 40).map((f) => `[${f.track}${f.pinned ? '/pinned' : ''}] ${f.content}`).join('\n');
    const body = {
      model: aux.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Synthesize these fragmented agent memory notes into 2-4 high-level, actionable insights (user profile, recurring constraints, project patterns). Return JSON: {"insights":[{"track":"user|key|memory","title":"short title","summary":"<=160 chars concise synthesis"}]}.',
        },
        { role: 'user', content: `${topic ? `Focus topic: ${topic}\n` : ''}${lines}` },
      ],
    };
    try {
      const res = await fetch(aux.endpoint, { method: 'POST', headers, body: JSON.stringify(body) });
      if (!res.ok) return null;
      const data = await res.json();
      const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
      if (!Array.isArray(parsed?.insights) || parsed.insights.length === 0) return null;
      return parsed.insights
        .filter((x) => x && typeof x.summary === 'string' && x.summary.trim().length >= 8)
        .map((x) => ({
          track: ['user', 'key', 'memory'].includes(x.track) ? x.track : 'memory',
          title: String(x.title || '认知反思'),
          summary: x.summary.trim().slice(0, 180),
          evidenceCount: facts.length,
        }));
    } catch {
      return null;
    }
  }

  async function reflect({ topic = '', enqueueSuggestions = false, deliveryMode } = {}) {
    if (!db) return { mode: 'local', factsAnalyzed: 0, insights: [], enqueued: 0, autoWritten: 0, skipped: 0 };
    const facts = db.listFacts(200);
    if (facts.length === 0) return { mode: 'local', factsAnalyzed: 0, insights: [], enqueued: 0, autoWritten: 0, skipped: 0 };

    let mode = 'local';
    let insights = null;
    const engineMode = settingsStore?.get?.()?.ruminateEngineMode === 'local' ? 'local' : 'ai';
    if (engineMode !== 'local') {
      const aux = resolveAux();
      if (aux && (!engineConfig || engineConfig.consumeAuxBudget())) {
        insights = await llmReflect(facts, topic, aux);
        if (insights) mode = 'llm';
      }
      if (!insights && typeof hostReflect === 'function') {
        try {
          const hostRes = await hostReflect(facts, topic);
          if (Array.isArray(hostRes) && hostRes.length > 0) {
            insights = hostRes;
            mode = 'host-llm';
          }
        } catch {
          /* fall back to local */
        }
      }
    }
    if (!insights) {
      insights = localReflect(facts, topic);
    }

    const effectiveDelivery =
      deliveryMode === 'auto' || deliveryMode === 'suggest'
        ? deliveryMode
        : settingsStore?.get?.()?.insightDeliveryMode === 'auto'
          ? 'auto'
          : 'suggest';

    let enqueued = 0;
    let autoWritten = 0;
    let skipped = 0;
    if (enqueueSuggestions) {
      for (const ins of insights.slice(0, 3)) {
        const text = ins.summary.replace(/§/g, ' ').trim();
        if (text.length < 8) continue;
        if (effectiveDelivery === 'auto' && store && typeof store.add === 'function') {
          try {
            const target = store.targets?.includes(ins.track) ? ins.track : 'memory';
            store.lastSource = 'autonomous';
            const res = store.add(target, text);
            if (res && res.success !== false && !String(res.message || '').includes('already exists')) {
              autoWritten += 1;
            } else {
              // 0.26.0：被写入门拦下或已存在的，如实计数，不再静默无痕。
              skipped += 1;
            }
          } catch {
            // 近似重复或配额约束时不污染记忆库，但要让调用方看得见被拒了几条。
            skipped += 1;
          }
        } else if (suggestions && typeof suggestions.enqueue === 'function') {
          try {
            suggestions.enqueue({ target: ins.track, text, source: 'reflect' });
            enqueued += 1;
          } catch {
            /* ignore */
          }
        }
      }
    }

    return { mode, factsAnalyzed: facts.length, insights, enqueued, autoWritten, skipped };
  }

  return { reflect };
}
