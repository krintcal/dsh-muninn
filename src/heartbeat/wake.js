/**
 * dsh-muninn 心跳唤醒引擎（零依赖 Node ESM）。
 *
 * 工程铁律：
 *   1. 心跳只负责敲醒到期的期待点，不替会话决定回复内容；
 *   2. 精确一次：每个 (id, revision) 先落盘 dispatching + request_id 再注入宿主，最多敲一次；
 *   3. 异常保守：宿主抛错/超时/返回假值时记 unknown + 启动指数退避（上限 360 分钟），绝不重发原请求；
 *   4. 回执分离：区分宿主 accepted 与投递 delivered / failed / unknown，绝不把 accepted 当作已送达/已读；
 *   5. 真人解锁：仅真人用户消息可自动解除 waiting_reply，排除自身/机器人/内部消息。
 */
import crypto from 'node:crypto';
import {
  MAX_BACKOFF_MINUTES,
  appendDiagnostic,
  createHeartbeatStore,
  isValidExpectId,
  localDateKey,
  normalizeConfig,
  sanitizePokeText,
} from './store.js';
import { dispatchKey, evaluateGate } from './gate.js';

const DEFAULT_POLL_MS = 60_000;
const INITIAL_BACKOFF_MINUTES = 15;

export function buildWakePrompt({ expectation, pokeText = '' }) {
  const lines = [
    '[heartbeat-wake]',
    `期待点 ID: ${expectation.id} (rev ${expectation.revision || 1})`,
    `到期时间: ${expectation.due_at}`,
  ];
  if (expectation.why) {
    lines.push(`当时留下的跟进理由: ${expectation.why}`);
  }
  if (pokeText) {
    lines.push(`附加敲醒提示: ${pokeText}`);
  }
  lines.push(
    '说明：这是一次按约定时间触发的心跳提醒。请结合本会话上下文自行判断是否需要联系对方以及说什么；若当前不适合打扰，可保持沉默或仅记录后续计划。',
  );
  return lines.join('\n');
}

