/**
 * src/settings.js — 热生效设置存储（`<memoryDir>/settings.json`）。
 *
 * 合并优先级：settings.json（面板热改） > cordis.patch.yml（config） > 默认值。
 * 每次 save 后立即通过 onChange 回调刷新运行中的 MemoryStore / Prefetcher / Curator / SOUL 闸门，
 * 无需重启宿主或手动编辑 cordis.patch.yml。
 */
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_SETTINGS = {
  // 1. 记忆配额与写入门控（0.26.0：存储额度对齐 Hermes；key 因分支共存放宽）
  memoryCharLimit: 2200,
  userCharLimit: 1375,
  keyCharLimit: 4000,
  entryCharLimit: 300,
  budgetGatePercent: 85,
  autoEvictOnLimit: true,
  approvalMode: 'ask', // 'ask' | 'auto'

  // 1b. 注入预算（0.26.0 新增）：管每轮真正进上下文的字符数，与存储额度分离。
  // key 存 4000 但只注 2200；超总预算时按 memory > user > key 顺序截断。
  injectBudgetChars: 9000,
  keyInjectCharLimit: 2200,
  soulCharLimit: 3000,

  // 2. 召回与时效衰减
  autoPrefetch: true,
  autoExtract: true,
  prefetchMaxFacts: 5,
  prefetchMaxSessions: 2,
  prefetchMaxChars: 1200,
  sessionIndexMaxFiles: 500,
  decayHalfLifeDays: 30, // 0 = 关闭时效衰减

  // 3. 技能与 Curator / 自反刍整理
  skillsEnabled: true,
  strictReadBeforeWrite: true,
  skillNudgeEnabled: true,
  skillNudgeMinTools: 6,
  skillNudgeCooldownTurns: 8,
  skillNudgeErrorRecovery: true,
  curatorEnabled: true,
  curatorPaused: false,
  curatorIntervalHours: 168,
  curatorStaleAfterDays: 14,
  curatorArchiveAfterDays: 30,
  ruminateEnabled: true,
  ruminateIntervalHours: 24,
  ruminateDailyTime: '', // '' = 按小时周期；'HH:MM' = 每天固定时间自动整理
  expiredPolicy: 'auto-archive', // 'auto-archive' | 'ask'
  ruminateAutoReflect: true,
  ruminateEngineMode: 'ai', // 'ai' (AI 优先：L2/宿主模型，缺省兜底本地) | 'local' (仅本地零费用规则)
  insightDeliveryMode: 'auto', // 'auto' (自主沉淀) | 'suggest' (先入建议栏确认)

  // 4. SOUL 与注入闸门
  soulEnabled: true,
  soulSkipSubagent: true,
};

const INT_BOUNDS = {
  memoryCharLimit: [500, 20000],
  userCharLimit: [500, 20000],
  keyCharLimit: [500, 20000],
  entryCharLimit: [100, 4000],
  budgetGatePercent: [50, 100],
  injectBudgetChars: [1000, 40000],
  keyInjectCharLimit: [200, 20000],
  soulCharLimit: [500, 20000],
  prefetchMaxFacts: [1, 20],
  prefetchMaxSessions: [0, 10],
  prefetchMaxChars: [200, 6000],
  sessionIndexMaxFiles: [50, 2000],
  decayHalfLifeDays: [0, 365],
  curatorIntervalHours: [1, 720],
  curatorStaleAfterDays: [1, 365],
  curatorArchiveAfterDays: [1, 730],
  ruminateIntervalHours: [1, 720],
  skillNudgeMinTools: [2, 30],
  skillNudgeCooldownTurns: [1, 50],
};

const BOOL_KEYS = [
  'autoEvictOnLimit',
  'autoPrefetch',
  'autoExtract',
  'skillsEnabled',
  'strictReadBeforeWrite',
  'skillNudgeEnabled',
  'skillNudgeErrorRecovery',
  'curatorEnabled',
  'curatorPaused',
  'ruminateEnabled',
  'ruminateAutoReflect',
  'soulEnabled',
  'soulSkipSubagent',
];

function sanitizePatch(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, [min, max]] of Object.entries(INT_BOUNDS)) {
    if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') {
      const n = Number(raw[key]);
      if (Number.isFinite(n)) out[key] = Math.max(min, Math.min(max, Math.round(n)));
    }
  }
  for (const key of BOOL_KEYS) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  if (raw.approvalMode === 'ask' || raw.approvalMode === 'auto') {
    out.approvalMode = raw.approvalMode;
  }
  if (raw.expiredPolicy === 'auto-archive' || raw.expiredPolicy === 'ask') {
    out.expiredPolicy = raw.expiredPolicy;
  }
  if (raw.insightDeliveryMode === 'auto' || raw.insightDeliveryMode === 'suggest') {
    out.insightDeliveryMode = raw.insightDeliveryMode;
  }
  if (raw.ruminateEngineMode === 'ai' || raw.ruminateEngineMode === 'local') {
    out.ruminateEngineMode = raw.ruminateEngineMode;
  }
  if (typeof raw.ruminateDailyTime === 'string') {
    const t = raw.ruminateDailyTime.trim();
    if (t === '' || /^([01]\d|2[0-3]):([0-5]\d)$/.test(t)) {
      out.ruminateDailyTime = t;
    }
  }
  return out;
}

function atomicWrite(filePath, text) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, filePath);
}

export function createSettingsStore(dir, initial = {}, { onChange } = {}) {
  const filePath = path.join(dir, 'settings.json');
  // 保留宿主/测试传入的初始配置（如单测里传入极小的 memoryCharLimit: 20），只对面板热改落盘做范围钳制。
  const base = { ...DEFAULT_SETTINGS, ...(initial && typeof initial === 'object' ? initial : {}) };

  function loadDisk() {
    try {
      if (!fs.existsSync(filePath)) return {};
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return sanitizePatch(parsed);
    } catch {
      return {};
    }
  }

  function get() {
    return { ...base, ...loadDisk() };
  }

  function save(patch = {}) {
    const clean = sanitizePatch(patch);
    const mergedDisk = { ...loadDisk(), ...clean };
    atomicWrite(filePath, `${JSON.stringify(mergedDisk, null, 2)}\n`);
    const next = { ...base, ...mergedDisk };
    try {
      onChange?.(next);
    } catch {
      /* 热更新回调失败不影响落盘 */
    }
    return next;
  }

  function reset() {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      /* ignore */
    }
    const next = { ...base };
    try {
      onChange?.(next);
    } catch {
      /* ignore */
    }
    return next;
  }

  return { filePath, defaults: base, get, save, reset };
}
