import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createMetaStore, entryKey } from '../src/meta.js';
import { MemoryStore } from '../src/store.js';
import { createPendingStore } from '../src/pending.js';
import { createCurator } from '../src/curator.js';
import { createSkillLibrary } from '../src/skills.js';
import { searchMemory } from '../src/search.js';
import { filterKeyEntries, matchGlob, parsePathTag } from '../src/tracks.js';
import { createWebApi } from '../src/web.js';

test('meta store：记录 add / patch(supersedes+继承pinned) / hits / remove', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memmeta-'));
  const meta = createMetaStore(dir);
  const t1 = new Date('2026-10-01T00:00:00Z');
  const t2 = new Date('2026-10-02T00:00:00Z');

  meta.recordAdd('memory', 'old fact', { source: 'tool', now: t1 });
  meta.setPinned('memory', 'old fact', true);
  assert.equal(meta.isPinned('memory', 'old fact'), true);

  meta.recordPatch('memory', 'old fact', 'new fact', { source: 'tool', now: t2 });
  assert.equal(meta.get('memory', 'old fact'), null);
  const patched = meta.get('memory', 'new fact');
  assert.ok(patched);
  assert.equal(patched.created_at, t1.toISOString());
  assert.equal(patched.pinned, true);
  assert.equal(patched.supersedes, entryKey('memory', 'old fact'));

  meta.recordHits([{ target: 'memory', entry: 'new fact' }], { now: t2 });
  assert.equal(meta.get('memory', 'new fact').hit_count, 1);

  meta.recordRemove('memory', 'new fact');
  assert.equal(meta.get('memory', 'new fact'), null);
});

test('Memory Curator：超期未 pinned 记忆备份冷归档 + 提交 pending 移除提案，且冷归档可被检索', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memcur-'));
  const skillsDir = path.join(dir, 'skills');
  const store = new MemoryStore({ dir });
  const meta = createMetaStore(dir);
  const pending = createPendingStore(path.join(dir, 'pending'));
  const library = createSkillLibrary({ dir: skillsDir, usageFile: path.join(dir, 'skill-usage.json') });

  const oldDate = new Date('2026-08-01T00:00:00Z');
  const nowDate = new Date('2026-12-01T00:00:00Z');

  store.add('memory', 'stale temporary proxy note');
  meta.recordAdd('memory', 'stale temporary proxy note', { now: oldDate });

  store.add('memory', 'core pinned rule');
  meta.recordAdd('memory', 'core pinned rule', { now: oldDate });
  meta.setPinned('memory', 'core pinned rule', true);

  const curator = createCurator({
    library,
    stateDir: dir,
    store,
    meta,
    pending,
    config: { memoryArchiveAfterDays: 60 },
  });

  const summary = curator.run({ now: nowDate.getTime() });
  assert.equal(summary.memory_stale.length, 1);
  assert.equal(summary.memory_stale[0].entry, 'stale temporary proxy note');
  assert.ok(summary.memory_stale[0].pending_id);

  // pending 队列里已排队，且冷归档文件已落地
  assert.equal(pending.list().length, 1);
  const archiveFile = path.join(dir, 'archive', 'memory.md');
  assert.ok(fs.existsSync(archiveFile));

  // 即使从热区移除后，searchMemory 依然能搜到冷归档并带 archived:true
  store.remove('memory', 'stale temporary proxy note');
  const hits = searchMemory(store, 'temporary proxy');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].archived, true);
});

test('KEY.md 路径条件注入：matchGlob / parsePathTag / filterKeyEntries', () => {
  assert.equal(matchGlob('src/auth/login.js', 'src/auth/**'), true);
  assert.equal(matchGlob('src/ui/button.js', 'src/auth/**'), false);
  assert.equal(matchGlob('package.json', 'package.json'), true);

  const entries = [
    '全局通用规则',
    '鉴权 token 必须走 HttpOnly [path:src/auth/**]',
    '发布分支禁止改 schema [branch:release] [path:src/db/**]',
  ];

  // activePaths 未传时不隐藏
  assert.equal(filterKeyEntries(entries, 'main').length, 2);

  // 仅触及 src/ui/app.js 时，auth 条目被过滤，通用规则保留
  const uiFiltered = filterKeyEntries(entries, 'main', ['src/ui/app.js']);
  assert.deepEqual(uiFiltered, ['全局通用规则']);

  // 触及 src/auth/jwt.js 时，auth 条目被注入
  const authFiltered = filterKeyEntries(entries, 'main', ['src/auth/jwt.js']);
  assert.equal(authFiltered.length, 2);
  assert.ok(parsePathTag(entries[1]).patterns.includes('src/auth/**'));
});

test('Web API pinEntry：固定/取消固定并反映在 state.pinned 中', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mempin-'));
  const store = new MemoryStore({ dir });
  const meta = createMetaStore(dir);
  store.add('memory', 'keep forever');

  const api = createWebApi({ store, meta });
  const pinned = api.pinEntry({ target: 'memory', entry: 'keep forever', pinned: true });
  assert.equal(pinned.ok, true);
  assert.equal(pinned.pinned, true);
  assert.deepEqual(pinned.state.pinned.memory, ['keep forever']);

  const unpinned = api.pinEntry({ target: 'memory', entry: 'keep forever', pinned: false });
  assert.equal(unpinned.ok, true);
  assert.equal(unpinned.pinned, false);
  assert.equal(unpinned.state.pinned, undefined);
});
