/**
 * src/gateway/interactions.js — IM 交互桥接（审批请求 approval/request + 交互提问 user-questions/request）。
 *
 * 设计要点：
 *   - 按 chatId 串行排队展示交互，避免同一聊天内审批与提问并发造成误判；
 *   - 每个交互请求绑定独立 token 句柄，激活/取消/切题仅作用于原请求，绝不误伤后续新请求；
 *   - 多题切换时先关闭 accepting，待下一题发送成功后再开放收答，发送失败立即拒绝本请求。
 */
import crypto from 'node:crypto';

export const APPROVAL_WAIT_MS = 5 * 60 * 1000;
export const QUESTION_WAIT_MS = 15 * 60 * 1000;

function nonEmptyText(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

export function parseApprovalVerdict(text) {
  const match = (val) => {
    if (['批准', '同意', '允许', '好', '好的', '1', 'yes', 'y', 'allow', 'ok'].includes(val)) return true;
    if (['拒绝', '不同意', '不允许', '取消', '2', 'no', 'n', 'reject', 'deny'].includes(val)) return false;
    return undefined;
  };
  const raw = String(text ?? '').trim();
  if (!raw) return undefined;
  const direct = match(raw.toLowerCase());
  if (direct !== undefined) return direct;
  const stripped = raw
    .replace(/<@!?\S+?>/g, '')
    .replace(/@\S+\s+/g, '')
    .replace(/^[：:,，\s]+/, '')
    .replace(/[。！!.\s]+$/, '')
    .trim()
    .toLowerCase();
  return match(stripped);
}

export function formatApprovalPrompt(req, { toolArgs } = {}) {
  const toolName = nonEmptyText(req?.toolName) || nonEmptyText(req?.tool) || '工具操作';
  const lines = ['【需要你的审批】', '', `工具：${toolName}`];

  let rendered = '';
  const rawArgs = toolArgs !== undefined ? toolArgs : req?.arguments ?? req?.args ?? req?.input;
  try {
    if (typeof rawArgs === 'string') rendered = rawArgs.trim();
    else if (rawArgs !== undefined && rawArgs !== null) rendered = JSON.stringify(rawArgs, null, 2);
  } catch {
    rendered = '';
  }
  if (rendered) {
    const clipped = rendered.length > 1200 ? `${rendered.slice(0, 1200)}\n…（已截断）` : rendered;
    lines.push('', '操作参数：', clipped);
  }

  const reason = nonEmptyText(req?.reason) || nonEmptyText(req?.description) || nonEmptyText(req?.message);
  if (reason) lines.push('', `说明：${reason}`);

  lines.push(
    '',
    '请回复「批准」（或 1 / 同意 / yes）允许本次操作，或回复「拒绝」（或 2 / no）取消。',
    `${Math.round(APPROVAL_WAIT_MS / 60_000)} 分钟内未回复将自动取消，本次不会执行。`,
  );
  return lines.join('\n');
}

export function validUserQuestion(q) {
  if (!q || typeof q !== 'object') return false;
  if (typeof q.id !== 'string' || typeof q.question !== 'string') return false;
  if (q.options !== undefined && !Array.isArray(q.options)) return false;
  return true;
}

export function formatUserQuestion(q, index = 0, total = 1) {
  const progress = total > 1 ? `（${index + 1}/${total}）` : '';
  const lines = [`【需要你补充信息${progress}】`];
  const header = nonEmptyText(q?.header);
  const prompt = nonEmptyText(q?.question) || '请输入你的回答。';
  const detail = nonEmptyText(q?.detail);
  if (header) lines.push('', header);
  lines.push('', prompt);
  if (detail) lines.push('', detail);

  const choices = Array.isArray(q?.options) ? q.options : [];
  if (choices.length > 0) {
    lines.push('');
    choices.forEach((choice, i) => {
      const label = nonEmptyText(choice?.label) || `选项 ${i + 1}`;
      const desc = nonEmptyText(choice?.description);
      lines.push(`${i + 1}. ${label}${desc ? ` — ${desc}` : ''}`);
    });
    lines.push(
      '',
      q.multiSelect === true
        ? '请回复选项序号或文字（多选用逗号分隔，如 1,3），也可直接输入其他内容。'
        : '请回复选项序号（如 1）或文字，也可直接输入其他答案。',
    );
  } else {
    lines.push('', '请直接回复你的答案。');
  }
  return lines.join('\n');
}

function matchOptionLabel(token, options) {
  const val = String(token ?? '').trim();
  if (!val) return undefined;
  if (/^\d+$/.test(val)) {
    const idx = Number(val) - 1;
    if (idx >= 0 && idx < options.length) return options[idx]?.label;
    return undefined;
  }
  return options.find((opt) => opt?.label === val)?.label;
}

export function parseUserQuestionAnswer(question, input) {
  const text = String(input ?? '').trim();
  const options = Array.isArray(question?.options) ? question.options : [];
  if (options.length === 0) {
    return { id: question.id, selected: [], custom: text };
  }
  const whole = matchOptionLabel(text, options);
  if (question?.multiSelect !== true) {
    return whole
      ? { id: question.id, selected: [whole] }
      : { id: question.id, selected: [], custom: text };
  }
  if (whole) {
    return { id: question.id, selected: [whole] };
  }
  const selected = [];
  const custom = [];
  for (const raw of text.split(/[,，、;；\n]+/)) {
    const val = raw.trim();
    if (!val) continue;
    const label = matchOptionLabel(val, options);
    if (label) {
      if (!selected.includes(label)) selected.push(label);
    } else {
      custom.push(val);
    }
  }
  return {
    id: question.id,
    selected,
    ...(custom.length > 0 ? { custom: custom.join('、') } : {}),
  };
}

/**
 * 将发送操作与截止/中止 Promise 竞速，避免发送挂起导致超时或 abort 无法及时释放宿主。
 */
export function raceWithAbort(sendPromise, { signal, timeoutMs = 15_000 } = {}) {
  if (signal?.aborted) return Promise.resolve({ status: 'aborted' });
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const onAbort = () => finish({ status: 'aborted' });
    const finish = (res) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(res);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    if (timeoutMs > 0) {
      timer = setTimeout(() => finish({ status: 'timeout' }), timeoutMs);
      timer.unref?.();
    }
    Promise.resolve(sendPromise).then(
      () => finish({ status: 'sent' }),
      (error) => finish({ status: 'failed', error }),
    );
  });
}

