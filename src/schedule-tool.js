/**
 * `script_schedule` 工具：让 AI 直接帮用户管理「零模型本地定时脚本」（心跳 → 定时脚本）。
 *
 * 单工具多 action 设计（list / create / update / delete / run / stop / runs），
 * 减少 prompt 前缀占用；支持直接传 `script_path` 自动识别解释器，也支持完整 `steps`。
 */

import { requestApproval } from './tool.js';
import { isReviewSession, sessionIdFromExec } from './review-registry.js';

const DESCRIPTION = `Manage zero-LLM local scheduled scripts (Muninn "定时脚本") that run directly on the host without invoking any AI model.

Use this tool when the user wants to schedule a local script or executable (.py / .js / .ps1 / .bat / .exe) on a daily, weekly, interval, or one-shot schedule, check run logs, run/stop a script now, or configure mutex groups, retries, missed-run catchup, and WeChat/Telegram completion notifications.
For tasks that require LLM reasoning/writing (e.g. writing a daily news digest), keep using DSH built-in schedules instead.`;

const PARAMETERS = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'create', 'update', 'delete', 'run', 'stop', 'runs'],
      description: 'Operation to perform.',
    },
    id: {
      type: 'string',
      description: 'Job ID (required for update, delete, run, stop, runs).',
    },
    name: {
      type: 'string',
      description: 'Human-readable job name (1..60 chars). Optional when script_path is given on create.',
    },
    enabled: {
      type: 'boolean',
      description: 'Whether the schedule is active (defaults to true on create).',
    },
    trigger: {
      type: 'object',
      description: 'Schedule trigger: {kind:"daily", time:"HH:MM"} | {kind:"weekly", days:[0..6], time:"HH:MM"} | {kind:"interval", minutes:1..10080} | {kind:"once", at:"ISO-8601"} or {kind:"once", afterMinutes:1..525600}.',
    },
    script_path: {
      type: 'string',
      description: 'Simple mode: local path to a .py/.js/.ps1/.bat/.exe file. Automatically detects interpreter, UTF-8 flag, and working directory.',
    },
    timeout_minutes: {
      type: 'number',
      description: 'Optional timeout in minutes for simple script_path mode (default 30).',
    },
    steps: {
      type: 'array',
      description: 'Advanced mode: explicit array of steps [{command, args?, cwd?, timeoutSeconds?}]. Mutually exclusive with script_path.',
      items: { type: 'object' },
    },
    mutex_group: {
      type: 'string',
      description: 'Optional mutex group name (e.g. "game-gui"); jobs in the same group run serially via FIFO queue.',
    },
    notify_mode: {
      type: 'string',
      enum: ['off', 'on_failure', 'always'],
      description: 'Optional IM notification mode after job finishes (zero-LLM push via connected gateway).',
    },
    notify_platform: {
      type: 'string',
      enum: ['weixin', 'telegram'],
      description: 'Optional IM platform for notifications (default "weixin").',
    },
    max_retries: {
      type: 'integer',
      description: 'Optional automatic retry count on failure/timeout (0..3, default 0).',
    },
    retry_delay_seconds: {
      type: 'integer',
      description: 'Optional delay in seconds before retry (5..3600, default 120).',
    },
    missed_policy: {
      type: 'string',
      enum: ['skip', 'run_once'],
      description: 'Optional policy when a calendar trigger was missed while host was offline/asleep (default "skip").',
    },
    limit: {
      type: 'integer',
      description: 'Max run records to return for action="runs" (1..20, default 5).',
    },
  },
  required: ['action'],
  additionalProperties: false,
};

function buildSavePayload(input, { isUpdate = false } = {}) {
  const payload = {};
  if (isUpdate && input.id) payload.id = String(input.id).trim();
  if (input.name !== undefined) payload.name = input.name;
  if (input.enabled !== undefined) payload.enabled = input.enabled;
  if (input.trigger !== undefined) payload.trigger = input.trigger;
  if (input.script_path !== undefined) payload.scriptPath = input.script_path;
  if (input.timeout_minutes !== undefined) payload.timeoutMinutes = input.timeout_minutes;
  if (input.steps !== undefined) payload.steps = input.steps;
  if (input.mutex_group !== undefined) payload.mutexGroup = input.mutex_group;
  if (input.missed_policy !== undefined) payload.missedPolicy = input.missed_policy;

  if (input.notify_mode !== undefined || input.notify_platform !== undefined) {
    payload.notify = {
      ...(input.notify_mode !== undefined ? { mode: input.notify_mode } : {}),
      ...(input.notify_platform !== undefined ? { platform: input.notify_platform } : {}),
    };
  }
  if (input.max_retries !== undefined || input.retry_delay_seconds !== undefined) {
    payload.retryOnFailure = {
      ...(input.max_retries !== undefined ? { maxRetries: input.max_retries } : {}),
      ...(input.retry_delay_seconds !== undefined ? { delaySeconds: input.retry_delay_seconds } : {}),
    };
  }
  return payload;
}

