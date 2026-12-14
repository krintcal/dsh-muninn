/**
 * src/skill-nudge.js — Hermes 风格「复杂任务自主沉淀技能」触发器。
 *
 * 设计要点（零额外 LLM 成本、零前缀缓存污染）：
 *  1. 独立注册轻量 `memory:skill-nudge` context（不污染 9000 字主快照）；
 *  2. 按 sessionId 严格隔离状态，绝不跨会话/子代理/后台 review 串扰；
 *  3. 单轮 tool/call 达到阈值（默认 >= 6）或经历「报错 -> 换策略成功」时，在下一轮注入一次性提醒；
 *  4. 若本轮已调用 skill_manage(create/patch/write_file) 或撞上 review.due，自动静默让位并重置冷却。
 */
import { isReviewSession } from './review-registry.js';

const BENIGN_MISS_TOOLS = new Set(['read_file', 'view_file', 'search', 'grep_search', 'find_by_name', 'list_dir', 'glob']);
const SKILL_WRITE_ACTIONS = new Set(['create', 'patch', 'write_file']);
const MAX_SESSIONS = 24;

function isSubagentSession(session) {
  if (!session || typeof session !== 'object') return false;
  return (
    session.isSubagent === true ||
    Boolean(session.parentSessionId) ||
    Boolean(session.parentId) ||
    session.role === 'subagent'
  );
}