export function createHeartbeatEngine({
  dir,
  heartDir,
  statePath,
  inject,
  now = () => new Date(),
  pollIntervalMs = DEFAULT_POLL_MS,
  onStatusChange,
} = {}) {
  const store = createHeartbeatStore({ dir, heartDir, statePath });
  let timer = null;
  let ticking = false;

  function currentNow(override) {
    if (override instanceof Date) return override;
    if (override !== undefined && override !== null) return new Date(override);
    return now();
  }

  function reconcilePendingReceipts(state, nowDate) {
    const deadlineMin = Number(state.config?.receipt_deadline_minutes || 10);
    const deadlineMs = deadlineMin * 60_000;
    const nowMs = nowDate.getTime();
    let changed = false;
    for (const entry of Object.values(state.dispatched || {})) {
      if (!entry || entry.status !== 'accepted' || entry.delivery_status !== 'pending') continue;
      const atMs = Date.parse(entry.at || '');
      if (!Number.isFinite(atMs)) continue;
      if (nowMs - atMs >= deadlineMs) {
        entry.delivery_status = 'unknown';
        changed = true;
        if (entry.request_id) {
          const prev = store.readReceipt(entry.request_id);
          if (prev) {
            store.writeReceipt(entry.request_id, {
              ...prev,
              delivery_status: 'unknown',
              reason: 'receipt_deadline_exceeded',
              at: nowDate.toISOString(),
            });
          }
          if (state.last_inject && state.last_inject.request_id === entry.request_id) {
            state.last_inject.delivery_status = 'unknown';
          }
          appendDiagnostic(state, 'receipt_deadline_unknown', entry.request_id, nowDate);
        }
      }
    }
    return changed;
  }

  async function tick(nowOverride) {
    if (ticking) return { ok: true, skipped: 'busy' };
    ticking = true;
    try {
      const nowDate = currentNow(nowOverride);
      const { state, corrupt, corrupt_backup } = store.loadState(nowDate);
      if (corrupt) {
        return { ok: false, reason: 'STATE_CORRUPT', corrupt_backup };
      }

      const expectations = store.listExpectations();
      let stateDirty = reconcilePendingReceipts(state, nowDate);

      const gate = evaluateGate({ state, corrupt: false, expectations, now: nowDate });

      // 标记已过期的期待点
      for (const exp of gate.expired) {
        if (exp.status === 'pending') {
          store.saveExpectation({ ...exp, status: 'expired' });
        }
      }

      if (!gate.allow || gate.due.length === 0) {
        if (stateDirty) store.saveState(state);
        return { ok: true, fired: false, reason: gate.reason, next_wake_at: gate.next_wake_at };
      }

      const target = gate.due[0];
      const key = dispatchKey(target);
      const requestId = `hb_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
      const pokeText = state.pending_poke?.text ? sanitizePokeText(state.pending_poke.text) : '';
      const isPoke = Boolean(pokeText);

      // 先落盘 dispatching + request_id，并消费 pending_poke，保证崩溃后也不重发
      state.dispatched[key] = {
        request_id: requestId,
        status: 'dispatching',
        delivery_status: 'pending',
        at: nowDate.toISOString(),
      };
      if (isPoke) state.pending_poke = null;
      appendDiagnostic(state, 'wake_dispatching', requestId, nowDate);
      store.saveState(state);
      store.saveExpectation({ ...target, status: 'dispatching' });
      store.writeReceipt(requestId, {
        expect_id: target.id,
        revision: target.revision || 1,
        status: 'dispatching',
        delivery_status: 'pending',
        reason: isPoke ? 'poke' : 'due',
        at: nowDate.toISOString(),
      });

      const prompt = buildWakePrompt({ expectation: target, pokeText });
      let accepted = false;
      let deliveryStatus = 'pending';
      let reasonCode = 'inject_failed';

      try {
        if (typeof inject !== 'function') {
          reasonCode = 'no_injector';
        } else {
          const res = await inject({
            sessionKey: target.session_key,
            prompt,
            requestId,
            expectation: target,
            isPoke,
          });
          if (res && res.accepted === true) {
            accepted = true;
            deliveryStatus = res.deliveryStatus
              || (res.delivered === true ? 'delivered' : 'pending');
            reasonCode = isPoke ? 'poke_accepted' : 'accepted';
          } else {
            reasonCode = typeof res?.reason === 'string' && res.reason
              ? res.reason.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 48)
              : 'inject_rejected';
          }
        }
      } catch {
        // 绝不将异常原文/文件路径写入日志或 API
        accepted = false;
        reasonCode = 'inject_exception';
      }

      if (accepted) {
        const todayKey = localDateKey(nowDate);
        if (state.today !== todayKey) {
          state.today = todayKey;
          state.today_count = 0;
        }
        state.today_count = Number(state.today_count || 0) + 1;
        state.waiting_reply = true;
        state.waiting_since = nowDate.toISOString();
        state.backoff_minutes = 0;
        state.backoff_until = null;
        state.dispatched[key] = {
          request_id: requestId,
          status: 'accepted',
          delivery_status: deliveryStatus,
          at: nowDate.toISOString(),
        };
        state.last_inject = {
          at: nowDate.toISOString(),
          status: 'accepted',
          delivery_status: deliveryStatus,
          reason: reasonCode,
          request_id: requestId,
        };
        appendDiagnostic(state, 'wake_accepted', requestId, nowDate);
        store.saveState(state);
        store.saveExpectation({ ...target, status: 'accepted' });
        store.writeReceipt(requestId, {
          expect_id: target.id,
          revision: target.revision || 1,
          status: 'accepted',
          delivery_status: deliveryStatus,
          reason: reasonCode,
          at: nowDate.toISOString(),
        });
        store.appendHistory({
          at: nowDate,
          kind: isPoke ? 'poke' : 'wake',
          reason: reasonCode,
        });
        onStatusChange?.();
        return { ok: true, fired: true, status: 'accepted', delivery_status: deliveryStatus, request_id: requestId };
      }

      // 保守记 unknown + 启动指数退避（上限 360 分钟），绝不自动重发原请求
      const prevBackoff = Number(state.backoff_minutes || 0);
      const nextBackoff = prevBackoff > 0
        ? Math.min(MAX_BACKOFF_MINUTES, prevBackoff * 2)
        : INITIAL_BACKOFF_MINUTES;
      const backoffUntil = new Date(nowDate.getTime() + nextBackoff * 60_000).toISOString();

      state.backoff_minutes = nextBackoff;
      state.backoff_until = backoffUntil;
      state.dispatched[key] = {
        request_id: requestId,
        status: 'unknown',
        delivery_status: 'unknown',
        at: nowDate.toISOString(),
      };
      state.last_inject = {
        at: nowDate.toISOString(),
        status: 'unknown',
        delivery_status: 'unknown',
        reason: reasonCode,
        request_id: requestId,
      };
      appendDiagnostic(state, `wake_unknown:${reasonCode}`, requestId, nowDate);
      store.saveState(state);
      store.saveExpectation({ ...target, status: 'unknown' });
      store.writeReceipt(requestId, {
        expect_id: target.id,
        revision: target.revision || 1,
        status: 'unknown',
        delivery_status: 'unknown',
        reason: reasonCode,
        at: nowDate.toISOString(),
      });
      onStatusChange?.();
      return {
        ok: false,
        fired: false,
        status: 'unknown',
        reason: reasonCode,
        backoff_minutes: nextBackoff,
        backoff_until: backoffUntil,
        request_id: requestId,
      };
    } finally {
      ticking = false;
    }
  }

  function recordDeliveryReceipt(requestId, deliveryStatus, nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) return { ok: false, reason: 'STATE_CORRUPT' };
    const safeStatus = ['delivered', 'failed', 'unknown'].includes(deliveryStatus) ? deliveryStatus : 'unknown';
    let matched = false;
    for (const entry of Object.values(state.dispatched || {})) {
      if (entry && entry.request_id === requestId) {
        entry.delivery_status = safeStatus;
        matched = true;
      }
    }
    if (state.last_inject && state.last_inject.request_id === requestId) {
      state.last_inject.delivery_status = safeStatus;
    }
    const prev = store.readReceipt(requestId);
    if (prev) {
      store.writeReceipt(requestId, {
        ...prev,
        delivery_status: safeStatus,
        at: nowDate.toISOString(),
      });
    }
    if (matched) {
      appendDiagnostic(state, `receipt_${safeStatus}`, requestId, nowDate);
      store.saveState(state);
    }
    return { ok: matched, delivery_status: safeStatus };
  }

  function onUserMessage({ isBot = false, isSelf = false, isInternal = false, role = 'user', source = '', now: nowOverride } = {}) {
    if (isBot || isSelf || isInternal) return { unlocked: false, reason: 'ignored_non_human' };
    if (role && role !== 'user') return { unlocked: false, reason: 'ignored_role' };
    if (source === 'heartbeat' || source === 'system' || source === 'internal') {
      return { unlocked: false, reason: 'ignored_source' };
    }
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) return { unlocked: false, reason: 'STATE_CORRUPT' };
    state.last_user_active_at = nowDate.toISOString();
    const wasWaiting = Boolean(state.waiting_reply);
    if (wasWaiting) {
      state.waiting_reply = false;
      state.waiting_since = null;
      appendDiagnostic(state, 'waiting_unlocked_user', '', nowDate);
    }
    store.saveState(state);
    onStatusChange?.();
    return wasWaiting ? { unlocked: true } : { unlocked: false, reason: 'not_waiting', active_recorded: true };
  }

  function createExpectation({
    id,
    sessionKey,
    why = '',
    dueAt,
    delayMinutes,
    ttlMinutes,
    now: nowOverride,
  } = {}) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');

    const safeId = id
      ? String(id).trim()
      : `exp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    if (!isValidExpectId(safeId)) {
      throw new Error('期待点 ID 只能包含字母、数字、下划线和连字符（1-80 字符）');
    }
    if (!sessionKey || typeof sessionKey !== 'string') {
      throw new Error('缺少目标会话标识 session_key');
    }

    let dueDate;
    if (dueAt) {
      const parsed = Date.parse(dueAt);
      if (!Number.isFinite(parsed)) throw new Error('due_at 时间格式无效，请使用 ISO-8601 时间');
      dueDate = new Date(parsed);
    } else if (delayMinutes !== undefined && delayMinutes !== null) {
      const mins = Number(delayMinutes);
      if (!Number.isFinite(mins) || mins < 0 || mins > 43200) {
        throw new Error('delay_minutes 必须在 0 到 43200 之间');
      }
      dueDate = new Date(nowDate.getTime() + mins * 60_000);
    } else {
      throw new Error('必须提供 due_at 或 delay_minutes');
    }

    const defaultTtl = Number(state.config?.expect_default_ttl_minutes || 1440);
    const ttl = ttlMinutes !== undefined && ttlMinutes !== null
      ? Math.max(5, Math.min(10080, Number(ttlMinutes) || defaultTtl))
      : defaultTtl;
    const expiresDate = new Date(dueDate.getTime() + ttl * 60_000);

    const existing = store.getExpectation(safeId);
    const revision = existing ? Number(existing.revision || 1) + 1 : 1;

    const saved = store.saveExpectation({
      id: safeId,
      session_key: sessionKey,
      revision,
      created_at: existing?.created_at || nowDate.toISOString(),
      due_at: dueDate.toISOString(),
      expires_at: expiresDate.toISOString(),
      status: 'pending',
      why: String(why || '').trim().slice(0, 600),
    });
    appendDiagnostic(state, 'expect_created', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return saved;
  }

  function saveConfig(patch = {}, nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    state.config = normalizeConfig(patch, state.config);
    appendDiagnostic(state, 'config_updated', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return state.config;
  }

  function setPoke(rawText = '', nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    const cleaned = sanitizePokeText(rawText);
    if (!cleaned) {
      state.pending_poke = null;
      appendDiagnostic(state, 'poke_cleared', '', nowDate);
    } else {
      state.pending_poke = { text: cleaned, at: nowDate.toISOString() };
      appendDiagnostic(state, 'poke_queued', '', nowDate);
    }
    store.saveState(state);
    onStatusChange?.();
    return { queued: Boolean(cleaned), length: cleaned.length };
  }

  function toggleBrake(force, nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    const next = typeof force === 'boolean' ? force : !state.brake;
    state.brake = next;
    state.brake_at = next ? nowDate.toISOString() : null;
    appendDiagnostic(state, next ? 'brake_on' : 'brake_off', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return { brake: state.brake };
  }

  function setFocus(minutes, nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    const mins = Math.round(Number(minutes) || 0);
    if (mins <= 0) {
      state.focus_until = null;
      appendDiagnostic(state, 'focus_off', '', nowDate);
    } else {
      const clamped = Math.max(1, Math.min(720, mins));
      state.focus_until = new Date(nowDate.getTime() + clamped * 60_000).toISOString();
      appendDiagnostic(state, 'focus_on', '', nowDate);
    }
    store.saveState(state);
    onStatusChange?.();
    return { focus_until: state.focus_until };
  }

  function clearWaiting(nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    // 仅清除 waiting_reply，绝不重置配额、退避或历史
    state.waiting_reply = false;
    state.waiting_since = null;
    appendDiagnostic(state, 'waiting_cleared_manual', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return { waiting_reply: false };
  }

  function resetToday(nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    state.today = localDateKey(nowDate);
    state.today_count = 0;
    appendDiagnostic(state, 'today_reset', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return { today_count: 0 };
  }

  function cancelExpect(id, nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt } = store.loadState(nowDate);
    if (corrupt) throw new Error('STATE_CORRUPT: heartbeat halted');
    if (!isValidExpectId(id)) throw new Error('无效的期待点 ID');
    const existing = store.getExpectation(id);
    if (!existing) return { ok: false, reason: 'not_found' };
    store.saveExpectation({ ...existing, status: 'cancelled' });
    appendDiagnostic(state, 'expect_cancelled', '', nowDate);
    store.saveState(state);
    onStatusChange?.();
    return { ok: true, id };
  }

  function getStatus(nowOverride) {
    const nowDate = currentNow(nowOverride);
    const { state, corrupt, corrupt_backup } = store.loadState(nowDate);
    const expectations = store.listExpectations();
    const gate = evaluateGate({ state, corrupt, expectations, now: nowDate });
    const history = store.getHistoryDays(14, nowDate);
    const focusMs = state.focus_until ? Date.parse(state.focus_until) : 0;
    const focusRemaining = Number.isFinite(focusMs) && focusMs > nowDate.getTime()
      ? Math.ceil((focusMs - nowDate.getTime()) / 60000)
      : 0;
    return {
      corrupt,
      corrupt_backup_present: Boolean(corrupt_backup),
      config: state.config,
      gate: {
        allow: gate.allow,
        reason: gate.reason,
        label: gate.label,
        next_wake_at: gate.next_wake_at,
        due_count: gate.due.length,
      },
      brake: Boolean(state.brake),
      brake_at: state.brake_at || null,
      focus_until: focusRemaining > 0 ? state.focus_until : null,
      focus_remaining_minutes: focusRemaining,
      last_user_active_at: state.last_user_active_at || null,
      today: state.today,
      today_count: Number(state.today_count || 0),
      waiting_reply: Boolean(state.waiting_reply),
      waiting_since: state.waiting_since || null,
      backoff_minutes: Number(state.backoff_minutes || 0),
      backoff_until: state.backoff_until || null,
      has_pending_poke: Boolean(state.pending_poke?.text),
      pending_poke_length: state.pending_poke?.text ? state.pending_poke.text.length : 0,
      pending_poke_at: state.pending_poke?.at || null,
      last_inject: store.redactLastInject(state.last_inject),
      expectations: expectations.map(store.redactExpectationForApi),
      history,
      diagnostics: (state.diagnostics || []).slice(-12),
      now: nowDate.toISOString(),
    };
  }

  function start() {
    if (timer) return;
    const ms = Math.max(5_000, Number(pollIntervalMs) || DEFAULT_POLL_MS);
    timer = setInterval(() => {
      void tick().catch(() => undefined);
    }, ms);
    if (typeof timer.unref === 'function') timer.unref();
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    store,
    tick,
    start,
    stop,
    recordDeliveryReceipt,
    onUserMessage,
    createExpectation,
    saveConfig,
    setPoke,
    toggleBrake,
    setFocus,
    clearWaiting,
    resetToday,
    cancelExpect,
    getStatus,
  };
}
