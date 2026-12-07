/**
 * dsh-muninn 心跳多闸门门禁评估（零依赖 Node ESM）。
 *
 * 严格按以下顺序校验：
 *   1. enabled（总开关）
 *   2. STATE_CORRUPT（账本损坏停机保护）
 *   3. brake（手动一键刹车）
 *   4. window（本地活跃时段 HH:MM-HH:MM，支持跨午夜）
 *   5. proactive_per_day（当日主动配额）
 *   6. backoff（未确认/异常退避，上限 360 分钟）
 *   7. waiting_reply（等待真人回复锁）
 *   8. 存在 status === 'pending' 且 due_at <= now < expires_at 且尚未派发 (id:revision) 的期待点
 */
import { localDateKey } from './store.js';

export function parseWindow(windowStr) {
  if (typeof windowStr !== 'string') return null;
  const m = windowStr.trim().match(/^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/);
  if (!m) return null;
  const sh = Number(m[1]);
  const sm = Number(m[2]);
  const eh = Number(m[3]);
  const em = Number(m[4]);
  if (sh > 23 || eh > 23 || sm > 59 || em > 59) return null;
  return { startMin: sh * 60 + sm, endMin: eh * 60 + em };
}

export function isWithinWindow(windowStr, now = new Date()) {
  const parsed = parseWindow(windowStr);
  if (!parsed) return true;
  const d = now instanceof Date ? now : new Date(now);
  const cur = d.getHours() * 60 + d.getMinutes();
  const { startMin, endMin } = parsed;
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return cur >= startMin && cur < endMin;
  }
  // 跨午夜窗口（例如 22:00-02:00）
  return cur >= startMin || cur < endMin;
}

export function nextWindowOpenAt(windowStr, now = new Date()) {
  const parsed = parseWindow(windowStr);
  if (!parsed) return null;
  const d = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (isWithinWindow(windowStr, d)) return d;
  const startH = Math.floor(parsed.startMin / 60);
  const startM = parsed.startMin % 60;
  const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), startH, startM, 0, 0);
  if (candidate.getTime() <= d.getTime()) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
}

export function dispatchKey(exp) {
  return `${exp.id}:${exp.revision || 1}`;
}

