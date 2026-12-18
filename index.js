/**
 * dsh-memory-notes — Host 半边。
 *
 * 只做这几件事：
 *  1) 解析配置 / 默认目录，建一个分层 MemoryStore（memory/user/key/project/daily）；
 *  2) 注册 `memory` / `memory_review_status` 工具；
 *  3) 注册 `memory:snapshot` 运行时上下文（context，而不是 section）：每个 step
 *     现算，内容变化时宿主会在对话尾部追加一条新的 user-role 消息。
 *
 * 0.7.0 起不再冻结快照：本会话内写入下一轮即可见，同时保留 prompt 前缀缓存
 * （文本没变就不会 append）。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { MemoryStore } from './src/store.js';
import { createPendingStore } from './src/pending.js';
import { createCurator } from './src/curator.js';
import { createMetaStore } from './src/meta.js';
import { createSoulStore } from './src/soul.js';
import { createSkillCases } from './src/skill-cases.js';
import { createNudgeScheduler } from './src/nudge.js';
import { createReviewLog } from './src/review-log.js';
import { loadReviewState, reviewStatus } from './src/review-state.js';
import { reviewToolDefinition } from './src/review-tool.js';
import { createSkillLibrary } from './src/skills.js';
import { createSkillNudger } from './src/skill-nudge.js';
import { skillToolDefinition } from './src/skill-tool.js';
import { renderLiveSnapshot } from './src/snapshot.js';
import {
  count as countSuggestions,
  drop as dropSuggestion,
  enqueue as enqueueSuggestion,
  list as listSuggestions,
  take as takeSuggestion,
} from './src/suggestions.js';
import { toolDefinition } from './src/tool.js';
import { createHttpEmbedder } from './src/search.js';
import { createTracks, primeBranch } from './src/tracks.js';
import { registerWebPanel } from './src/web.js';
import { createWriteLog } from './src/write-log.js';
import { createTurnLedger } from './src/turn-ledger.js';
import { openMemoryDb } from './src/db.js';
import { createEngineConfigStore } from './src/engine-config.js';
import { createSettingsStore } from './src/settings.js';
import { createLocalHrrEmbedder, LOCAL_HRR_MODEL } from './src/local-embedder.js';
import { createVectorStore } from './src/vector-store.js';
import { createGraphRag } from './src/graph-rag.js';
import { createPrefetcher } from './src/prefetch.js';
import { createExtractor, stripInjectedBlocks } from './src/extractor.js';
import { createReflector } from './src/reflect.js';
import { createRuminator } from './src/ruminate.js';
import { createGatewayBridge } from './src/gateway/bridge.js';
import { gatewayToolDefinition } from './src/gateway/tool.js';
import { createHeartbeatEngine } from './src/heartbeat/wake.js';
import { heartbeatToolDefinition } from './src/heartbeat/tool.js';
import { createScheduleManager } from './src/schedules.js';
import { scheduleToolDefinition } from './src/schedule-tool.js';
import { registerTopbarRestart } from './src/restart/index.js';
import { LocalSqliteProvider, createMemoryManager } from './src/provider.js';

export const name = 'memory-notes';
export const inject = ['tools', 'systemPrompt'];
// llm 不进 inject：cordis 没有 optional 声明，写进去会变成硬依赖。
// 用 ctx.get('llm') 读（ReflectService.get 明确「without the inject requirement」），
// 拿不到就只是回测不可用，插件其余部分照跑。

/** 本机桌面端会设置 DSH_PROFILE_DIR（如 …/profiles/desktop）；只设 DSH_PROFILE 时按约定推导。 */
function resolveProfileDir() {
  if (process.env.DSH_PROFILE_DIR) return path.join(process.env.DSH_PROFILE_DIR, 'memories');
  if (process.env.DSH_PROFILE) {
    const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
    return path.join(home, 'profiles', process.env.DSH_PROFILE, 'memories');
  }
  return undefined;
}

/** 记忆目录解析顺序：显式 dir → profile → DSH_MEMORY_DIR → DSH_HOME/memories → ~/.dsh/memories。 */
function resolveDir(config) {
  if (typeof config.dir === 'string' && config.dir) return { dir: config.dir, profileScoped: false };
  if (config.profileScoped !== false) {
    const profileDir = resolveProfileDir();
    if (profileDir) return { dir: profileDir, profileScoped: true };
  }
  if (process.env.DSH_MEMORY_DIR) return { dir: process.env.DSH_MEMORY_DIR, profileScoped: false };
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  return { dir: path.join(home, 'memories'), profileScoped: false };
}

/**
 * workspace cwd：显式 config.cwd 优先；否则问宿主 workspace 服务；最后退到 process.cwd()。
 * 显式传 null 表示「没有 cwd」，项目轨会落到 projects/global。
 */
function resolveCwd(config, ctx) {
  if (Object.prototype.hasOwnProperty.call(config, 'cwd')) {
    return typeof config.cwd === 'string' && config.cwd ? config.cwd : undefined;
  }
  try {
    const service = typeof ctx?.get === 'function' ? ctx.get('workspace') : ctx?.workspace;
    const cwd = service?.cwd ?? ctx?.cwd;
    if (typeof cwd === 'string' && cwd) return cwd;
  } catch {
    /* 宿主没有 workspace 服务 */
  }
  return process.cwd();
}

