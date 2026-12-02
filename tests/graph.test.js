import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildConstellationGraph } from '../src/graph.js';
import { createMetaStore } from '../src/meta.js';
import { MemoryStore } from '../src/store.js';
import { createWebApi } from '../src/web.js';

test('buildConstellationGraph：生成五轨节点、中文语义连线、Pin/热度权重与确定性坐标', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memgraph-'));
  const store = new MemoryStore({ dir, targets: ['memory', 'user', 'project'], files: { project: 'PROJECT.md' } });
  const meta = createMetaStore(dir);

  const a = '本机 macOS 记忆目录落在全局 ~/.dsh/memories 路径';
  const b = '本机 macOS 记忆目录与 Windows 端相互独立';
  const c = '用户喜欢极简星图与中文回复';
  store.add('memory', a);
  store.add('project', b);
  store.add('user', c);

  meta.recordAdd('memory', a);
  meta.setPinned('memory', a, true);
  meta.recordHits([{ target: 'memory', entry: a }, { target: 'memory', entry: a }]);

  const g1 = buildConstellationGraph({ store, meta, edgeThreshold: 0.2 });
  const g2 = buildConstellationGraph({ store, meta, edgeThreshold: 0.2 });

  assert.equal(g1.stats.nodeCount, 3);
  assert.equal(g1.stats.pinnedCount, 1);
  assert.ok(g1.edges.length >= 1, '高度相关的两条中文记忆应生成星座连线');

  const nodeA = g1.nodes.find((n) => n.entry === a);
  assert.equal(nodeA.pinned, true);
  assert.equal(nodeA.hits, 2);
  assert.ok(nodeA.degree >= 1);

  // 确定性坐标：连续两次生成坐标逐字节一致
  assert.deepEqual(g1.nodes.map((n) => [n.id, n.x, n.y]), g2.nodes.map((n) => [n.id, n.x, n.y]));

  // Web API graph() 正常返回
  const api = createWebApi({ store, meta });
  const res = api.graph();
  assert.equal(res.ok, true);
  assert.equal(res.nodes.length, 3);
});
