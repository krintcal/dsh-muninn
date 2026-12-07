/**
 * `heart_followup_create` 工具：为当前会话登记一个心跳期待点（expectation）。
 *
 * 模型在对话中约定「过段时间再来跟进/提醒」时调用此工具，把期待点写入
 * `heart/expect/<id>.json` 并自动绑定当前会话的 session_key。
 * 到期后由心跳引擎按多闸门门禁敲醒本会话，由会话自身决定是否以及如何跟进。
 */
import { sessionIdFromExec } from '../review-registry.js';

const DESCRIPTION = `Schedule a heartbeat follow-up expectation bound to the current conversation session.

Use this tool when you and the user agree to check back later (e.g. after a task finishes, tomorrow morning, or in a few hours).
Provide either due_at (ISO-8601 timestamp) or delay_minutes, plus a brief 'why' explaining the follow-up reason.
The heartbeat daemon will only wake this session once the expectation is due and all safety gates pass; it never sends a message without waking the session first.`;

const PARAMETERS = {
  type: 'object',
  properties: {
    why: {
      type: 'string',
      description: 'Concise reason for the follow-up (e.g. "确认部署结果" or "跟进明早日程").',
    },
    due_at: {
      type: 'string',
      description: 'Optional ISO-8601 timestamp when the expectation becomes due (e.g. "2026-12-08T09:30:00+08:00").',
    },
    delay_minutes: {
      type: 'number',
      description: 'Optional delay in minutes from now (used if due_at is omitted, 0..43200).',
    },
    ttl_minutes: {
      type: 'number',
      description: 'Optional validity window in minutes after due_at before expiring (default from heartbeat config).',
    },
    id: {
      type: 'string',
      description: 'Optional custom expectation ID ([A-Za-z0-9_-]{1,80}); reusing an ID increments its revision.',
    },
  },
  required: ['why'],
  additionalProperties: false,
};

export function heartbeatToolDefinition({ heartbeat, fallbackSessionKey } = {}) {
  if (!heartbeat) throw new Error('heartbeatToolDefinition requires heartbeat engine');

  return {
    name: 'heart_followup_create',
    description: DESCRIPTION,
    parameters: PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [
        { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) },
      ],
    },
    execute(args, exec) {
      const input = args && typeof args === 'object' ? args : {};
      try {
        const sessionKey = sessionIdFromExec(exec)
          || exec?.sessionId
          || exec?.session?.id
          || (typeof fallbackSessionKey === 'function' ? fallbackSessionKey() : fallbackSessionKey)
          || '';
        if (!sessionKey) {
          return {
            success: false,
            error: '无法识别当前会话 ID，请稍后重试或指定会话上下文。',
          };
        }
        const saved = heartbeat.createExpectation({
          id: input.id,
          sessionKey,
          why: input.why,
          dueAt: input.due_at,
          delayMinutes: input.delay_minutes,
          ttlMinutes: input.ttl_minutes,
        });
        return {
          success: true,
          id: saved.id,
          revision: saved.revision,
          due_at: saved.due_at,
          expires_at: saved.expires_at,
          status: saved.status,
          why: saved.why,
        };
      } catch (error) {
        return {
          success: false,
          error: error?.message ?? String(error),
        };
      }
    },
  };
}