export function createInteractionHub() {
  const approvals = new Map(); // sessionId -> entry
  const questions = new Map(); // sessionId -> entry
  const chatQueues = new Map(); // chatId -> Promise tail（同聊天串行展示审批/提问，杜绝多窗口互相误判）

  function runSerialized(chatId, fn, { signal, onAborted } = {}) {
    if (signal?.aborted) {
      return typeof onAborted === 'function' ? Promise.resolve(onAborted()) : Promise.reject(signal.reason ?? new Error('Aborted'));
    }
    const prev = chatQueues.get(chatId) ?? Promise.resolve();
    let started = false;
    let abortedBeforeStart = false;

    const task = prev
      .catch(() => undefined)
      .then(() => {
        if (abortedBeforeStart || signal?.aborted) {
          return typeof onAborted === 'function' ? onAborted() : Promise.reject(signal?.reason ?? new Error('Aborted'));
        }
        started = true;
        return fn();
      });

    const tail = task.catch(() => undefined);
    chatQueues.set(chatId, tail);
    tail.finally(() => {
      if (chatQueues.get(chatId) === tail) chatQueues.delete(chatId);
    });

    if (!signal) return task;
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (cb) => {
        if (done) return;
        done = true;
        signal.removeEventListener('abort', onAbort);
        cb();
      };
      const onAbort = () => {
        if (!started) abortedBeforeStart = true;
        finish(() => {
          if (typeof onAborted === 'function') resolve(onAborted());
          else reject(signal.reason ?? new Error('Aborted'));
        });
      };
      signal.addEventListener('abort', onAbort, { once: true });
      task.then(
        (v) => finish(() => resolve(v)),
        (e) => finish(() => reject(e)),
      );
    });
  }

  function createApprovalHandle(sessionId, { chatId, timeoutMs = APPROVAL_WAIT_MS, signal } = {}) {
    if (approvals.has(sessionId)) return null;
    const token = crypto.randomUUID();
    if (signal?.aborted) {
      return { token, promise: Promise.resolve('cancelled'), activate: () => false, cancel: () => false };
    }
    let entry;
    const promise = new Promise((resolve) => {
      const settle = (value) => {
        const cur = approvals.get(sessionId);
        if (!cur || cur.token !== token) return;
        if (cur.timer) clearTimeout(cur.timer);
        if (cur.signal && cur.onAbort) cur.signal.removeEventListener('abort', cur.onAbort);
        approvals.delete(sessionId);
        resolve(value);
      };
      entry = { token, chatId, accepting: false, resolve: settle, timer: null, signal, onAbort: null };
      if (timeoutMs > 0) {
        entry.timer = setTimeout(() => settle('timeout'), timeoutMs);
        entry.timer.unref?.();
      }
      if (signal) {
        entry.onAbort = () => settle('cancelled');
        signal.addEventListener('abort', entry.onAbort, { once: true });
      }
      approvals.set(sessionId, entry);
    });

    return {
      token,
      promise,
      activate() {
        const cur = approvals.get(sessionId);
        if (!cur || cur.token !== token) return false;
        cur.accepting = true;
        return true;
      },
      cancel(reason = 'cancelled') {
        const cur = approvals.get(sessionId);
        if (!cur || cur.token !== token) return false;
        cur.resolve(reason);
        return true;
      },
    };
  }

  function cancelApproval(sessionId) {
    const entry = approvals.get(sessionId);
    if (!entry) return false;
    entry.resolve('cancelled');
    return true;
  }

  function findApprovalByChat(chatId) {
    for (const [sessionId, entry] of approvals.entries()) {
      if (entry.chatId === chatId) return { sessionId, entry };
    }
    return null;
  }

  function answerApprovalByChat(chatId, text) {
    const found = findApprovalByChat(chatId);
    if (!found) return { matched: false };
    const verdict = parseApprovalVerdict(text);
    if (verdict === undefined) return { matched: false, pendingApproval: true };
    if (!found.entry.accepting) return { matched: true, pendingNotReady: true };
    found.entry.resolve(verdict ? 'allow' : 'reject');
    return { matched: true, allow: verdict, sessionId: found.sessionId };
  }

  function createQuestionHandle(sessionId, questionList, { chatId, timeoutMs = QUESTION_WAIT_MS, signal } = {}) {
    if (questions.has(sessionId)) return null;
    const token = crypto.randomUUID();
    if (signal?.aborted) {
      return {
        token,
        promise: Promise.reject(signal.reason ?? new Error('Aborted')),
        activate: () => false,
        cancel: () => false,
      };
    }
    let entry;
    const promise = new Promise((resolve, reject) => {
      const cleanup = () => {
        const cur = questions.get(sessionId);
        if (!cur || cur.token !== token) return null;
        if (cur.timer) clearTimeout(cur.timer);
        if (cur.signal && cur.onAbort) cur.signal.removeEventListener('abort', cur.onAbort);
        questions.delete(sessionId);
        return cur;
      };
      entry = {
        token,
        chatId,
        questions: questionList,
        answers: [],
        index: 0,
        accepting: false,
        timer: null,
        signal,
        onAbort: null,
        resolve: (val) => {
          if (cleanup()) resolve(val);
        },
        reject: (err) => {
          if (cleanup()) reject(err);
        },
      };
      if (timeoutMs > 0) {
        entry.timer = setTimeout(() => entry.reject(new Error('提问等待超时，已取消')), timeoutMs);
        entry.timer.unref?.();
      }
      if (signal) {
        entry.onAbort = () => entry.reject(signal.reason ?? new Error('Aborted'));
        signal.addEventListener('abort', entry.onAbort, { once: true });
      }
      questions.set(sessionId, entry);
    });

    return {
      token,
      promise,
      activate() {
        const cur = questions.get(sessionId);
        if (!cur || cur.token !== token) return false;
        cur.accepting = true;
        return true;
      },
      cancel(err = new Error('交互提问已取消')) {
        const cur = questions.get(sessionId);
        if (!cur || cur.token !== token) return false;
        cur.reject(err);
        return true;
      },
    };
  }

  function cancelQuestions(sessionId, reason = new Error('交互提问已取消')) {
    const entry = questions.get(sessionId);
    if (!entry) return false;
    entry.reject(reason);
    return true;
  }

  function findQuestionByChat(chatId) {
    for (const [sessionId, entry] of questions.entries()) {
      if (entry.chatId === chatId) return { sessionId, entry };
    }
    return null;
  }

  function answerQuestionByChat(chatId, text) {
    const found = findQuestionByChat(chatId);
    if (!found) return { matched: false };
    const { sessionId, entry } = found;
    if (!entry.accepting) return { matched: true, pendingNotReady: true };
    const curQ = entry.questions[entry.index];
    if (!curQ) return { matched: false };
    const token = entry.token;
    const ans = parseUserQuestionAnswer(curQ, text);
    entry.answers.push(ans);
    entry.index += 1;
    if (entry.index < entry.questions.length) {
      // 切题前先关闭 accepting，待下一题成功发送后再开放收答；发送失败立即拒绝本请求
      entry.accepting = false;
      return {
        matched: true,
        done: false,
        sessionId,
        nextQuestion: entry.questions[entry.index],
        nextIndex: entry.index,
        total: entry.questions.length,
        activateNext() {
          const cur = questions.get(sessionId);
          if (!cur || cur.token !== token) return false;
          cur.accepting = true;
          return true;
        },
        failNext(err) {
          const cur = questions.get(sessionId);
          if (!cur || cur.token !== token) return false;
          cur.reject(err instanceof Error ? err : new Error(String(err || '下一题发送失败')));
          return true;
        },
      };
    }
    const finalAnswers = entry.answers.slice();
    entry.resolve(finalAnswers);
    return { matched: true, done: true, sessionId, answers: finalAnswers };
  }

  function cancelSession(sessionId) {
    cancelApproval(sessionId);
    cancelQuestions(sessionId, new Error('会话交互已取消'));
  }

  function dispose() {
    for (const sid of [...approvals.keys()]) cancelApproval(sid);
    for (const sid of [...questions.keys()]) cancelQuestions(sid, new Error('网关已关闭'));
  }

  return {
    runSerialized,
    createApprovalHandle,
    cancelApproval,
    answerApprovalByChat,
    hasPendingApprovalForChat: (chatId) => Boolean(findApprovalByChat(chatId)),
    createQuestionHandle,
    cancelQuestions,
    answerQuestionByChat,
    hasPendingQuestionForChat: (chatId) => Boolean(findQuestionByChat(chatId)),
    cancelSession,
    dispose,
  };
}
