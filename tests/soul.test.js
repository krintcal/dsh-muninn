import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createSoulStore, SOUL_PRESETS } from '../src/soul.js';
import { buildConstellationGraph } from '../src/graph.js';
import { MemoryStore } from '../src/store.js';
import { createWebApi } from '../src/web.js';

test('createSoulStore：保存、启用开关、renderPrompt、历史快照回滚与导入 Hermes SOUL', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memsoul-'));
  const soul = createSoulStore(dir);

  assert.equal(soul.renderPrompt(), '');
  assert.ok(SOUL_PRESETS.length >= 3);

  const s1 = soul.save('Be direct and concise.');
  assert.equal(s1.content.trim(), 'Be direct and concise.');
  assert.equal(s1.enabled, true);
  assert.match(soul.renderPrompt(), /# SOUL/);
  assert.match(soul.renderPrompt(), /Be direct and concise\./);

  // 暂停注入后 renderPrompt 返回空串
  soul.setEnabled(false);
  assert.equal(soul.renderPrompt(), '');
  soul.setEnabled(true);

  // 第二次修改后保留历史版本，并可一键恢复第一版
  const s2 = soul.save('Second persona version.');
  assert.ok(s2.history.length >= 2);
  const firstSnap = s2.history.find((item) => item.content === 'Be direct and concise.');
  assert.ok(firstSnap);

  const restored = soul.restore(firstSnap.id);
  assert.equal(restored.content.trim(), 'Be direct and concise.');

  // 导入自定义 Hermes SOUL.md
  const hermesFile = path.join(dir, 'fake-hermes-SOUL.md');
  fs.writeFileSync(hermesFile, 'You are Hermes Agent. No filler.', 'utf8');
  const imported = soul.importFromHermes(hermesFile);
  assert.match(imported.content, /Hermes Agent/);
});

test('0.22.0 3D 星图与 Web /soul API：SOUL 锚定原点 (0,0,0) 且节点带 3D 坐标', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memsoul-graph-'));
  const store = new MemoryStore({ dir });
  const soul = createSoulStore(dir);
  store.add('memory', 'Use pnpm for workspace scripts');
  soul.save('Be direct.');

  const graph = buildConstellationGraph({ store, soul });
  assert.equal(graph.stats.hasSoul, true);
  const core = graph.nodes.find((n) => n.id === 'soul:core');
  assert.ok(core);
  assert.deepEqual([core.x, core.y, core.z], [0, 0, 0]);

  const memNode = graph.nodes.find((n) => n.target === 'memory');
  assert.equal(typeof memNode.z, 'number');

  const api = createWebApi({ store, soul });
  assert.equal(api.soulGet().ok, true);
  const updated = api.soulUpdate({ action: 'save', content: 'Updated via web API.' });
  assert.equal(updated.ok, true);
  assert.match(updated.soul.content, /Updated via web API/);
});
