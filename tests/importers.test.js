import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildImportBundle, importFromClaudeCode, importFromHermes } from '../src/importers.js';
import { ENTRY_DELIMITER, MemoryStore } from '../src/store.js';
import { createWebApi } from '../src/web.js';

test('importFromHermes：解析 § 分隔的 MEMORY.md / USER.md 为标准同步 bundle', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-imp-'));
  fs.writeFileSync(path.join(dir, 'MEMORY.md'), `note A${ENTRY_DELIMITER}note B`, 'utf8');
  fs.writeFileSync(path.join(dir, 'USER.md'), '- prefers dark mode\n- concise Chinese replies\n', 'utf8');

  const bundle = importFromHermes(dir);
  assert.equal(bundle.format, 'dsh-memory-notes/v1');
  assert.deepEqual(bundle.targets.memory, ['note A', 'note B']);
  assert.deepEqual(bundle.targets.user, ['prefers dark mode', 'concise Chinese replies']);
});

test('importFromClaudeCode：解析带 frontmatter 的 memory/*.md 并映射到 user / key / memory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-imp-'));
  const memDir = path.join(root, 'proj-x', 'memory');
  fs.mkdirSync(memDir, { recursive: true });
  fs.writeFileSync(path.join(memDir, 'MEMORY.md'), '# index\n- [u](user_role.md)\n', 'utf8');
  fs.writeFileSync(
    path.join(memDir, 'user_role.md'),
    '---\nname: user role\ntype: user\n---\nSenior backend engineer working on macOS\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(memDir, 'proj_freeze.md'),
    '---\nname: freeze\ntype: project\n---\nRelease freeze starts Friday\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(memDir, 'fb_test.md'),
    '---\nname: test\ntype: feedback\n---\nAlways run real DB in integration tests\n',
    'utf8',
  );

  const bundle = importFromClaudeCode(root);
  assert.deepEqual(bundle.targets.user, ['Senior backend engineer working on macOS']);
  assert.deepEqual(bundle.targets.key, ['Release freeze starts Friday']);
  assert.deepEqual(bundle.targets.memory, ['Always run real DB in integration tests']);
});

test('Web API importExternal：通过 mergeBundle 合并外部目录并支持幂等重复导入', () => {
  const hermesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-web-'));
  fs.writeFileSync(path.join(hermesDir, 'MEMORY.md'), 'imported from hermes', 'utf8');

  const storeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-web-'));
  const store = new MemoryStore({ dir: storeDir });
  const api = createWebApi({ store });

  const first = api.importExternal({ format: 'hermes', dir: hermesDir });
  assert.equal(first.ok, true);
  assert.equal(first.added, 1);
  assert.deepEqual(store.entries('memory'), ['imported from hermes']);

  // 重复导入幂等
  const second = api.importExternal({ format: 'hermes', dir: hermesDir });
  assert.equal(second.ok, true);
  assert.equal(second.added, 0);

  assert.throws(() => buildImportBundle('unknown'), /Unsupported import format/);
});
