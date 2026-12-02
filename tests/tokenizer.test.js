import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { extractTerms, jaccardSimilarity, tokenize } from '../src/tokenizer.js';
import { MemoryStore, similarity } from '../src/store.js';
import { findConflictGroups } from '../src/conflicts.js';

test('extractTerms：英文保持词元，中文切分为相邻 bigram，单字保留', () => {
  assert.deepEqual(extractTerms('DSH memory'), ['dsh', 'memory']);
  assert.deepEqual(extractTerms('记忆目录'), ['记忆', '忆目', '目录']);
  assert.deepEqual(extractTerms('用pnpm装包'), ['用', 'pnpm', '装包']);
});

test('tokenize 保持基础切分行为兼容', () => {
  assert.deepEqual(tokenize('记忆 选择性 很重要'), ['记忆', '选择性', '很重要']);
});

test('jaccardSimilarity：中文微调/增删字仍能识别高相似度', () => {
  const a = '本机 Mac 已装好 dsh-memory-notes，记忆目录落在全局路径';
  const b = '本机 Mac 装好 dsh-memory-notes，记忆目录在全局路径';
  const score = jaccardSimilarity(a, b);
  assert.ok(score >= 0.75, `expected >= 0.75, got ${score}`);
  assert.equal(similarity(a, b), score);
});

test('中文近重复门（0.75）与冲突检测（0.8）生效', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memtok-'));
  const store = new MemoryStore({ dir, addSimilarityLimit: 0.75 });
  const first = '所有前端项目默认统一使用 pnpm 管理依赖，不要混用 npm';
  const nearDup = '所有前端项目默认统一使用 pnpm 管理依赖，不要用 npm';
  store.add('memory', first);
  assert.throws(() => store.add('memory', nearDup), /similar/i);

  const pairs = findConflictGroups([first, nearDup], { threshold: 0.8 });
  assert.equal(pairs.length, 1);
  assert.ok(pairs[0].similarity >= 0.8);
});
