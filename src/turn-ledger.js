/**
 * 0.26.0 A1：回合记忆账本。
 *
 * 记录「每个会话的每一轮，记忆被读了什么、写了什么」，供聊天区的回合记忆栏显示。
 * 纯内存环形缓冲——这是 UI 状态，不是记忆本体，不落盘、不进注入。
 *
 * 事件形状已在 DSH 0.2.2-rc.5 核实（dsh-tools/lib/pipeline.js）：
 *   tool/call   → data { turn, step, callId, name, arguments }
 *   tool/result → data { turn, step, message: { callId, content, isError } }
 * 所以回合号直接取 data.turn，不需要自己跟踪 turn/start。
 */

const MEMORY_TOOLS = new Set(['memory', 'memory_review_status']);
const READ_ACTIONS = new Set(['search', 'search_sessions', 'graph_search', 'graph_expand', 'list_pending']);
const WRITE_ACTIONS = new Set(['add', 'patch', 'remove', 'replace', 'suggest', 'stage', 'apply_pending', 'discard_pending']);

/** arguments 可能是对象，也可能是尚未解析的 JSON 字符串。 */
function parseArgs(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      const v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  }
  return {};
}

/** 从一次 memory 调用里提炼「动作 + 轨道 + 条数」。batch 走 operations。 */
function describe(args) {
  const ops = Array.isArray(args.operations) ? args.operations : null;
  if (ops && ops.length > 0) {
    const actions = [...new Set(ops.map((o) => String(o?.action ?? '')).filter(Boolean))];
    const kind = actions.some((a) => WRITE_ACTIONS.has(a)) ? 'write' : 'read';
    return { action: actions.join('+') || 'batch', kind, count: ops.length, batch: true };
  }
  const action = String(args.action ?? '');
  if (!action) return null;
  const kind = WRITE_ACTIONS.has(action) ? 'write' : READ_ACTIONS.has(action) ? 'read' : 'other';
  return { action, kind, count: 1, batch: false };
}

export function createTurnLedger({ maxSessions = 20, maxPerSession = 240 } = {}) {
  /** sid -> { items: [], calls: Map<callId, item> } */
  const sessions = new Map();

  function bucket(sid) {
    let b = sessions.get(sid);
    if (!b) {
      b = { items: [], calls: new Map() };
      sessions.set(sid, b);
      // 会话数超限时淘汰最早插入的（Map 保持插入序）
      while (sessions.size > maxSessions) {
        const oldest = sessions.keys().next().value;
        if (oldest === sid) break;
        sessions.delete(oldest);
      }
    }
    return b;
  }

  function push(sid, item) {
    const b = bucket(sid);
    b.items.push(item);
    if (b.items.length > maxPerSession) b.items.splice(0, b.items.length - maxPerSession);
    return item;
  }

  return {
    /** 直接喂 ctx.on('session/event') 的回调参数。任何异常都不该冒泡到对话。 */
    observe(session, event) {
      try {
        const type = event?.type;
        if (type !== 'tool/call' && type !== 'tool/result') return;
        const sid = String(session?.id || session?.sessionId || 'default');
        const data = event?.data ?? {};

        if (type === 'tool/call') {
          if (!MEMORY_TOOLS.has(String(data.name ?? ''))) return;
          const args = parseArgs(data.arguments);
          const desc = describe(args);
          if (!desc) return;
          const item = push(sid, {
            turn: Number(data.turn) || 0,
            step: Number(data.step) || 0,
            seq: Number(event?.seq) || 0,
            ts: Number(event?.time) || Date.now(),
            tool: String(data.name),
            callId: data.callId ?? null,
            target: typeof args.target === 'string' ? args.target : null,
            ...desc,
            ok: null,
          });
          if (item.callId != null) bucket(sid).calls.set(String(item.callId), item);
          return;
        }

        // tool/result：回填成功与否，让记忆栏能区分「写成功」和「被门拦下」
        const msg = data.message ?? {};
        const callId = msg.callId != null ? String(msg.callId) : null;
        if (!callId) return;
        const item = sessions.get(sid)?.calls.get(callId);
        if (!item) return;
        item.ok = msg.isError !== true;
      } catch {
        /* 账本失败绝不影响对话 */
      }
    },

    /** 取某会话全部记录（面板/路由用）。 */
    forSession(sid) {
      const b = sessions.get(String(sid));
      return b ? b.items.map((x) => ({ ...x })) : [];
    },

    /** 按回合聚合：回合记忆栏只要这一轮的。 */
    forTurn(sid, turn) {
      const t = Number(turn);
      return this.forSession(sid).filter((x) => x.turn === t);
    },

    /** 回合汇总：读了几次、写了几条、被拒几条。 */
    summary(sid, turn) {
      const items = this.forTurn(sid, turn);
      let reads = 0; let written = 0; let rejected = 0;
      const targets = new Set();
      for (const it of items) {
        if (it.kind === 'read') reads += 1;
        if (it.kind === 'write') {
          if (it.ok === false) rejected += it.count;
          else written += it.count;
        }
        if (it.target) targets.add(it.target);
      }
      return { turn: Number(turn) || 0, total: items.length, reads, written, rejected, targets: [...targets].sort() };
    },

    /** 测试与诊断用。 */
    _sessions: () => [...sessions.keys()],
  };
}
