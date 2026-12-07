/**
 * `im_send` 工具：主动向已连接的微信 / Telegram 渠道发送消息或进度汇报。
 *
 * 适用于：
 *   - 任意工作区会话 / 定时任务 / 心跳唤醒后，需要把结果或提醒主动推送给用户；
 *   - 遵循网关的夜间免打扰时段门禁（除非显式标记 urgent: true）。
 */

const DESCRIPTION = `Proactively send a message or status report to the user's connected IM channel (WeChat by default, or Telegram).

Use this tool when you need to notify or report results to the user on their IM app (e.g. from a workspace session, scheduled task, or heartbeat follow-up).
Note: Replies inside an active WeChat/Telegram channel window are already delivered automatically at turn end — only call im_send when proactively messaging from another session or when explicitly asked to send a WeChat/Telegram message.`;

const PARAMETERS = {
  type: 'object',
  properties: {
    text: {
      type: 'string',
      description: 'Plain text or concise Markdown message content to deliver to the user.',
    },
    platform: {
      type: 'string',
      enum: ['weixin', 'telegram'],
      description: 'Target IM platform (defaults to "weixin").',
    },
    chat_id: {
      type: 'string',
      description: 'Optional target chatId; omit to send to the paired default user on that platform.',
    },
    urgent: {
      type: 'boolean',
      description: 'Set true only for urgent alerts that must bypass quiet hours (defaults to false).',
    },
  },
  required: ['text'],
  additionalProperties: false,
};

export function gatewayToolDefinition({ gateway } = {}) {
  if (!gateway) throw new Error('gatewayToolDefinition requires gateway bridge');

  return {
    name: 'im_send',
    description: DESCRIPTION,
    parameters: PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [
        { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) },
      ],
    },
    async execute(args) {
      const input = args && typeof args === 'object' ? args : {};
      try {
        const res = await gateway.sendProactive({
          text: input.text,
          platform: input.platform || 'weixin',
          chatId: input.chat_id || '',
          urgent: input.urgent === true,
        });
        return {
          success: res.ok === true,
          ...res,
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