export function createSkillNudger({
  ctx,
  enabled = true,
  minTools = 6,
  cooldownTurns = 8,
  errorRecovery = true,
} = {}) {
  const cfg = {
    enabled: enabled !== false,
    minTools: Math.max(2, Number(minTools) || 6),
    cooldownTurns: Math.max(1, Number(cooldownTurns) || 8),
    errorRecovery: errorRecovery !== false,
  };

  // sid -> { turnsSinceNudge, toolCalls, hadError, recoveredAfterError, wroteSkill, callNames: Map<id,name>, pending }
  const sessions = new Map();
  let disposed = false;

  function getOrCreate(sid) {
    let st = sessions.get(sid);
    if (st) {
      sessions.delete(sid);
      sessions.set(sid, st);
    } else {
      if (sessions.size >= MAX_SESSIONS) {
        const oldest = sessions.keys().next().value;
        if (oldest) sessions.delete(oldest);
      }
      st = {
        turnsSinceNudge: cfg.cooldownTurns,
        toolCalls: 0,
        hadError: false,
        recoveredAfterError: false,
        wroteSkill: false,
        callNames: new Map(),
        pending: null,
      };
      sessions.set(sid, st);
    }
    return st;
  }

  function onSessionEvent(session, event) {
    if (disposed || !cfg.enabled) return;
    if (!event && session?.event) ({ session, event } = session);
    const sid = String(typeof session === 'string' ? session : session?.id || session?.sessionId || '').trim();
    if (!sid || isReviewSession(sid) || isSubagentSession(session)) return;
    const type = String(event?.type ?? '');
    if (!['turn/start', 'turn/end', 'tool/call', 'tool/result'].includes(type)) return;
    const st = getOrCreate(sid);
    const data = event.data ?? event;
    if (type === 'turn/end' && st.ended) return;
    if (type === 'tool/result' && st.ended) return;
    if (type === 'turn/start' || (type === 'tool/call' && st.ended)) st.ended = false;

    if (type === 'turn/start') {
      st.toolCalls = 0;
      st.hadError = false;
      st.recoveredAfterError = false;
      st.wroteSkill = false;
      st.callNames.clear();
      return;
    }

    if (type === 'tool/call') {
      const call = data.call ?? data.toolCall ?? data;
      const toolName = String(call.name ?? call.toolName ?? call.tool ?? '').trim().slice(0, 128);
      const callId = String(call.callId ?? call.toolCallId ?? call.id ?? data.callId ?? '').slice(0, 256);
      if (callId && st.callNames.size >= 256) st.callNames.delete(st.callNames.keys().next().value);
      if (callId && toolName) st.callNames.set(callId, toolName);
      st.toolCalls += 1;
      if (toolName === 'skill_manage') {
        const args = call.arguments ?? call.args ?? call.input ?? {};
        const act = typeof args === 'string' ? args : String(args?.action ?? '');
        if (SKILL_WRITE_ACTIONS.has(act) || /"action"\s*:\s*"(create|patch|write_file)"/.test(act)) {
          st.wroteSkill = true;
        }
      }
      return;
    }

    if (type === 'tool/result') {
      const msg = data.message ?? data.result ?? data;
      const callId = String(msg.callId ?? msg.toolCallId ?? data.callId ?? data.toolCallId ?? data.id ?? '').slice(0, 256);
      const toolName = String(msg.toolName ?? msg.name ?? data.toolName ?? data.name ?? st.callNames.get(callId) ?? '').trim();
      st.callNames.delete(callId);
      const isErr = Boolean(msg.isError ?? data.isError ?? msg.error ?? data.error) || msg.success === false || msg.ok === false;
      if (isErr) {
        if (!BENIGN_MISS_TOOLS.has(toolName)) {
          st.hadError = true;
          st.recoveredAfterError = false;
        }
      } else if (st.hadError) {
        st.recoveredAfterError = true;
      }
      return;
    }

    if (type === 'turn/end') {
      st.ended = true;
      st.callNames.clear();
      const { toolCalls, recoveredAfterError, wroteSkill } = st;
      st.toolCalls = 0;
      st.hadError = st.recoveredAfterError = st.wroteSkill = false;
      if (data.aborted || data.cancelled || data.error) {
        st.pending = null;
        return;
      }
      if (wroteSkill) {
        st.turnsSinceNudge = 0;
        st.pending = null;
        return;
      }
      st.turnsSinceNudge += 1;
      const hitToolThreshold = toolCalls >= cfg.minTools;
      const hitRecovery = cfg.errorRecovery && recoveredAfterError && toolCalls >= 3;
      if ((hitToolThreshold || hitRecovery) && st.turnsSinceNudge >= cfg.cooldownTurns) {
        st.pending = {
          toolCalls,
          recoveredAfterError: hitRecovery,
          armedAt: Date.now(),
        };
        st.turnsSinceNudge = 0;
      }
    }
  }

  let disposeListener = null;
  if (typeof ctx?.on === 'function') {
    disposeListener = ctx.on('session/event', onSessionEvent, { global: true });
  }

  function renderContext(session, { reviewDue = false } = {}) {
    if (!cfg.enabled || reviewDue) return '';
    const sid = String(typeof session === 'string' ? session : session?.id || session?.sessionId || '').trim();
    if (!sid || isReviewSession(sid) || isSubagentSession(session)) return '';
    const st = sessions.get(sid);
    if (!st || !st.pending) return '';
    const note = st.pending;
    st.pending = null;
    const reason = note.recoveredAfterError
      ? `completed a ${note.toolCalls}-step workflow with error recovery`
      : `completed a ${note.toolCalls}-step multi-tool workflow`;
    return (
      `[Skill Nudge] You just ${reason}. If this procedure is reusable for future tasks, ` +
      'distill it into a concise SKILL.md via `skill_manage(action="create"|"patch", name, description, category, body)`. ' +
      'Skip one-off fixes; prefer patching an existing skill over creating a near-duplicate.'
    );
  }

  function updateConfig(patch = {}) {
    if (typeof patch.enabled === 'boolean') cfg.enabled = patch.enabled;
    if (!cfg.enabled) sessions.clear();
    if (patch.minTools !== undefined) cfg.minTools = Math.max(2, Number(patch.minTools) || 6);
    if (patch.cooldownTurns !== undefined) cfg.cooldownTurns = Math.max(1, Number(patch.cooldownTurns) || 8);
    if (typeof patch.errorRecovery === 'boolean') cfg.errorRecovery = patch.errorRecovery;
  }

  function getState() {
    return { ...cfg, trackedSessions: sessions.size };
  }

  function dispose() {
    disposed = true;
    try {
      disposeListener?.();
    } catch {
      /* ignore */
    }
    disposeListener = null;
    sessions.clear();
  }

  return { onSessionEvent, renderContext, updateConfig, getState, dispose };
}