export function scheduleToolDefinition({ schedules, approval, getAgent } = {}) {
  if (!schedules) throw new Error('scheduleToolDefinition requires schedules manager');

  return {
    name: 'script_schedule',
    description: DESCRIPTION,
    parameters: PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [
        { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) },
      ],
    },
    execute(input, exec) {
      const action = input?.action;
      if (!PARAMETERS.properties.action.enum.includes(action)) return { success: false, error: '无效的 action' };
      for (const [key, value] of Object.entries(input)) {
        const spec = Object.hasOwn(PARAMETERS.properties, key) && PARAMETERS.properties[key];
        const valid = spec && (spec.type === 'integer' ? Number.isInteger(value)
          : spec.type === 'array' ? Array.isArray(value)
          : value !== null && !Array.isArray(value) && typeof value === spec.type);
        if (!valid || (spec.enum && !spec.enum.includes(value))) return { success: false, error: '无效参数 ' + key };
      }
      if (input.timeout_minutes !== undefined && !input.script_path) return { success: false, error: 'timeout_minutes 需要 script_path' };
      if (!approval || action === 'list' || action === 'runs') return execute(input);
      const sessionId = sessionIdFromExec(exec);
      if (isReviewSession(sessionId)) return { success: false, error: '后台复盘不能操作定时脚本' };
      const agent = exec?.agent ?? exec?.session?.agent ?? getAgent?.(sessionId);
      const snapshot = structuredClone(input);
      return requestApproval({ approval: approval(), agent, callId: exec?.callId ?? exec?.call?.id, toolName: 'script_schedule' },
        '操作本机定时脚本 ' + JSON.stringify(snapshot)).then(result =>
        result === 'allowed-once' || result === 'skip' ? execute(snapshot) : { success: false, error: '未获得定时脚本操作授权' });
    },
  };

  function execute(input) {
    const action = input.action;
    try {
      if (action === 'list') {
        const res = schedules.list();
        return { success: res.ok === true, ...res };
      }
      if (action === 'create') {
        const res = schedules.save(buildSavePayload(input, { isUpdate: false }));
        return { success: res.ok === true, ...res };
      }
      if (action === 'update') {
        const id = String(input.id || '').trim();
        if (!id) return { success: false, error: 'update 需要提供任务 id' };
        const res = schedules.save(buildSavePayload({ ...input, id }, { isUpdate: true }));
        return { success: res.ok === true, ...res };
      }
      if (action === 'delete') {
        const id = String(input.id || '').trim();
        if (!id) return { success: false, error: 'delete 需要提供任务 id' };
        const res = schedules.remove(id);
        return { success: res.ok === true, ...res };
      }
      if (action === 'run') {
        const id = String(input.id || '').trim();
        if (!id) return { success: false, error: 'run 需要提供任务 id' };
        const res = schedules.runNow(id);
        if (!res.ok) return { success: false, error: res.error };
        return { success: true, queued: Boolean(res.queued), mutexGroup: res.mutexGroup || '', runId: res.runId || '' };
      }
      if (action === 'stop') {
        const id = String(input.id || '').trim();
        if (!id) return { success: false, error: 'stop 需要提供任务 id' };
        const res = schedules.stopRun(id);
        return { success: res.ok === true, ...res };
      }
      if (action === 'runs') {
        const id = String(input.id || '').trim();
        if (!id) return { success: false, error: 'runs 需要提供任务 id' };
        const limit = input.limit !== undefined ? Number(input.limit) : 5;
        const res = schedules.runs(id, limit);
        return { success: res.ok === true, ...res };
      }
      return { success: false, error: `未知 action: ${action}` };
    } catch (error) {
      return { success: false, error: error?.message ?? String(error) };
    }
  }
}
