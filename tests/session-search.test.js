import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import { parseSessionJsonl, searchSessions } from '../src/session-search.js';
import { MemoryStore } from '../src/store.js';
import { toolDefinition } from '../src/tool.js';

function makeV4Session({ id, title, cwd = '/tmp/proj', messages = [] }) {
  const lines = [
    JSON.stringify({ type: 'session', version: 4, id, createdAt: 1796090000000, cwd }),
    JSON.stringify({ type: 'session/title', seq: 1, time: 1796090001000, data: { title } }),
  ];
  let seq = 2;
  for (const m of messages) {
    if (m.role === 'user') {
      lines.push(
        JSON.stringify({
          type: 'user/message',
          seq: seq++,
          time: m.time ?? 1796090002000,
          data: {
            content: [{ type: 'text', text: m.text }],
            source: { kind: m.sourceKind ?? 'user' },
          },
        }),
      );
    } else {
      lines.push(
        JSON.stringify({
          type: 'assistant/message',
          seq: seq++,
          time: m.time ?? 1796090003000,
          data: {
            message: {
              role: 'assistant',
              content: [
                ...(m.reasoning ? [{ type: 'reasoning', text: m.reasoning }] : []),
                { type: 'text', text: m.text },
              ],
            },
          },
        }),
      );
    }
  }
  return `${lines.join('\n')}\n`;
}

test('parseSessionJsonl：提取真实用户与助手正文，过滤 system-reminder 与 reasoning', () => {
  const raw = makeV4Session({
    id: 'sess-1',
    title: '排查端口冲突',
    messages: [
      { role: 'user', text: '<system-reminder>内部注入</system-reminder>' },
      { role: 'user', text: '提醒：记住不要打扰', sourceKind: 'memory-review' },
      { role: 'user', text: '本机 52463 端口被占用了怎么查？' },
      { role: 'assistant', reasoning: 'secret internal thought', text: '可以用 lsof -i :52463 查看占用进程。' },
    ],
  });

  const parsed = parseSessionJsonl(raw);
  assert.equal(parsed.id, 'sess-1');
  assert.equal(parsed.title, '排查端口冲突');
  assert.equal(parsed.messages.length, 2);
  assert.equal(parsed.messages[0].role, 'user');
  assert.match(parsed.messages[0].text, /52463/);
  assert.equal(parsed.messages[1].role, 'assistant');
  assert.doesNotMatch(parsed.messages[1].text, /secret internal thought/);
});

test('searchSessions：读取 zstd 压缩会话，支持中文 BM25 与 excludeSessionId', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'memsess-'));
  const wsDir = path.join(root, '--tmp-proj--');
  const s1Dir = path.join(wsDir, 'sess-old');
  const s2Dir = path.join(wsDir, 'sess-cur');
  fs.mkdirSync(s1Dir, { recursive: true });
  fs.mkdirSync(s2Dir, { recursive: true });

  const s1Raw = makeV4Session({
    id: 'sess-old',
    title: 'QQ 邮箱接入',
    messages: [
      { role: 'user', text: '帮我配置 dsh-email 连接 QQ 邮箱授权码' },
      { role: 'assistant', text: '已连通 QQ 邮箱与网易邮箱，IMAP 端口使用 993。' },
    ],
  });
  const s2Raw = makeV4Session({
    id: 'sess-cur',
    title: '当前会话',
    messages: [{ role: 'user', text: '同样提到 QQ 邮箱授权码' }],
  });

  if (typeof zlib.zstdCompressSync === 'function') {
    fs.writeFileSync(path.join(s1Dir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(s1Raw, 'utf8')));
    fs.writeFileSync(path.join(s2Dir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(s2Raw, 'utf8')));
  } else {
    fs.writeFileSync(path.join(s1Dir, 'session.v4.jsonl'), s1Raw, 'utf8');
    fs.writeFileSync(path.join(s2Dir, 'session.v4.jsonl'), s2Raw, 'utf8');
  }

  const hits = searchSessions('邮箱 授权码', { sessionsDir: root, excludeSessionId: 'sess-cur' });
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].session_id, 'sess-old');
  assert.equal(hits[0].title, 'QQ 邮箱接入');
  assert.ok(hits.every((h) => h.session_id !== 'sess-cur'));

  // 工具面 action:'search_sessions'
  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'memsess-store-'));
  const store = new MemoryStore({ dir: storeDir });
  const tool = toolDefinition({ store, config: { sessionsDir: root } });
  const res = tool.execute({ action: 'search_sessions', query: 'IMAP 993' });
  assert.equal(res.success, true);
  assert.equal(res.count, 1);
  assert.match(res.matches[0].snippet, /993/);

  const empty = tool.execute({ action: 'search_sessions', query: '  ' });
  assert.equal(empty.success, false);
});