/**
 * 一次性迁移：profile 记忆目录还是空的时候，把旧的全局 DSH_HOME/memories 里的
 * MEMORY.md / USER.md 复制过来（不删源）。只在 profile 解析路径上执行，显式
 * config.dir 的调用方（含测试）完全不碰真实 home。
 */
function migrateLegacyMemories(targetDir) {
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
  const sourceDir = path.join(home, 'memories');
  if (path.resolve(sourceDir) === path.resolve(targetDir)) return;
  const files = ['MEMORY.md', 'USER.md'];
  if (files.some((file) => fs.existsSync(path.join(targetDir, file)))) return;
  const existing = files.filter((file) => fs.existsSync(path.join(sourceDir, file)));
  if (existing.length === 0) return;
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    for (const file of existing) fs.copyFileSync(path.join(sourceDir, file), path.join(targetDir, file));
    console.warn(`[memory-notes] migrated memories from ${sourceDir} to ${targetDir}`);
  } catch (error) {
    console.warn(`[memory-notes] memory migration failed: ${error?.message ?? error}`);
  }
}

/** 技能库位置：默认写用户级 ~/.agents/skills（DSH 自带的 skills 提供方会读到这里）。 */
function resolveSkillsDir(config) {
  if (typeof config.skillsDir === 'string' && config.skillsDir) return config.skillsDir;
  if (process.env.DSH_SKILLS_DIR) return process.env.DSH_SKILLS_DIR;
  return path.join(os.homedir(), '.agents', 'skills');
}

