import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import { decompressSessionBuffer, syncSessionIndex } from '../src/session-indexer.js';
import { openMemoryDb } from '../src/db.js';

/** 造一个「多帧拼接」的 zstd 文件，模拟 DSH 每次追加写一帧的真实布局。 */
function writeFrames(file, lines) {
  const frames = lines.map((line) => zlib.zstdCompressSync(Buffer.from(`${line}\n`, 'utf8')));
  fs.writeFileSync(file, Buffer.concat(frames));
}

function tempSessions() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-frames-'));
  const dir = path.join(root, 'proj', 'session-x');
  fs.mkdirSync(dir, { recursive: true });
  return { root, dir, file: path.join(dir, 'session.v4.jsonl.zstd') };
}

const SESSION_HEAD = JSON.stringify({ type: 'session', version: 4, id: 'session-x', createdAt: 1700000000000 });
const userLine = (text) => JSON.stringify({ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } });
const asstLine = (text) => JSON.stringify({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });

test('decompressSessionBuffer：多帧拼接要全部解出来（旧实现只解第一帧）', () => {
  const { file } = tempSessions();
  writeFrames(file, [SESSION_HEAD, userLine('第一句'), asstLine('第二句'), userLine('第三句')]);
  const text = decompressSessionBuffer(fs.readFileSync(file));
  assert.match(text, /第一句/);
  assert.match(text, /第二句/);
  assert.match(text, /第三句/, '最后一帧不能丢');
  // 对照：单调用只解第一帧
  const naive = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8');
  assert.doesNotMatch(naive, /第三句/, '这正是原来的 bug');
});

test('decompressSessionBuffer：单帧与纯文本照旧', () => {
  const one = zlib.zstdCompressSync(Buffer.from('hello\n', 'utf8'));
  assert.equal(decompressSessionBuffer(one), 'hello\n');
});

test('decompressSessionBuffer：尾部半截帧丢掉但不废掉整个会话', () => {
  const { file } = tempSessions();
  writeFrames(file, [SESSION_HEAD, userLine('完整一句')]);
  const good = fs.readFileSync(file);
  // 追加一段伪造的 frame 头 + 垃圾，模拟写到一半崩了
  fs.writeFileSync(file, Buffer.concat([good, Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0x00, 0x01, 0x02])]));
  const text = decompressSessionBuffer(fs.readFileSync(file));
  assert.match(text, /完整一句/);
});

test('syncSessionIndex：多帧会话的消息真的进库（回归原 bug）', () => {
  const { root, file } = tempSessions();
  writeFrames(file, [SESSION_HEAD, userLine('怎么派活给 opencode'), asstLine('用 --dir 限定目录')]);
  const memDb = openMemoryDb(fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-db-')));
  const out = syncSessionIndex(memDb, { sessionsDir: root });
  assert.equal(out.indexed, 1);
  const n = memDb.db.prepare('SELECT COUNT(*) AS n FROM session_messages').get().n;
  assert.equal(n, 2, '两条消息都该在库里，而不是 0');
  const roles = memDb.db.prepare('SELECT role FROM session_messages ORDER BY seq').all().map((r) => r.role);
  assert.deepEqual(roles, ['user', 'assistant']);
  memDb.db.close();
});

test('syncSessionIndex：落出窗口的会话索引会被清掉（防无限膨胀）', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-window-'));
  for (const id of ['a', 'b', 'c']) {
    const dir = path.join(root, 'proj', `session-${id}`);
    fs.mkdirSync(dir, { recursive: true });
    writeFrames(path.join(dir, 'session.v4.jsonl.zstd'), [
      JSON.stringify({ type: 'session', version: 4, id: `session-${id}`, createdAt: 1700000000000 }),
      userLine(`来自 ${id}`),
    ]);
  }
  const memDb = openMemoryDb(fs.mkdtempSync(path.join(os.tmpdir(), 'muninn-db-')));
  syncSessionIndex(memDb, { sessionsDir: root, maxFiles: 3 });
  assert.equal(memDb.db.prepare('SELECT COUNT(*) AS n FROM session_index_state').get().n, 3);

  // 删掉最老的一个目录，再同步：它应当被 prune 掉
  fs.rmSync(path.join(root, 'proj', 'session-a'), { recursive: true, force: true });
  const out = syncSessionIndex(memDb, { sessionsDir: root, maxFiles: 3 });
  assert.equal(out.pruned, 1);
  assert.equal(memDb.db.prepare('SELECT COUNT(*) AS n FROM session_index_state').get().n, 2);
  assert.equal(memDb.db.prepare("SELECT COUNT(*) AS n FROM session_messages WHERE session_id = 'session-a'").get().n, 0);
  memDb.db.close();
});
