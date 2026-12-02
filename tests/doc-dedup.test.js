import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { findDocOverlap } from '../src/doc-dedup.js';
import { MemoryStore } from '../src/store.js';
import { createNudgeScheduler } from '../src/nudge.js';
import { FLUSH_HINT, renderLiveSnapshot } from '../src/snapshot.js';

test('findDocOverlap 与 store.add：检测 AGENTS.md / CLAUDE.md 重叠（warn / reject / off）', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'memdoc-cwd-'));
  fs.writeFileSync(
    path.join(cwd, 'AGENTS.md'),
    '# 规范\n- 所有前端项目统一使用 pnpm 管理依赖，禁止混用 npm\n',
    'utf8',
  );

  const overlap = findDocOverlap(cwd, '所有前端项目统一使用 pnpm 管理依赖，禁止混用 npm');
  assert.ok(overlap);
  assert.equal(overlap.file, 'AGENTS.md');
  assert.ok(overlap.similarity >= 0.85);

  // warn 模式：照常写入，但附带 doc_overlap 与 warnings
  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'memdoc-s1-'));
  const storeWarn = new MemoryStore({ dir: dir1, cwd, docDedupMode: 'warn' });
  const res = storeWarn.add('memory', '所有前端项目统一使用 pnpm 管理依赖，禁止混用 npm');
  assert.equal(res.success, true);
  assert.ok(res.doc_overlap);
  assert.ok(res.warnings.some((w) => w.includes('AGENTS.md')));

  // reject 模式：直接拒绝写入
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'memdoc-s2-'));
  const storeReject = new MemoryStore({ dir: dir2, cwd, docDedupMode: 'reject' });
  assert.throws(
    () => storeReject.add('memory', '所有前端项目统一使用 pnpm 管理依赖，禁止混用 npm'),
    /already covered by AGENTS\.md/,
  );

  // user 轨不受项目文档去重约束
  const userRes = storeReject.add('user', '所有前端项目统一使用 pnpm 管理依赖，禁止混用 npm');
  assert.equal(userRes.success, true);
});

test('0.19.0 Pre-Compaction Memory Flush：压缩事件与高水位触发，快照输出 FLUSH_HINT，完成后清除', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memflush-'));
  const store = new MemoryStore({ dir });
  const listeners = new Set();
  const ctx = {
    on(event, fn) {
      if (event === 'session/event') listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  const emit = (session, event) => {
    for (const fn of listeners) fn(session, event);
  };

  const scheduler = createNudgeScheduler({ ctx, store, config: { dir, preCompactionFlush: true, flushContextRatio: 0.75 } });
  assert.equal(scheduler.isFlushDue(), false);

  // 1) 未触发时快照不含 FLUSH_HINT
  const snapBefore = renderLiveSnapshot({ store, flushDue: scheduler.isFlushDue() });
  assert.ok(!snapBefore.includes(FLUSH_HINT));

  // 2) 高水位触发（80% >= 75%）
  emit({ id: 'sess-a' }, { type: 'request/context', data: { contextWindow: 100000 } });
  emit({ id: 'sess-a' }, { type: 'step/end', data: { usage: { inputTokens: 80000 } } });
  assert.equal(scheduler.isFlushDue('sess-a'), true);

  const snapDue = renderLiveSnapshot({ store, flushDue: scheduler.isFlushDue() });
  assert.ok(snapDue.includes(FLUSH_HINT));

  // 3) finishReview 后自动清除
  scheduler.finishReview('sess-a');
  assert.equal(scheduler.isFlushDue('sess-a'), false);

  // 4) 压缩事件直接触发
  emit({ id: 'sess-b' }, { type: 'context/compact', data: {} });
  assert.equal(scheduler.isFlushDue('sess-b'), true);
  scheduler.clearFlush();
  assert.equal(scheduler.isFlushDue(), false);
  scheduler.dispose();
});