export function apply(ctx, config = {}) {
  const resolved = resolveDir(config);
  if (resolved.profileScoped) migrateLegacyMemories(resolved.dir);

  const cwd = resolveCwd(config, ctx);
  let liveStore = null;
  let liveToolConfig = null;
  let liveSoul = null;
  let liveLibrary = null;
  let liveCurator = null;
  let liveSkillNudger = null;
  const settingsStore = createSettingsStore(
    resolved.dir,
    {
      memoryCharLimit: config.memoryCharLimit ?? 2200,
      userCharLimit: config.userCharLimit ?? 1375,
      keyCharLimit: config.keyCharLimit ?? 4000,
      entryCharLimit: config.entryCharLimit ?? 300,
      budgetGatePercent: config.budgetGatePercent ?? 85,
      injectBudgetChars: config.injectBudgetChars ?? 9000,
      keyInjectCharLimit: config.keyInjectCharLimit ?? 2200,
      soulCharLimit: config.soulCharLimit ?? 3000,
      approvalMode: config.approvalMode ?? 'ask',
      autoPrefetch: config.autoPrefetch !== false,
      autoExtract: config.autoExtract !== false,
      prefetchMaxFacts: config.prefetchMaxFacts ?? 5,
      prefetchMaxSessions: config.prefetchMaxSessions ?? 2,
      prefetchMaxChars: config.prefetchMaxChars ?? 1200,
      sessionIndexMaxFiles: config.sessionIndexMaxFiles ?? 500,
      decayHalfLifeDays: config.searchDecayHalfLifeDays ?? 30,
      skillsEnabled: config.skillsEnabled !== false,
      strictReadBeforeWrite: config.strictReadBeforeWrite !== false,
      skillNudgeEnabled: config.skillNudgeEnabled !== false,
      skillNudgeMinTools: config.skillNudgeMinTools ?? 6,
      skillNudgeCooldownTurns: config.skillNudgeCooldownTurns ?? 8,
      skillNudgeErrorRecovery: config.skillNudgeErrorRecovery !== false,
      curatorEnabled: config.curatorEnabled !== false,
      curatorPaused: config.curatorPaused === true,
      curatorIntervalHours: config.curatorIntervalHours ?? 168,
      curatorStaleAfterDays: config.curatorStaleAfterDays ?? 14,
      curatorArchiveAfterDays: config.curatorArchiveAfterDays ?? 30,
      ruminateEnabled: config.ruminateEnabled !== false,
      ruminateIntervalHours: config.ruminateIntervalHours ?? 24,
      expiredPolicy: config.expiredPolicy ?? 'auto-archive',
      autoEvictOnLimit: config.autoEvictOnLimit !== false,
      ruminateAutoReflect: config.ruminateAutoReflect !== false,
      soulEnabled: config.soulEnabled !== false,
      soulSkipSubagent: config.soulSkipSubagent !== false,
    },
    {
      onChange: (next) => {
        if (liveStore) {
          if (liveStore.limits) {
            liveStore.limits.memory = next.memoryCharLimit;
            liveStore.limits.user = next.userCharLimit;
            liveStore.limits.key = next.keyCharLimit;
          }
          liveStore.entryCharLimit = next.entryCharLimit;
          liveStore.budgetGatePercent = next.budgetGatePercent;
          liveStore.autoEvictOnLimit = next.autoEvictOnLimit !== false;
        }
        if (liveToolConfig) {
          liveToolConfig.approvalMode = next.approvalMode;
          liveToolConfig.searchDecayHalfLifeDays = next.decayHalfLifeDays;
        }
        // 0.26.0：SOUL 注入上限热生效。
        if (liveSoul && typeof liveSoul.setCharLimit === 'function') {
          liveSoul.setCharLimit(next.soulCharLimit);
        }
        // 0.27.0：技能库、巡检器与自主沉淀提醒热生效。
        if (liveLibrary && typeof liveLibrary.setStrictReadBeforeWrite === 'function') {
          liveLibrary.setStrictReadBeforeWrite(next.strictReadBeforeWrite !== false);
        }
        if (liveCurator && typeof liveCurator.updateConfig === 'function') {
          liveCurator.updateConfig({
            paused: next.skillsEnabled === false || next.curatorPaused === true || next.curatorEnabled === false,
            intervalHours: next.curatorIntervalHours,
            staleAfterDays: next.curatorStaleAfterDays,
            archiveAfterDays: next.curatorArchiveAfterDays,
          });
        }
        if (liveSkillNudger && typeof liveSkillNudger.updateConfig === 'function') {
          liveSkillNudger.updateConfig({
            enabled: next.skillsEnabled !== false && next.skillNudgeEnabled !== false,
            minTools: next.skillNudgeMinTools,
            cooldownTurns: next.skillNudgeCooldownTurns,
            errorRecovery: next.skillNudgeErrorRecovery !== false,
          });
        }
      },
    },
  );
  const eff = settingsStore.get();
  const tracks = createTracks({
    dir: resolved.dir,
    cwd,
    layered: config.layeredTargets !== false,
    limits: {
      memoryCharLimit: eff.memoryCharLimit,
      userCharLimit: eff.userCharLimit,
      keyCharLimit: eff.keyCharLimit,
      projectLogCharLimit: config.projectLogCharLimit ?? 8000,
      dailyLogCharLimit: config.dailyLogCharLimit ?? 6000,
    },
  });

  const writeLog = createWriteLog(resolved.dir);
  const reviewLog = createReviewLog(resolved.dir);
  const meta = createMetaStore(resolved.dir);
  const soul = createSoulStore(resolved.dir, { charLimit: eff.soulCharLimit });
  liveSoul = soul;
  // 0.26.0 A1：回合记忆账本（纯内存，供聊天区回合记忆栏；不落盘、不进注入）
  const turnLedger = createTurnLedger();
  if (typeof ctx.on === 'function') {
    ctx.effect(() => ctx.on('session/event', (session, event) => turnLedger.observe(session, event), { global: true }));
  }
  let memDb = null;
  if (config.sqliteEnabled !== false) {
    try {
      memDb = openMemoryDb(resolved.dir);
    } catch (err) {
      console.warn(`[memory-notes] sqlite init failed, degrading gracefully: ${err?.message ?? err}`);
    }
  }
  let vectorStore = null;
  let scheduler;
  let ruminator = null;
  const workspaceKey = cwd ? path.resolve(cwd) : '';
  const store = new MemoryStore({
    dir: resolved.dir,
    ...tracks.limits,
    files: tracks.files,
    targets: tracks.targets,
    threatScan: config.threatScan !== false,
    entryCharLimit: eff.entryCharLimit,
    logEntryCharLimit: config.logEntryCharLimit ?? 650,
    addSimilarityLimit: config.addSimilarityLimit ?? 0.75,
    budgetGatePercent: eff.budgetGatePercent,
    autoEvictOnLimit: eff.autoEvictOnLimit !== false,
    meta,
    cwd,
    docDedupMode: config.docDedupMode ?? 'warn',
    onWrite: (record) => {
      writeLog.append(record);
      try {
        if (record?.action === 'add' && record.after) {
          const m = meta.recordAdd(record.target, record.after, { source: record.source });
          if (memDb) {
            const fid = memDb.upsertFact({
              track: record.target,
              content: record.after,
              source: record.source || 'user',
              ttl_kind: m?.ttl_kind,
              valid_to: m?.valid_to,
              workspace: record.target === 'key' || record.target === 'project' ? workspaceKey : '',
            });
            if (fid && vectorStore) void vectorStore.indexFact(fid, record.after).catch(() => undefined);
          }
        } else if ((record?.action === 'patch' || record?.action === 'replace') && record.before && record.after) {
          const m = meta.recordPatch(record.target, record.before, record.after, { source: record.source });
          if (memDb) {
            memDb.removeFact(record.target, record.before);
            const fid = memDb.upsertFact({
              track: record.target,
              content: record.after,
              source: record.source || 'user',
              ttl_kind: m?.ttl_kind,
              valid_to: m?.valid_to,
              workspace: record.target === 'key' || record.target === 'project' ? workspaceKey : '',
            });
            if (fid && vectorStore) void vectorStore.indexFact(fid, record.after).catch(() => undefined);
          }
        } else if (record?.action === 'remove' && record.before) {
          meta.recordRemove(record.target, record.before);
          if (memDb) memDb.removeFact(record.target, record.before);
        }
        ruminator?.touchActivity?.();
      } catch {
        /* 旁路元数据/SQLite 写失败不阻塞主流程 */
      }
      scheduler?.clearFlush?.();
    },
  });
  liveStore = store;
  if (cwd) void primeBranch(cwd).catch(() => undefined);

  const pendingDir = config.pendingDir ?? path.join(store.dir, 'pending');
  // tool 与面板共用同一个待确认队列：面板里看到的就是工具列表里的那批记录。
  const pending = createPendingStore(pendingDir);

  // 回顾建议队列：memory 工具的 action:'suggest' 与面板的「采纳/丢弃」共用。
  const suggestions = {
    enqueue: (record) => enqueueSuggestion(store.dir, record),
    list: () => listSuggestions(store.dir),
    take: (id) => takeSuggestion(store.dir, id),
    drop: (id) => dropSuggestion(store.dir, id),
    count: () => countSuggestions(store.dir),
  };

  const reviewInterval = Math.max(1, Number(config.reviewInterval ?? config.nudgeInterval ?? 10) || 10);
  const reviewMode = config.reviewMode === 'auto' ? 'auto' : 'suggest';

  // 0.7.0：review 不再起 fork；调度器只记回合数、到点捕获 before 快照、等 complete；
  // 0.19.0：新增 Pre-Compaction Memory Flush 监听（压缩事件 / 上下文高水位）。
  if (config.reviewEnabled !== false) {
    scheduler = createNudgeScheduler({
      ctx,
      store,
      config: {
        dir: store.dir,
        nudgeInterval: reviewInterval,
        reviewInterval,
        reviewMode,
        noticeMode: config.noticeMode ?? 'on',
        preCompactionFlush: config.preCompactionFlush !== false,
        flushContextRatio: config.flushContextRatio,
        prompt: config.reviewPrompt,
        reviewLog,
      },
    });
    if (typeof ctx.effect === 'function') ctx.effect(() => () => scheduler.dispose());
  }

  const engineConfig = createEngineConfigStore(resolved.dir, {
    ...(config.embeddingEndpoint ? { embedMode: 'http', embeddingEndpoint: config.embeddingEndpoint } : {}),
    ...(config.embeddingModel ? { embeddingModel: config.embeddingModel } : {}),
    ...(config.embeddingApiKey ? { embeddingApiKey: config.embeddingApiKey } : {}),
    ...(config.auxEndpoint ? { auxEndpoint: config.auxEndpoint } : {}),
    ...(config.auxModel ? { auxModel: config.auxModel } : {}),
    ...(config.auxApiKey ? { auxApiKey: config.auxApiKey } : {}),
  });

  const localHrrEmbedder = createLocalHrrEmbedder();
  const resolveEmbedder = () => {
    if (typeof config.embedder === 'function') return { fn: config.embedder, model: config.embeddingModel || 'custom' };
    const cfg = engineConfig.getRaw();
    if (cfg.embedMode === 'http' && cfg.embeddingEndpoint) {
      return {
        fn: createHttpEmbedder({
          endpoint: cfg.embeddingEndpoint,
          apiKey: cfg.embeddingApiKey,
          model: cfg.embeddingModel,
        }),
        model: cfg.embeddingModel || 'http-embed',
      };
    }
    return { fn: localHrrEmbedder, model: LOCAL_HRR_MODEL };
  };
  const resolvedEmb = resolveEmbedder();
  const embedder = resolvedEmb.fn;

  const graphRag = memDb ? createGraphRag({ db: memDb }) : null;
  if (memDb) {
    vectorStore = createVectorStore({
      db: memDb,
      embedder: (text) => resolveEmbedder().fn(text),
      model: () => resolveEmbedder().model,
    });
  }
  const prefetcher = memDb
    ? createPrefetcher({
        db: memDb,
        vectorStore,
        graphRag,
        workspace: workspaceKey,
        maxChars: config.prefetchMaxChars ?? 1200,
        maxFacts: config.prefetchMaxFacts ?? 5,
        maxSessions: config.prefetchMaxSessions ?? 2,
      })
    : null;
  const extractor = createExtractor({
    store,
    db: memDb,
    vectorStore,
    graphRag,
    engineConfig,
  });
  const reflector = createReflector({
    db: memDb,
    engineConfig,
    suggestions,
    store,
    settingsStore,
  });
  ruminator = createRuminator({
    store,
    meta,
    db: memDb,
    pending,
    reflector,
    settingsStore,
    soul,
    stateDir: store.dir,
  });
  if (config.ruminateTimer !== false) {
    ruminator.startTimer();
    if (typeof ctx.effect === 'function') ctx.effect(() => () => ruminator.stopTimer());
  }

  let heartbeat = null;
  const gateway = createGatewayBridge({
    ctx,
    stateDir: store.dir,
    cwd,
    store,
    meta,
    db: memDb,
    ruminator,
    onUserMessage: () => {
      heartbeat?.onUserMessage?.({ source: 'gateway', role: 'user' });
    },
  });
  gateway.startIfEnabled();
  if (typeof ctx.effect === 'function') ctx.effect(() => () => void gateway.dispose().catch(() => undefined));

  // 0.25.0：迁移自 hermes-heartbeat 的零依赖心跳引擎（原生兼容 heart/ 目录契约）
  const legacyHeartDir = path.join(process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh'), 'memories', 'heart');
  const resolvedHeartDir =
    resolved.profileScoped &&
    !fs.existsSync(path.join(store.dir, 'heart')) &&
    fs.existsSync(legacyHeartDir)
      ? legacyHeartDir
      : path.join(store.dir, 'heart');

  async function injectHeartbeatToSession({ sessionKey, prompt, requestId }) {
    try {
      const agents = typeof ctx?.get === 'function' ? ctx.get('agents') : ctx?.agents;
      if (!agents) return { accepted: false, reason: 'agents_unavailable' };
      let agent = typeof agents.get === 'function' ? agents.get(sessionKey) : null;
      if (!agent && typeof agents.resume === 'function') {
        try {
          const resumed = await agents.resume({ resumeSessionId: sessionKey });
          agent = resumed?.agent || null;
        } catch {
          agent = null;
        }
      }
      if (!agent) return { accepted: false, reason: 'session_unavailable' };
      if (typeof agent.followup === 'function') {
        await agent.followup({
          id: requestId,
          role: 'user',
          content: [{ type: 'text', text: prompt }],
          source: 'heartbeat',
        });
        return { accepted: true, deliveryStatus: 'pending' };
      }
      if (typeof agent.prompt === 'function') {
        await agent.prompt(prompt);
        return { accepted: true, deliveryStatus: 'pending' };
      }
      return { accepted: false, reason: 'agent_no_followup' };
    } catch {
      return { accepted: false, reason: 'inject_exception' };
    }
  }

  heartbeat = createHeartbeatEngine({
    dir: store.dir,
    heartDir: resolvedHeartDir,
    inject: injectHeartbeatToSession,
  });
  if (config.heartbeatTimer !== false) {
    heartbeat.start();
    if (typeof ctx.effect === 'function') ctx.effect(() => () => heartbeat.stop());
  }

  // 0.28.0 / 0.29.0：零模型定时脚本调度器（支持 daily/weekly/interval/once、互斥排队、手动停止、零模型微信通知）
  const schedules = createScheduleManager({
    dir: store.dir,
    onRunFinished: async ({ platform, text, run }) => {
      if (!gateway || typeof gateway.sendProactive !== 'function') {
        return { ok: false, error: 'gateway unavailable' };
      }
      const urgent = run?.status === 'failed' || run?.status === 'timeout';
      return gateway.sendProactive({
        text,
        platform: platform || 'weixin',
        urgent,
      });
    },
  });
  if (config.schedulesTimer !== false) {
    schedules.start();
  }
  if (typeof ctx.effect === 'function') ctx.effect(() => () => schedules.dispose());

  // 监听 DSH 会话中的真人消息，自动解除 waiting_reply 锁（排除 heartbeat/system/bot/internal）
  if (typeof ctx.on === 'function') {
    ctx.effect(() =>
      ctx.on('session/event', (_session, event) => {
        if (event?.type !== 'user/message') return;
        const d = event?.data || {};
        heartbeat?.onUserMessage?.({
          role: d.role || 'user',
          source: d.source || '',
          isBot: Boolean(d.isBot || d.bot),
          isSelf: Boolean(d.isSelf || d.self),
          isInternal: Boolean(d.isInternal || d.internal),
        });
      }, { global: true }),
    );
  }
  const memoryManager = createMemoryManager({
    provider: new LocalSqliteProvider({
      db: memDb,
      store,
      meta,
      prefetcher,
      extractor,
      vectorStore,
      graphRag,
      reflector,
      engineConfig,
      sessionsDir: config.sessionsDir,
      sessionIndexMaxFiles: eff.sessionIndexMaxFiles,
    }),
  });
  void memoryManager.initialize().catch(() => undefined);
  if (typeof ctx.effect === 'function') ctx.effect(() => () => void memoryManager.shutdown().catch(() => undefined));

  const toolDeps = {
    store,
    limits: store.limits,
    // 后台 review 的破坏性写入落在这里，等主会话确认
    pendingDir,
    pending,
    suggestions,
    meta,
    db: memDb,
    graphRag,
    memoryManager,
    config: {
      approvalMode: eff.approvalMode,
      searchEnabled: config.searchEnabled !== false,
      searchHistoryDays: config.searchHistoryDays,
      searchDecayHalfLifeDays: eff.decayHalfLifeDays,
      sessionsDir: config.sessionsDir,
      embedder,
    },
  };
  // 宿主服务一律懒取：apply 时 approval / agents 可能还没注册。
  if (typeof ctx.get === 'function') {
    toolDeps.approval = () => {
      try {
        return ctx.get('approval');
      } catch {
        return undefined;
      }
    };
    toolDeps.getAgent = (id) => {
      try {
        return ctx.get('agents')?.get?.(id);
      } catch {
        return undefined;
      }
    };
  }
  liveToolConfig = toolDeps.config;
  ctx.tools.register(toolDefinition(toolDeps));

  if (scheduler) {
    ctx.tools.register(
      reviewToolDefinition({
        dir: store.dir,
        interval: reviewInterval,
        mode: reviewMode,
        suggestions,
        scheduler,
      }),
    );
  }

  // Phase 3：技能写入（自我进化的「写」半边；读的技能索引仍由 DSH 自带 skills 提供方负责）。
  // 提前创建以便左侧栏「记忆」面板的「技能」视图复用同一份 SkillLibrary 实例。
  let library;
  let skillCases;
  if (config.skillsEnabled !== false) {
    const skillsDir = resolveSkillsDir(config);
    library = createSkillLibrary({
      dir: skillsDir,
      usageFile: path.join(store.dir, 'skill-usage.json'),
      ledgerFile: path.join(store.dir, 'skill-ledger.jsonl'),
      strictReadBeforeWrite: eff.strictReadBeforeWrite !== false,
    });
    liveLibrary = library;
    // B1：用例集随技能目录走（skills/<name>/cases.jsonl）。
    skillCases = createSkillCases({ root: skillsDir });
  }

  // Phase 4：curator —— 每轮问一次「到点了吗」，到点才整理（14 天 stale / 30 天归档，
  // 只归档不删，pinned 免疫，动手前留快照）。触发条件写在 src/curator.js 里。
  const curator =
    library
      ? createCurator({
          library,
          stateDir: store.dir,
          ctx,
          store,
          reviewLog,
          meta,
          pending,
          reflector,
          config: {
            intervalHours: eff.curatorIntervalHours ?? 168,
            staleAfterDays: eff.curatorStaleAfterDays ?? 14,
            archiveAfterDays: eff.curatorArchiveAfterDays ?? 30,
            memoryArchiveAfterDays: config.memoryArchiveAfterDays ?? 60,
            keepSnapshots: config.curatorKeepSnapshots ?? 5,
            paused: eff.skillsEnabled === false || eff.curatorPaused === true || eff.curatorEnabled === false,
            consolidate: config.curatorConsolidate ?? 'off',
          },
        })
      : undefined;
  liveCurator = curator;

  // 左侧栏「记忆」面板的宿主半边（可选服务 webServer，CLI 宿主没有就自动跳过）。
  if (config.webPanelEnabled !== false) {
    registerWebPanel(ctx, {
      store,
      pending,
      reviewLog,
      writeLog,
      suggestions,
      meta,
      soul,
      memoryManager,
      library,
      skillCases,
      curator,
      settings: settingsStore,
      ruminator,
      gateway,
      heartbeat,
      turnLedger,
      schedules,
      review: () => {
        if (!scheduler) return { due: false, turns_since: 0, interval: reviewInterval, mode: 'off' };
        const status = reviewStatus(loadReviewState(store.dir), reviewInterval);
        return { due: status.due, turns_since: status.turns_since, interval: status.interval, mode: reviewMode };
      },
    });
  }

  // 0.26.0：内置顶栏重启助手（合并优化自 dsh-topbar-restart，零路由冲突）
  if (config.topbarRestartEnabled !== false) {
    registerTopbarRestart(ctx);
  }

  if (library) ctx.tools.register(skillToolDefinition({ library, curator, enabled: () => settingsStore.get().skillsEnabled !== false }));
  if (heartbeat) ctx.tools.register(heartbeatToolDefinition({ heartbeat }));
  if (gateway) ctx.tools.register(gatewayToolDefinition({ gateway }));
  if (schedules) ctx.tools.register(scheduleToolDefinition({ schedules, approval: toolDeps.approval ?? (() => undefined), getAgent: toolDeps.getAgent }));

  if (curator && typeof ctx.on === 'function') {
    ctx.effect(() => {
      const scheduled = new Set();
      const unsubscribe = ctx.on('session/event', (session, event) => {
        if (event?.type !== 'turn/end') return;
        const job = setImmediate(() => {
          scheduled.delete(job);
          try {
            curator.maybeRun({ session });
          } catch {
            /* 整理失败不该影响对话 */
          }
        });
        scheduled.add(job);
      }, { global: true });
      return () => {
        for (const job of scheduled) clearImmediate(job);
        scheduled.clear();
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    });
  }

  const skillsHint =
    config.skillsEnabled === false
      ? ''
      : 'To keep a reusable procedure, write a skill with the skill_manage tool (create / patch).';

  function reviewView() {
    if (!scheduler) return undefined;
    const status = reviewStatus(loadReviewState(store.dir), reviewInterval);
    return { due: status.due, turns_since: status.turns_since, interval: status.interval };
  }

  // 0.20.0：收集当前会话触及的文件相对路径（用于 KEY.md 的 [path:...] 条件注入）。
  const activePathSet = new Set();
  if (typeof ctx.on === 'function') {
    ctx.effect(() =>
      ctx.on('session/event', (_session, event) => {
        if (event?.type !== 'tool/call') return;
        const args = event?.data?.args ?? event?.data?.input;
        if (!args || typeof args !== 'object') return;
        const raw = args.path ?? args.file_path ?? args.Path ?? args.TargetFile ?? args.filePath;
        if (typeof raw !== 'string' || !raw.trim()) return;
        const rel = cwd && path.isAbsolute(raw) ? path.relative(cwd, raw) : raw;
        if (!rel || rel.startsWith('..')) return;
        activePathSet.add(rel.replace(/\\/g, '/'));
        if (activePathSet.size > 50) {
          const oldest = activePathSet.values().next().value;
          if (oldest) activePathSet.delete(oldest);
        }
      }, { global: true }),
    );
  }

  /** 每次 step 现算；任何异常都退化成空串，绝不让宿主步骤失败。 */
  function renderLive() {
    try {
      if (cwd) void primeBranch(cwd).catch(() => undefined);
      const activePaths = activePathSet.size ? [...activePathSet].sort() : undefined;
      const live = settingsStore?.get?.() ?? {};
      return renderLiveSnapshot({
        store,
        layout: tracks,
        activePaths,
        review: reviewView(),
        reviewMode,
        skillsHint: live.skillsEnabled === false ? '' : skillsHint,
        flushDue: Boolean(scheduler?.isFlushDue?.()),
        injectBudget: live.injectBudgetChars,
        keyInjectCap: live.keyInjectCharLimit,
      });
    } catch (error) {
      console.warn(`[memory-notes] live snapshot failed: ${error?.message ?? error}`);
      return '';
    }
  }

  const snapshotContext = {
    name: 'memory:snapshot',
    order: config.snapshotOrder ?? 9000,
    text: () => renderLive(),
  };
  // context 是 user-role 尾部消息，只在文本变化时追加；section 会改整个系统提示词。
  if (typeof ctx.systemPrompt.context === 'function') ctx.systemPrompt.context(snapshotContext);
  else ctx.systemPrompt.section(snapshotContext);

  // 0.27.0：技能自主沉淀提醒（独立于 memory:snapshot，按 session 隔离，绝不污染 9000 字前缀缓存）。
  if (library) {
    const skillNudger = createSkillNudger({
      ctx,
      enabled: eff.skillsEnabled !== false && eff.skillNudgeEnabled !== false,
      minTools: eff.skillNudgeMinTools,
      cooldownTurns: eff.skillNudgeCooldownTurns,
      errorRecovery: eff.skillNudgeErrorRecovery !== false,
    });
    liveSkillNudger = skillNudger;
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => () => skillNudger.dispose());
    }
    const skillNudgeContext = {
      name: 'memory:skill-nudge',
      order: config.skillNudgeOrder ?? 9150,
      text: (session) => {
        try {
          if (!shouldInjectFor(session, { kind: 'skill-nudge', settings: settingsStore.get(), config })) return '';
          return skillNudger.renderContext(session, { reviewDue: Boolean(reviewView()?.due) });
        } catch {
          return '';
        }
      },
    };
    if (typeof ctx.systemPrompt.context === 'function') ctx.systemPrompt.context(skillNudgeContext);
    else ctx.systemPrompt.section(skillNudgeContext);
  }

  // 0.22.0：SOUL.md 人格灵魂注入（order 100 置顶；与 memory:recall 共用统一门禁，未启用/子代理直接返回空串）。
  if (config.soulEnabled !== false) {
    const soulSection = {
      name: 'memory:soul',
      order: config.soulOrder ?? 100,
      text: (session) => {
        try {
          if (!shouldInjectFor(session, { kind: 'soul', settings: settingsStore.get(), config })) return '';
          return soul.renderPrompt();
        } catch {
          return '';
        }
      },
    };
    if (typeof ctx.systemPrompt.section === 'function') ctx.systemPrompt.section(soulSection);
    else if (typeof ctx.systemPrompt.context === 'function') ctx.systemPrompt.context(soulSection);
  }

  // 0.23.0 Hermes 对齐：三路 RRF 自动 Prefetch + L1/L2 事实抽取 + 两阶段准强一致压缩检查点（72% 水位提前落盘 + compact 差量补漏 + 压缩后首轮恢复锚点）。
  if (config.autoPrefetch !== false && typeof ctx.on === 'function') {
    const sessionHistory = new Map(); // sid -> [{ role, content }]
    const sessionLastCpIdx = new Map(); // sid -> number
    const proactiveRatio = Number(config.proactiveCheckpointRatio ?? 0.72);

    const extractEventText = (event) => {
      const fromBlocks = (val) => {
        if (typeof val === 'string') return val;
        if (!Array.isArray(val)) return '';
        return val
          .map((b) => (typeof b === 'string' ? b : typeof b?.text === 'string' ? b.text : ''))
          .filter(Boolean)
          .join('\n');
      };
      const candidates = [
        event?.data?.text,
        event?.data?.content,
        event?.data?.message?.content,
        event?.data?.message?.text,
        event?.data?.parts,
        event?.message?.content,
        event?.content,
      ];
      for (const c of candidates) {
        const s = fromBlocks(c).trim();
        if (s) return s;
      }
      return '';
    };

    ctx.effect(() =>
      ctx.on('session/event', (session, event) => {
        const sid = String(session?.id || session?.sessionId || 'default');
        const type = event?.type || '';
        const buf = sessionHistory.get(sid) || [];
        if (!sessionHistory.has(sid)) sessionHistory.set(sid, buf);

        if (type === 'turn/start' || type === 'user/message') {
          const d = event?.data || {};
          if (d.isInternal || d.internal || d.source === 'heartbeat' || d.source === 'system') return;
          const text = stripInjectedBlocks(extractEventText(event));
          if (text) {
            const prev = buf[buf.length - 1];
            if (!prev || prev.role !== 'user' || prev.content !== text) {
              buf.push({ role: 'user', content: text });
              if (buf.length > 24) {
                buf.shift();
                const prevIdx = sessionLastCpIdx.get(sid) || 0;
                if (prevIdx > 0) sessionLastCpIdx.set(sid, prevIdx - 1);
              }
            }
            if (shouldInjectFor(session, { kind: 'recall', settings: settingsStore.get(), config })) {
              void memoryManager.prefetch(text, { sessionId: sid }).catch(() => undefined);
            }
          }
        } else if (type === 'assistant/message') {
          const text = extractEventText(event);
          if (text) {
            buf.push({ role: 'assistant', content: text });
            if (buf.length > 24) buf.shift();
          }
        } else if (type === 'turn/end') {
          const lastUser = [...buf].reverse().find((m) => m.role === 'user')?.content || '';
          const endText = extractEventText(event);
          if (endText) {
            buf.push({ role: 'assistant', content: endText });
            if (buf.length > 24) buf.shift();
          }
          const assistantText = endText || [...buf].reverse().find((m) => m.role === 'assistant')?.content || '';
          if (config.autoExtract !== false && lastUser) {
            setImmediate(() => {
              void memoryManager.syncTurn({ sessionId: sid, userText: lastUser, assistantText }).catch(() => undefined);
            });
          }
          // 阶段一（72% 上下文水位提前静默落盘，不依赖模型自觉）
          const inputTokens = Number(event?.data?.usage?.inputTokens ?? event?.data?.inputTokens ?? 0);
          const ctxWindow = Number(event?.data?.contextWindow ?? event?.data?.maxTokens ?? 0);
          if (inputTokens > 0 && ctxWindow > 0 && inputTokens / ctxWindow >= proactiveRatio) {
            const lastIdx = sessionLastCpIdx.get(sid) || 0;
            const delta = buf.slice(lastIdx);
            if (delta.length > 0) {
              sessionLastCpIdx.set(sid, buf.length);
              setImmediate(() => {
                void memoryManager.onPreCompress({ sessionId: sid, messages: delta, turnCount: buf.length }).catch(() => undefined);
              });
            }
          }
        } else if (type === 'compact' || type === 'context/compact' || type === 'compaction/start') {
          // 阶段二（压缩事件二次差量补漏 + 写入压缩后首轮恢复锚点）
          const lastIdx = sessionLastCpIdx.get(sid) || 0;
          const delta = Array.isArray(event?.data?.messages) ? event.data.messages : buf.slice(lastIdx);
          sessionLastCpIdx.set(sid, buf.length);
          void memoryManager.onPreCompress({ sessionId: sid, messages: delta, turnCount: buf.length }).catch(() => undefined);
        }
      }, { global: true }),
    );

    const recallContext = {
      name: 'memory:recall',
      order: config.recallOrder ?? 9100,
      text: (session) => {
        try {
          if (!shouldInjectFor(session, { kind: 'recall', settings: settingsStore.get(), config })) return '';
          return memoryManager.getLastRecall().text || '';
        } catch {
          return '';
        }
      },
    };
    if (typeof ctx.systemPrompt.context === 'function') ctx.systemPrompt.context(recallContext);
  }
}

/**
 * 统一系统提示词注入门禁：memory:soul 与 memory:recall 共用同一套开关与子代理过滤规则。
 */
export function shouldInjectFor(session, { kind = 'soul', settings = {}, config = {} } = {}) {
  if (kind === 'soul') {
    if (config.soulEnabled === false || settings.soulEnabled === false) return false;
  } else if (kind === 'recall') {
    if (config.autoPrefetch === false || settings.autoPrefetch === false) return false;
  } else if (kind === 'skill-nudge') {
    if (config.skillsEnabled === false || settings.skillsEnabled === false) return false;
    if ((settings.skillNudgeEnabled ?? config.skillNudgeEnabled) === false) return false;
  }
  const skipSub = settings.soulSkipSubagent !== false && config.soulSkipSubagent !== false;
  if (skipSub && session && typeof session === 'object') {
    if (
      session.isSubagent === true ||
      Boolean(session.parentSessionId) ||
      Boolean(session.parentId) ||
      session.role === 'subagent'
    ) {
      return false;
    }
  }
  return true;
}
