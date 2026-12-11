/**
 * `im_send` 工具：主动向已连接的微信 / Telegram 渠道发送消息或进度汇报。
 *
 * 适用于：
 *   - 任意工作区会话 / 定时任务 / 心跳唤醒后，需要把结果或提醒主动推送给用户；
 *   - 遵循网关的夜间免打扰时段门禁（除非显式标记 urgent: true）。
 */

const DESCRIPTION = `Proactively send a text message, image, or file to the user's connected IM channel (WeChat by default, or Telegram).

Use this tool when you need to notify/report results or send an image/file (via file_path or file_paths) to the user on their IM app.
Note: Plain text replies inside an active WeChat/Telegram channel window are delivered automatically at turn end, and files presented via deliverables are also forwarded automatically — use im_send to send images/files directly or to message the user from another session.`;

const PARAMETERS = {
  type: 'object',
  properties: {
    text: {
      type: 'string',
      description: 'Optional plain text or concise Markdown message / caption to deliver to the user.',
    },
    file_path: {
      type: 'string',
      description: 'Optional absolute local path to an image (.png/.jpg/.webp/.gif), video, or file to upload and send.',
    },
    file_paths: {
      type: 'array',
      items: { type: 'string' },
      description: 'Optional list of absolute local file paths to upload and send.',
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
          text: input.text || '',
          filePath: input.file_path || '',
          filePaths: Array.isArray(input.file_paths) ? input.file_paths : [],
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