export function evaluateGate({ state, corrupt = false, expectations = [], now = new Date() } = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const config = state?.config || {};

  // 先识别已过期 / 未到期 / 到期的 pending 期待点
  const expired = [];
  const upcoming = [];
  const due = [];
  const dispatched = state?.dispatched || {};

  const allowedSet =
    Array.isArray(config.allowed_sessions) && config.allowed_sessions.length > 0
      ? new Set(config.allowed_sessions)
      : null;

  for (const exp of expectations) {
    if (!exp || exp.status !== 'pending') continue;
    const dueMs = Date.parse(exp.due_at || '');
    const expMs = Date.parse(exp.expires_at || '');
    if (!Number.isFinite(dueMs)) continue;
    if (Number.isFinite(expMs) && nowMs >= expMs) {
      expired.push(exp);
      continue;
    }
    if (allowedSet && !allowedSet.has(exp.session_key)) continue;
    const key = dispatchKey(exp);
    if (dispatched[key]) continue;
    if (dueMs <= nowMs) {
      due.push(exp);
    } else {
      upcoming.push(exp);
    }
  }

  upcoming.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
  due.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));

  const nextUpcomingAt = upcoming.length > 0 ? upcoming[0].due_at : null;

  if (corrupt) {
    return {
      allow: false,
      reason: 'STATE_CORRUPT',
      label: '账本损坏已停机，请检查备份文件',
      due: [],
      expired,
      next_wake_at: null,
    };
  }

  if (!config.enabled) {
    return {
      allow: false,
      reason: 'DISABLED',
      label: '心跳已关闭',
      due: [],
      expired,
      next_wake_at: null,
    };
  }

  if (state.brake) {
    return {
      allow: false,
      reason: 'BRAKE',
      label: '已手动刹车暂停',
      due: [],
      expired,
      next_wake_at: null,
    };
  }

  if (state.focus_until) {
    const focusMs = Date.parse(state.focus_until);
    if (Number.isFinite(focusMs) && focusMs > nowMs) {
      return {
        allow: false,
        reason: 'FOCUS_MODE',
        label: `专注模式暂停中（约 ${Math.ceil((focusMs - nowMs) / 60000)} 分钟后自动恢复）`,
        due: [],
        expired,
        next_wake_at: state.focus_until,
      };
    }
  }

  if (!isWithinWindow(config.window, nowDate)) {
    const nextOpen = nextWindowOpenAt(config.window, nowDate);
    let nextWake = nextOpen ? nextOpen.toISOString() : null;
    if (due.length === 0 && nextUpcomingAt && nextOpen) {
      nextWake = Date.parse(nextUpcomingAt) > nextOpen.getTime() ? nextUpcomingAt : nextOpen.toISOString();
    } else if (due.length === 0 && !nextUpcomingAt) {
      nextWake = null;
    }
    return {
      allow: false,
      reason: 'OUTSIDE_WINDOW',
      label: `不在活跃时段 (${config.window})`,
      due: [],
      expired,
      next_wake_at: nextWake,
    };
  }

  const todayKey = localDateKey(nowDate);
  const todayCount = state.today === todayKey ? Number(state.today_count || 0) : 0;
  const dailyLimit = Number(config.proactive_per_day || 3);
  if (todayCount >= dailyLimit) {
    const tomorrow = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1, 0, 0, 0, 0);
    const nextOpen = nextWindowOpenAt(config.window, tomorrow);
    return {
      allow: false,
      reason: 'QUOTA_EXHAUSTED',
      label: `今日主动配额已满 (${todayCount}/${dailyLimit})`,
      due: [],
      expired,
      next_wake_at: (due.length > 0 || upcoming.length > 0) && nextOpen ? nextOpen.toISOString() : null,
    };
  }

  if (state.backoff_until) {
    const backoffMs = Date.parse(state.backoff_until);
    if (Number.isFinite(backoffMs) && backoffMs > nowMs) {
      return {
        allow: false,
        reason: 'BACKOFF',
        label: `异常退避中（${Math.ceil((backoffMs - nowMs) / 60000)} 分钟后解除）`,
        due: [],
        expired,
        next_wake_at: (due.length > 0 || upcoming.length > 0) ? state.backoff_until : null,
      };
    }
  }

  if (state.waiting_reply) {
    return {
      allow: false,
      reason: 'WAITING_REPLY',
      label: '等待对方回复（收到真人消息后自动解锁）',
      due: [],
      expired,
      next_wake_at: null,
    };
  }

  const cooldownMin = Number(config.cooldown_minutes || 0);
  if (cooldownMin > 0 && state.last_user_active_at) {
    const lastActiveMs = Date.parse(state.last_user_active_at);
    const cooldownEndMs = Number.isFinite(lastActiveMs) ? lastActiveMs + cooldownMin * 60_000 : 0;
    if (cooldownEndMs > nowMs) {
      return {
        allow: false,
        reason: 'ACTIVE_COOLDOWN',
        label: `刚刚活跃过（约 ${Math.ceil((cooldownEndMs - nowMs) / 60000)} 分钟后恢复检查）`,
        due: [],
        expired,
        next_wake_at: new Date(cooldownEndMs).toISOString(),
      };
    }
  }

  if (due.length === 0) {
    return {
      allow: false,
      reason: 'NO_DUE_EXPECTATION',
      label: nextUpcomingAt
        ? '等待下一条期待点到期'
        : allowedSet
          ? '已绑定会话内暂无待唤醒期待点'
          : '暂无待敲醒的期待点',
      due: [],
      expired,
      next_wake_at: nextUpcomingAt,
    };
  }

  return {
    allow: true,
    reason: 'ALLOW',
    label: '门禁放行，准备敲醒',
    due,
    expired,
    next_wake_at: due[0].due_at,
  };
}
