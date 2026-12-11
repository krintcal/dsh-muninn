import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { createMetaStore } from '../src/meta.js';
import { openMemoryDb } from '../src/db.js';
import { syncSessionIndex } from '../src/session-indexer.js';

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('meta 读盘缓存：连续 100 次 get 仅读 1 次盘、写后立即可见、外部改写自动失效', () => {
  const dir = tmpDir('muninn-meta-cache-');
  const meta = createMetaStore(dir);
  meta.recordAdd('memory', '条目 A');

  // 创建新的实例测冷启动 + 100 次读命中缓存
  const meta2 = createMetaStore(dir);
  let reads = 0;
  const origRead = fs.readFileSync;
  fs.readFileSync = function patchedRead(p, ...rest) {
    if (String(p) === meta2.filePath) reads += 1;
    return origRead.call(this, p, ...rest);
  };
  try {
    for (let i = 0; i < 100; i += 1) {
      const rec = meta2.get('memory', '条目 A');
      assert.ok(rec);
    }
    assert.equal(reads, 1, '100 consecutive gets should only read disk once');

    // 写后立即可见，且不依赖重新读盘
    meta2.setPinned('memory', '条目 A', true);
    assert.equal(meta2.isPinned('memory', '条目 A'), true);
    assert.equal(reads, 1, 'write-through cache should not require re-reading disk');

    // 外部直接修改文件（不同大小）后缓存自动失效
    const raw = JSON.parse(origRead.call(fs, meta2.filePath, 'utf8'));
    raw.entries['external_key'] = { target: 'memory', pinned: false, extra: 'external-change-padding' };
    fs.writeFileSync(meta2.filePath, JSON.stringify(raw, null, 2), 'utf8');
    const all = meta2.all();
    assert.ok(all.external_key, 'external file update should invalidate cache');
    assert.equal(reads, 2, 'external update should trigger exactly one reload');
  } finally {
    fs.readFileSync = origRead;
  }
});

test('会话索引窗口清理：落出 maxFiles 窗口的旧会话从三张表同步清除', () => {
  const dir = tmpDir('muninn-sess-prune-');
  const sessionsDir = path.join(dir, 'sessions');
  const projDir = path.join(sessionsDir, 'proj-1');
  fs.mkdirSync(projDir, { recursive: true });

  const makeSession = (id, mtimeMs, text) => {
    const sdir = path.join(projDir, id);
    fs.mkdirSync(sdir, { recursive: true });
    const fp = path.join(sdir, 'session.jsonl');
    fs.writeFileSync(
      fp,
      `${JSON.stringify({ type: 'user/message', time: mtimeMs, data: { content: text } })}\n`,
      'utf8',
    );
    const sec = mtimeMs / 1000;
    fs.utimesSync(fp, sec, sec);
  };

  const base = Date.now() - 100_000;
  makeSession('sess-old-1', base + 1000, '非常古老的历史消息一号');
  makeSession('sess-old-2', base + 2000, '非常古老的历史消息二号');
  makeSession('sess-new-1', base + 3000, '最近会话消息三号');
  makeSession('sess-new-2', base + 4000, '最近会话消息四号');

  const memDb = openMemoryDb(dir);
  try {
    const first = syncSessionIndex(memDb, { sessionsDir, maxFiles: 10 });
    assert.equal(first.indexed, 4);
    assert.equal(first.pruned, 0);

    // 收缩窗口到 2：最旧的两个 sess-old-1 / sess-old-2 必须从三张表彻底清除
    const second = syncSessionIndex(memDb, { sessionsDir, maxFiles: 2, vacuumThreshold: 2 });
    assert.equal(second.pruned, 2);

    const stateRows = memDb.db.prepare('SELECT session_id FROM session_index_state ORDER BY session_id').all();
    assert.deepEqual(
      stateRows.map((r) => r.session_id),
      ['sess-new-1', 'sess-new-2'],
    );
    const msgCount = memDb.db.prepare('SELECT COUNT(*) AS c FROM session_messages WHERE session_id LIKE ?').get('sess-old-%').c;
    const ftsCount = memDb.db.prepare('SELECT COUNT(*) AS c FROM session_messages_fts WHERE session_id LIKE ?').get('sess-old-%').c;
    assert.equal(msgCount, 0);
    assert.equal(ftsCount, 0);
  } finally {
    memDb.close();
  }
});
