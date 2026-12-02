import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';

import { openMemoryDb } from '../src/db.js';
import { createExtractor, extractFactsL1 } from '../src/extractor.js';
import { createPrefetcher, isTrivialPrompt } from '../src/prefetch.js';
import { LocalSqliteProvider, createMemoryManager } from '../src/provider.js';
import { querySessionIndex, redactSensitiveText, syncSessionIndex } from '../src/session-indexer.js';
import { MemoryStore } from '../src/store.js';
import { toolDefinition } from '../src/tool.js';
import { createVectorStore } from '../src/vector-store.js';
import { createWebApi } from '../src/web.js';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-hermes-engine-'));
}

test('SQLite FTS5 引擎：中英双语检索、双向同步、置顶加权与命中计数', () => {
  const dir = tmpDir();
  const store = new MemoryStore({ dir });
  store.add('memory', '本地开发环境使用 macOS 与 Node 26 内置 sqlite');
  store.add('user', '偏好简洁中文回复与 Claude 暖纸视觉风格');

  const memDb = openMemoryDb(dir);
  try {
    const { synced } = memDb.syncFromStore(store);
    assert.equal(synced, 2);

    const hits = memDb.searchFactsFts('暖纸 风格');
    assert.ok(hits.length >= 1);
    assert.match(hits[0].entry, /Claude 暖纸/);

    memDb.recordFactHit(hits[0].id);
    const updated = memDb.getFact(hits[0].id);
    assert.equal(updated.hit_count, 1);
  } finally {
    memDb.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Hermes 4 模式 FTS5 会话检索：增量索引、谱系去重、cron 降权、scroll/read 截断与脱敏', () => {
  const dir = tmpDir();
  const sessRoot = path.join(dir, 'sessions', 'proj-a');
  fs.mkdirSync(path.join(sessRoot, 'sess-interactive'), { recursive: true });
  fs.mkdirSync(path.join(sessRoot, 'sess-cron'), { recursive: true });

  const longMsg = 'A'.repeat(2500) + ' sk-secret1234567890abcdef ';
  const interactiveLines = [
    JSON.stringify({ role: 'user', source: 'interactive', lineageRoot: 'lin-1', content: '我们讨论一下 DeepSeek Harness 插件架构优化', ts: 1000 }),
    JSON.stringify({ role: 'assistant', source: 'interactive', lineageRoot: 'lin-1', content: longMsg, ts: 2000 }),
    JSON.stringify({ role: 'user', source: 'interactive', lineageRoot: 'lin-1', content: '好的，接下来做 SQLite FTS5 索引', ts: 3000 }),
  ].join('\n');
  const cronLines = [
    JSON.stringify({ role: 'user', source: 'cron', lineageRoot: 'lin-cron', content: '定时任务：检查 DeepSeek Harness 插件架构优化 插件架构优化', ts: 4000 }),
  ].join('\n');

  fs.writeFileSync(path.join(sessRoot, 'sess-interactive', 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(interactiveLines)));
  fs.writeFileSync(path.join(sessRoot, 'sess-cron', 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(cronLines)));

  const memDb = openMemoryDb(dir);
  try {
    const first = syncSessionIndex(memDb, { sessionsDir: path.join(dir, 'sessions') });
    assert.equal(first.indexed, 2);
    const second = syncSessionIndex(memDb, { sessionsDir: path.join(dir, 'sessions') });
    assert.equal(second.indexed, 0);
    assert.equal(second.skipped, 2);

    // 1. DISCOVERY：交互会话应排在 cron 会话前面
    const disc = querySessionIndex(memDb, { query: '插件架构优化' });
    assert.equal(disc.mode, 'discover');
    assert.equal(disc.results.length, 2);
    assert.equal(disc.results[0].session_id, 'sess-interactive');

    // 2. SCROLL：围绕锚点消息上下滚动
    const scrolled = querySessionIndex(memDb, {
      sessionId: 'sess-interactive',
      aroundMessageId: disc.results[0].message_id,
      window: 2,
    });
    assert.equal(scrolled.mode, 'scroll');
    assert.equal(scrolled.messages.length, 3);

    // 3. READ：单条硬截断 2000 字符 + 脱敏
    const read = querySessionIndex(memDb, { sessionId: 'sess-interactive' });
    assert.equal(read.mode, 'read');
    assert.ok(read.messages[1].content.includes('[truncated'));
    assert.ok(!read.messages[1].content.includes('sk-secret1234567890abcdef'));

    // 4. BROWSE
    const browsed = querySessionIndex(memDb, {});
    assert.equal(browsed.mode, 'browse');
    assert.equal(browsed.results.length, 2);

    assert.equal(redactSensitiveText('token Bearer abcdef1234567890xyz'), 'token Bearer [REDACTED_TOKEN]');
  } finally {
    memDb.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('每轮 Auto-Prefetch + L1 自动抽取 + 向量 RRF 混合排序 + MemoryManager 生命周期', async () => {
  assert.equal(isTrivialPrompt('好的'), true);
  assert.equal(isTrivialPrompt('thanks!'), true);
  assert.equal(isTrivialPrompt('/help'), true);
  assert.equal(isTrivialPrompt('帮我检查 SQLite 索引'), false);

  const l1 = extractFactsL1('以后请一律使用 pnpm 安装依赖，千万不要使用 npm');
  assert.ok(l1.length >= 1);

  const dir = tmpDir();
  const store = new MemoryStore({ dir });
  const memDb = openMemoryDb(dir);

  // 构造确定性 3 维 mock embedder 测试 RRF 混合排序
  const fakeEmbedder = async (text) => {
    const s = String(text);
    return [s.includes('pnpm') || s.includes('包管理') ? 1 : 0, s.includes('星图') ? 1 : 0, 0.1];
  };
  const vectorStore = createVectorStore({ db: memDb, embedder: fakeEmbedder, model: 'mock-3d' });
  const prefetcher = createPrefetcher({ db: memDb, vectorStore });
  const extractor = createExtractor({ store, db: memDb, vectorStore });
  const manager = createMemoryManager({
    provider: new LocalSqliteProvider({ db: memDb, store, prefetcher, extractor, vectorStore }),
  });

  try {
    await manager.initialize();
    const syncRes = await manager.syncTurn({
      sessionId: 's1',
      userText: '以后请一律使用 pnpm 管理依赖',
    });
    assert.ok(syncRes.extracted >= 1);

    // 即使查询用不同词「包管理」，向量 RRF 仍能召回 pnpm 偏好
    const recall = await manager.prefetch('我平时偏好什么包管理工具？', { sessionId: 's1' });
    assert.ok(recall.count >= 1);
    assert.match(recall.text, /pnpm/);
    assert.equal(manager.getLastRecall().count, recall.count);

    // 压缩前强一致检查点
    const cp = await manager.onPreCompress({
      sessionId: 's1',
      turnCount: 12,
      messages: [{ role: 'user', content: '记住每次提交前必须跑完所有单元测试' }],
    });
    assert.ok(cp.checkpointId);
    assert.ok(cp.extracted >= 1);

    // 端到端：tool.js 4 模式 search_sessions + web.js state().engine / lastRecall
    const sessDir = path.join(dir, 'v4-sessions', 'ws1', 'sess-v4');
    fs.mkdirSync(sessDir, { recursive: true });
    const v4Lines = [
      JSON.stringify({ type: 'session', id: 'sess-v4', createdAt: 1700000000000 }),
      JSON.stringify({ type: 'user/message', time: 1700000001000, data: { source: { kind: 'user' }, content: '我们来验证 DSH v4 端到端会话检索' } }),
      JSON.stringify({ type: 'assistant/message', time: 1700000002000, data: { message: { content: '已收到，SQLite FTS5 已建立索引' } } }),
    ].join('\n');
    fs.writeFileSync(path.join(sessDir, 'session.v4.jsonl.zstd'), zlib.zstdCompressSync(Buffer.from(v4Lines)));

    const tool = toolDefinition({ store, memoryManager: manager, config: { sessionsDir: path.join(dir, 'v4-sessions') } });
    const disc = await tool.execute({ action: 'search_sessions', query: '端到端 会话检索' });
    assert.equal(disc.success, true);
    assert.equal(disc.mode, 'discover');
    assert.equal(disc.count, 1);

    const scrolled = await tool.execute({
      action: 'search_sessions',
      session_id: 'sess-v4',
      around_message_id: disc.matches[0].message_id,
      window: 2,
    });
    assert.equal(scrolled.mode, 'scroll');
    assert.equal(scrolled.messages.length, 2);

    const webApi = createWebApi({ store, memoryManager: manager });
    const st = webApi.state();
    assert.equal(st.engine.provider, 'local-sqlite');
    assert.ok(st.engine.facts >= 1);
    assert.equal(st.engine.sessions, 1);
    assert.equal(st.lastRecall.count, recall.count);
  } finally {
    await manager.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
