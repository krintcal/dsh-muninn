import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { openMemoryDb } from '../src/db.js';
import { createEngineConfigStore } from '../src/engine-config.js';
import { createExtractor } from '../src/extractor.js';
import { createGraphRag } from '../src/graph-rag.js';
import { createLocalHrrEmbedder, embedLocalHrr, LOCAL_HRR_MODEL } from '../src/local-embedder.js';
import { createPrefetcher } from '../src/prefetch.js';
import { LocalSqliteProvider, createMemoryManager } from '../src/provider.js';
import { createReflector } from '../src/reflect.js';
import { MemoryStore } from '../src/store.js';
import { toolDefinition } from '../src/tool.js';
import { cosineSimilarity, createVectorStore } from '../src/vector-store.js';
import { createWebApi } from '../src/web.js';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-hermes-gaps-'));
}

test('模块 1：零依赖 256 维本地 HRR 全息向量跨词语义召回 + 每日预算熔断器', async () => {
  const v1 = embedLocalHrr('平时统一使用 pnpm 管理项目依赖');
  const v2 = embedLocalHrr('我偏好什么包管理工具？');
  const v3 = embedLocalHrr('今天天气很好适合去爬山');
  assert.equal(v1.length, 256);
  assert.ok(cosineSimilarity(v1, v2) > cosineSimilarity(v1, v3), '同概念跨词相似度应明显高于无关文本');

  const dir = tmpDir();
  try {
    const cfg = createEngineConfigStore(dir);
    cfg.save({ maxAuxCallsPerDay: 2, auxEndpoint: 'http://127.0.0.1:11434/v1/chat/completions', auxApiKey: 'secret-key' });
    const pub = cfg.getPublic();
    assert.equal(pub.hasAuxKey, true);
    assert.equal(pub.auxApiKey, undefined, '对外视图不得泄露明文 API Key');
    assert.equal(cfg.consumeAuxBudget(), true);
    assert.equal(cfg.consumeAuxBudget(), true);
    assert.equal(cfg.consumeAuxBudget(), false, '超过每日上限后熔断器必须生效');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('模块 2 + 3：1-Hop 实体图谱三路 RRF 召回 + Reflect 认知反思 + 压缩后首轮恢复锚点', async () => {
  const dir = tmpDir();
  const store = new MemoryStore({ dir });
  store.add('memory', 'dsh-memory-notes 修改 client.js 必须通过 tokens.test.js 校验');
  store.add('user', '以后请一律使用 pnpm 管理依赖');
  store.add('user', '平时偏好简洁中文回复');
  store.add('memory', 'dsh-memory-notes 底层采用 node:sqlite 与 FTS5');

  const db = openMemoryDb(dir);
  const engineConfig = createEngineConfigStore(dir);
  const vectorStore = createVectorStore({ db, embedder: createLocalHrrEmbedder(), model: LOCAL_HRR_MODEL });
  const graphRag = createGraphRag({ db });
  const prefetcher = createPrefetcher({ db, vectorStore, graphRag });
  const extractor = createExtractor({ store, db, vectorStore, graphRag, engineConfig });
  const enqueuedItems = [];
  const suggestions = { enqueue: (rec) => enqueuedItems.push(rec) };
  const reflector = createReflector({ db, engineConfig, suggestions });

  const manager = createMemoryManager({
    provider: new LocalSqliteProvider({
      db,
      store,
      prefetcher,
      extractor,
      vectorStore,
      graphRag,
      reflector,
      engineConfig,
    }),
  });

  try {
    await manager.initialize();

    // 1. 1-Hop 图谱召回：查 tokens.test.js 能沿 dsh-memory-notes 实体拉出关联的 sqlite 事实
    const graphHits = graphRag.expandOneHopFacts('检查 tokens.test.js 的约束');
    assert.ok(graphHits.length >= 2, '1-hop 图谱应召回同实体簇下的多条事实');

    // 2. 三路 RRF 自动召回（跨词「包管理」命中 pnpm）
    const recall1 = await manager.prefetch('这个项目的包管理工具选型是什么？', { sessionId: 's1' });
    assert.ok(recall1.count >= 1);
    assert.match(recall1.text, /pnpm/);

    // 3. Reflect 工具 + 推送建议队列
    const tool = toolDefinition({ store, memoryManager: manager });
    const refRes = await tool.execute({ action: 'reflect', enqueue_suggestions: true });
    assert.equal(refRes.success, true);
    assert.equal(refRes.mode, 'local');
    assert.ok(refRes.insights.length >= 1);
    assert.ok(enqueuedItems.length >= 1);

    // 4. 压缩前检查点 + 压缩后首轮自动恢复锚点（消费一次即清除）
    const cp = await manager.handleBeforeCompact({
      sessionId: 's1',
      turnCount: 18,
      messages: [{ role: 'user', content: '记住发布前必须同步到 desktop profile 并重启' }],
    });
    assert.ok(cp.checkpointId);
    assert.ok(cp.extracted >= 1);

    const postCompactRecall = await manager.prefetch('继续', { sessionId: 's1' });
    assert.equal(postCompactRecall.count, 1, '压缩后即使输入寒暄词也应注入一次恢复锚点');
    assert.match(postCompactRecall.text, /压缩前检查点/);

    const secondTurnTrivial = await manager.prefetch('继续', { sessionId: 's1' });
    assert.equal(secondTurnTrivial.count, 0, '恢复锚点消费一次后应自动清除');

    // 5. Web /engine 路由
    const webApi = createWebApi({ store, memoryManager: manager });
    const eng = webApi.engineGet();
    assert.equal(eng.ok, true);
    assert.ok(eng.stats.embeddings >= 4);
    const reindexed = await webApi.engineAction({ action: 'reindex' });
    assert.equal(reindexed.ok, true);
    assert.ok(reindexed.factsIndexed >= 4);
  } finally {
    await manager.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
