/**
 * src/schedules.js — 零模型、宿主机内「定时脚本」调度与执行引擎。
 *
 * 设计要点：
 *  - 零第三方依赖，仅使用 node: 内置模块；
 *  - 落盘：<dir>/schedules.json 与 <dir>/schedule-runs.json（tmp + rename 原子写）；
 *  - 支持 4 种触发：daily (HH:MM)、weekly (周几+HH:MM)、interval (1~10080 分钟)、once (一次性定时)；
 *  - 支持手动停止（stopRun 强杀进程树）、跨任务互斥队列（mutexGroup）、失败自动重试、错过补跑（missedPolicy）；
 *  - 支持执行结果回调（onRunFinished），可零模型直推微信/Telegram；
 *  - Windows 中文输出自动兼容 UTF-8 / GB18030，避免乱码；
 *  - 单定时器 setTimeout 指向最近到期点，封顶 60s（兼看门狗），unref 不阻塞退出。
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

const MAX_RUNS_PER_JOB = 20;
const MAX_BUFFER_BYTES = 64 * 1024;
const MAX_TAIL_CHARS = 4000;
const WATCHDOG_MAX_MS = 60_000;
const MISSED_CATCHUP_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });
const utf8LooseDecoder = new TextDecoder('utf-8', { fatal: false });
let gb18030Decoder = null;
try {
  gb18030Decoder = new TextDecoder('gb18030', { fatal: false });
} catch {
  gb18030Decoder = null;
}

/**
 * 智能解码子进程字节流：优先严格 UTF-8；若含 Windows GBK 字节（含同一行混排 UTF-8 与 GBK），
 * 自动对非法 UTF-8 字节段回退到 GB18030，彻底消除中文乱码。
 */
export function decodeOutputBuffer(buf) {
  if (!buf || !buf.length) return '';
  try {
    return utf8FatalDecoder.decode(buf);
  } catch {
    if (!gb18030Decoder) return utf8LooseDecoder.decode(buf);
  }

  let out = '';
  let i = 0;
  const len = buf.length;
  let utf8Start = -1;
  let gbkStart = -1;

  const flushUtf8 = (end) => {
    if (utf8Start >= 0 && end > utf8Start) {
      out += utf8LooseDecoder.decode(buf.subarray(utf8Start, end));
    }
    utf8Start = -1;
  };
  const flushGbk = (end) => {
    if (gbkStart >= 0 && end > gbkStart) {
      out += gb18030Decoder.decode(buf.subarray(gbkStart, end));
    }
    gbkStart = -1;
  };

  while (i < len) {
    const b0 = buf[i];
    let seqLen = 0;
    if (b0 < 0x80) {
      seqLen = 1;
    } else if (b0 >= 0xe0 && b0 <= 0xef && i + 2 < len && (buf[i + 1] & 0xc0) === 0x80 && (buf[i + 2] & 0xc0) === 0x80) {
      const b1 = buf[i + 1];
      if (!((b0 === 0xe0 && b1 < 0xa0) || (b0 === 0xed && b1 >= 0xa0))) seqLen = 3;
    } else if (b0 >= 0xf0 && b0 <= 0xf4 && i + 3 < len && (buf[i + 1] & 0xc0) === 0x80 && (buf[i + 2] & 0xc0) === 0x80 && (buf[i + 3] & 0xc0) === 0x80) {
      const b1 = buf[i + 1];
      if (!((b0 === 0xf0 && b1 < 0x90) || (b0 === 0xf4 && b1 >= 0x90))) seqLen = 4;
    }

    if (seqLen > 0) {
      if (gbkStart >= 0) flushGbk(i);
      if (utf8Start < 0) utf8Start = i;
      i += seqLen;
    } else {
      if (utf8Start >= 0) flushUtf8(i);
      if (gbkStart < 0) gbkStart = i;
      // GB18030 四字节序列中的数字不能拆成 ASCII。
      if (b0 >= 0x81 && b0 <= 0xfe && buf[i + 1] >= 0x30 && buf[i + 1] <= 0x39
          && buf[i + 2] >= 0x81 && buf[i + 2] <= 0xfe && buf[i + 3] >= 0x30 && buf[i + 3] <= 0x39) {
        i += 4;
        continue;
      }
      // GBK/GB18030 双字节字符：首字节 0x81..0xFE，次字节 0x40..0xFE (除 0x7F)
      if (b0 >= 0x81 && b0 <= 0xfe && i + 1 < len && buf[i + 1] >= 0x40 && buf[i + 1] <= 0xfe && buf[i + 1] !== 0x7f) {
        i += 2;
      } else {
        i += 1;
      }
    }
  }
  flushUtf8(len);
  flushGbk(len);
  return out;
}

function detectPythonBinary() {
  if (process.platform !== 'win32') return 'python3';
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir || /windowsapps/i.test(dir)) continue;
    const file = path.join(dir.replaceAll('"', ''), 'python.exe');
    if (fs.existsSync(file)) return file;
  }
  return 'python.exe';
}

/**
 * 面向普通用户的零门槛解析：只给一个脚本/程序路径，自动推断解释器、UTF-8 参数与工作目录。
 */
export function resolveScriptToStep(rawPath, { timeoutSeconds = 1800 } = {}) {
  let cleaned = String(rawPath ?? '').trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return { ok: false, error: '请选择或输入要运行的脚本/程序路径' };
  cleaned = path.resolve(cleaned);
  const ext = path.extname(cleaned).toLowerCase();
  const dir = path.dirname(cleaned);
  const cwd = dir && dir !== '.' && fs.existsSync(dir) ? dir : '';
  const timeout = Number.isInteger(Number(timeoutSeconds)) && Number(timeoutSeconds) >= 1 ? Math.min(86400, Number(timeoutSeconds)) : 1800;

  if (ext === '.py') {
    return {
      ok: true,
      kindLabel: 'Python 脚本（自动开启 UTF-8）',
      suggestedName: path.basename(cleaned, ext),
      step: { command: detectPythonBinary(), args: ['-X', 'utf8', cleaned], cwd, timeoutSeconds: timeout },
    };
  }
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
    return {
      ok: true,
      kindLabel: 'Node.js 脚本',
      suggestedName: path.basename(cleaned, ext),
      step: { command: process.execPath, args: [cleaned], cwd, timeoutSeconds: timeout },
    };
  }
  if (ext === '.ps1') {
    return {
      ok: true,
      kindLabel: 'PowerShell 脚本',
      suggestedName: path.basename(cleaned, ext),
      step: { command: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', cleaned], cwd, timeoutSeconds: timeout },
    };
  }
  if (ext === '.bat' || ext === '.cmd') {
    if (/[&|<>^%!"\r\n]/.test(cleaned)) return { ok: false, error: '批处理路径含不安全的命令字符' };
    return {
      ok: true,
      kindLabel: 'Windows 批处理脚本',
      suggestedName: path.basename(cleaned, ext),
      step: { command: 'cmd.exe', args: ['/c', cleaned], cwd, timeoutSeconds: timeout },
    };
  }
  return {
    ok: true,
    kindLabel: '可执行程序',
    suggestedName: path.basename(cleaned, ext),
    step: { command: cleaned, args: [], cwd, timeoutSeconds: timeout },
  };
}

/** 调用 Windows 原生文件选择框，让用户点选本地脚本文件（无需手敲路径）。 */
let pickerBusy = false;
export async function pickLocalScriptFile({ launch = spawn, platform = process.platform } = {}) {
  if (pickerBusy) return { ok: false, status: 409, error: '文件选择窗口已打开' };
  if (platform !== 'win32') {
    return { ok: false, error: '当前系统暂不支持原生文件选择框，请直接粘贴脚本路径' };
  }
  const ps = [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    'Add-Type -AssemblyName System.Windows.Forms',
    '$f = New-Object System.Windows.Forms.OpenFileDialog',
    '$f.Title = "选择要定时运行的脚本或程序"',
    '$f.Filter = "脚本与程序 (*.py;*.js;*.mjs;*.cjs;*.ps1;*.bat;*.cmd;*.exe)|*.py;*.js;*.mjs;*.cjs;*.ps1;*.bat;*.cmd;*.exe|所有文件 (*.*)|*.*"',
    '$f.Multiselect = $false',
    'if ($f.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $f.FileName }',
  ].join('; ');
  pickerBusy = true;
  try {
    const picked = await new Promise((resolve, reject) => {
      const child = launch('powershell.exe', ['-NoProfile', '-STA', '-Command', ps], {
        windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120_000,
      });
      let output = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', chunk => { output += chunk; });
      child.once('error', reject);
      child.once('close', code => {
        if (code === 0) resolve(output.trim());
        else reject(new Error(child.killed ? '选择文件超时，请重试' : '无法打开文件，请粘贴脚本路径'));
      });
    });
    if (!picked) return { ok: true, cancelled: true };
    return { path: picked, cancelled: false, ...resolveScriptToStep(picked) };
  } catch (err) {
    return { ok: false, status: 500, error: err.message };
  } finally {
    pickerBusy = false;
  }
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/** 追加字节片段并保留末尾最多 maxBytes 字节。 */
function appendRingBuffer(prevBuf, chunk, maxBytes = MAX_BUFFER_BYTES) {
  const piece = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
  if (piece.length >= maxBytes) return piece.subarray(piece.length - maxBytes);
  const combined = prevBuf.length ? Buffer.concat([prevBuf, piece]) : piece;
  return combined.length > maxBytes ? combined.subarray(combined.length - maxBytes) : combined;
}

function tailText(buf, maxChars = MAX_TAIL_CHARS) {
  if (!buf || !buf.length) return '';
  const text = decodeOutputBuffer(buf);
  return text.length > maxChars ? text.slice(text.length - maxChars) : text;
}

async function killProcessTree(child) {
  if (!child?.pid) return;
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, 'SIGKILL');
      return;
    }
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise((resolve, reject) => {
      const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        windowsHide: true, stdio: 'ignore', timeout: 5000,
      });
      killer.once('error', reject);
      killer.once('close', code => code === 0 ? resolve() : reject(new Error('taskkill failed')));
    });
  } catch {
    try { child.kill('SIGKILL'); } catch { /* already exited */ }
  }
}

/** 校验并规范化 Job；失败返回 { ok: false, error }，成功返回 { ok: true, job }。 */
export function validateJobInput(raw, { existing = null, checkCwdExists = true, nowMs = Date.now() } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '任务配置必须是对象' };
  }
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) return { ok: false, error: '任务名称不能为空' };
  if (name.length > 60) return { ok: false, error: '任务名称不能超过 60 个字符' };

  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') return { ok: false, error: 'enabled 必须是布尔值' };
  const enabled = raw.enabled !== false;

  const trig = raw.trigger;
  if (!trig || typeof trig !== 'object') {
    return { ok: false, error: '请选择运行频率（每天、每周、间隔或单次）' };
  }
  let trigger;
  if (trig.kind === 'daily') {
    const time = String(trig.time ?? '').trim();
    if (!DAILY_TIME_RE.test(time)) {
      return { ok: false, error: '请输入有效时间，例如 09:30' };
    }
    trigger = { kind: 'daily', time };
  } else if (trig.kind === 'weekly') {
    const time = String(trig.time ?? '').trim();
    if (!DAILY_TIME_RE.test(time)) {
      return { ok: false, error: '请输入有效时间，例如 21:00' };
    }
    const rawDays = Array.isArray(trig.days) ? trig.days : [];
    const daySet = new Set();
    for (const d of rawDays) {
      if (!Number.isInteger(d) || d < 0 || d > 6) {
        return { ok: false, error: '星期几必须是 0（周日）到 6（周六）的整数' };
      }
      daySet.add(d);
    }
    if (daySet.size === 0) {
      return { ok: false, error: '请至少选择一天（周一到周日）' };
    }
    trigger = { kind: 'weekly', days: [...daySet].sort((a, b) => a - b), time };
  } else if (trig.kind === 'interval') {
    const minutes = Number(trig.minutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) {
      return { ok: false, error: '运行间隔请填 1～10080 的整数（分钟）' };
    }
    trigger = { kind: 'interval', minutes };
  } else if (trig.kind === 'once') {
    let atMs = NaN;
    if (trig.at != null && trig.afterMinutes != null) return { ok: false, error: '单次定时只能指定一种时间' };
    if (trig.at !== undefined && trig.at !== null && String(trig.at).trim() !== '') {
      const iso = typeof trig.at === 'string' ? trig.at.trim() : '';
      if (/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.test(iso)
          && new Date(iso.slice(0, 10)).toJSON()?.startsWith(iso.slice(0, 10))) atMs = Date.parse(iso);
      if (!Number.isFinite(atMs)) {
        return { ok: false, error: '单次定时时间格式无效，请使用如 2026-12-20T23:00 或 ISO 时间' };
      }
    } else if (trig.afterMinutes !== undefined && trig.afterMinutes !== null && String(trig.afterMinutes).trim() !== '') {
      const mins = Number(trig.afterMinutes);
      if (!Number.isFinite(mins) || mins < 1 || mins > 525600) {
        return { ok: false, error: '延时分钟数请填 1～525600' };
      }
      atMs = nowMs + Math.round(mins * 60_000);
    } else {
      return { ok: false, error: '单次定时请指定具体日期时间或延时分钟数' };
    }
    trigger = { kind: 'once', at: new Date(atMs).toISOString() };
  } else {
    return { ok: false, error: '请选择运行频率（每天、每周、间隔或单次）' };
  }

  if (!Array.isArray(raw.steps) || raw.steps.length < 1) {
    return { ok: false, error: '至少需要 1 个执行步骤' };
  }
  if (raw.steps.length > 10) {
    return { ok: false, error: '单个任务最多包含 10 个步骤' };
  }

  const steps = [];
  for (let i = 0; i < raw.steps.length; i += 1) {
    const s = raw.steps[i];
    if (!s || typeof s !== 'object') {
      return { ok: false, error: `第 ${i + 1} 步配置无效` };
    }
    const command = String(s.command ?? '').trim();
    if (typeof s.command !== 'string' || !command || command.includes('\0')) {
      return { ok: false, error: `第 ${i + 1} 步的程序路径（command）不能为空` };
    }
    const argsRaw = s.args === undefined ? [] : s.args;
    if (!Array.isArray(argsRaw) || !argsRaw.every((a) => typeof a === 'string' && !a.includes('\0'))) {
      return { ok: false, error: `第 ${i + 1} 步的参数（args）必须是字符串数组` };
    }
    const cwd = typeof s.cwd === 'string' ? s.cwd.trim() : '';
    if (cwd && checkCwdExists) {
      let stat = null;
      try {
        stat = fs.statSync(cwd);
      } catch {
        stat = null;
      }
      if (!stat || !stat.isDirectory()) {
        return { ok: false, error: `第 ${i + 1} 步的工作目录不存在：${cwd}` };
      }
    }
    const timeoutRaw = s.timeoutSeconds === undefined || s.timeoutSeconds === '' ? 1800 : Number(s.timeoutSeconds);
    if (!Number.isInteger(timeoutRaw) || timeoutRaw < 1 || timeoutRaw > 86400) {
      return { ok: false, error: `第 ${i + 1} 步的超时时间必须是 1 ～ 86400 之间的整数秒` };
    }
    steps.push({
      command,
      args: [...argsRaw],
      cwd,
      timeoutSeconds: timeoutRaw,
    });
  }

  // 可选：跨任务互斥组
  if ((raw.mutexGroup !== undefined && typeof raw.mutexGroup !== 'string')
      || (raw.missedPolicy !== undefined && !['skip', 'run_once'].includes(raw.missedPolicy))
      || [raw.notify, raw.retryOnFailure].some(v => v !== undefined && (!v || typeof v !== 'object' || Array.isArray(v)))) {
    return { ok: false, error: '互斥组、补跑策略、通知或重试配置无效' };
  }
  const mutexGroup = typeof raw.mutexGroup === 'string' ? raw.mutexGroup.trim() : '';
  if (mutexGroup.length > 40) {
    return { ok: false, error: '互斥组名称不能超过 40 个字符' };
  }

  // 可选：执行结果通知（默认关闭）
  const notifyRaw = raw.notify && typeof raw.notify === 'object' ? raw.notify : {};
  if ((notifyRaw.mode !== undefined && !['off', 'on_failure', 'always'].includes(notifyRaw.mode))
      || (notifyRaw.platform !== undefined && !['weixin', 'telegram'].includes(notifyRaw.platform))) {
    return { ok: false, error: '通知模式或平台无效' };
  }
  const notifyMode = ['off', 'on_failure', 'always'].includes(notifyRaw.mode) ? notifyRaw.mode : 'off';
  const notifyPlatform = notifyRaw.platform === 'telegram' ? 'telegram' : 'weixin';
  const notify = { mode: notifyMode, platform: notifyPlatform };

  // 可选：失败自动重试（默认 0 次）
  const retryRaw = raw.retryOnFailure && typeof raw.retryOnFailure === 'object' ? raw.retryOnFailure : {};
  const maxRetries = retryRaw.maxRetries === undefined || retryRaw.maxRetries === '' ? 0 : Number(retryRaw.maxRetries);
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 3) {
    return { ok: false, error: '失败重试次数必须是 0～3 的整数' };
  }
  const delaySeconds = retryRaw.delaySeconds === undefined || retryRaw.delaySeconds === '' ? 120 : Number(retryRaw.delaySeconds);
  if (!Number.isInteger(delaySeconds) || delaySeconds < 5 || delaySeconds > 3600) {
    return { ok: false, error: '重试等待间隔必须是 5～3600 秒的整数' };
  }
  const retryOnFailure = { maxRetries, delaySeconds };

  // 可选：错过补跑策略（默认 skip）
  const missedPolicy = raw.missedPolicy === 'run_once' ? 'run_once' : 'skip';

  const nowIso = new Date(nowMs).toISOString();
  const id = existing?.id || `job-${randomUUID().slice(0, 8)}`;
  const createdAt = existing?.createdAt || nowIso;
  const lastTriggeredAt = existing?.lastTriggeredAt || null;

  return {
    ok: true,
    job: {
      id,
      name,
      enabled,
      trigger,
      steps,
      mutexGroup,
      notify,
      retryOnFailure,
      missedPolicy,
      lastTriggeredAt,
      createdAt,
      updatedAt: nowIso,
    },
  };
}

/**
 * 纯函数：计算下一次计划运行时间戳（毫秒）。
 * - enabled:false -> null
 * - daily：使用宿主本地时区 getHours/getMinutes，若今天该时刻 > now 则今天，否则明天
 * - weekly：在未来 0..7 天内找第一个匹配星期几且时刻 > now 的本地时间
 * - interval：若提供 anchorMs（上次计划触发时刻），从 anchorMs + N 分钟起算，且严格大于 now；否则 now + N 分钟
 * - once：若 at > now 返回 atMs，否则返回 null
 */
export function computeNextRun(job, now = Date.now(), anchorMs = null) {
  if (!job || job.enabled === false || !job.trigger) return null;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(nowMs)) return null;

  if (job.trigger.kind === 'daily') {
    const m = DAILY_TIME_RE.exec(String(job.trigger.time ?? ''));
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    const d = new Date(nowMs);
    const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0);
    if (candidate.getTime() <= nowMs) {
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hh, mm, 0, 0).getTime();
    }
    return candidate.getTime();
  }

  if (job.trigger.kind === 'weekly') {
    const m = DAILY_TIME_RE.exec(String(job.trigger.time ?? ''));
    const days = Array.isArray(job.trigger.days) ? job.trigger.days : [];
    if (!m || !days.length) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    const daySet = new Set(days.map(Number));
    const d = new Date(nowMs);
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, hh, mm, 0, 0);
      if (daySet.has(candidate.getDay()) && candidate.getTime() > nowMs) {
        return candidate.getTime();
      }
    }
    return null;
  }

  if (job.trigger.kind === 'interval') {
    const mins = Number(job.trigger.minutes);
    if (!Number.isInteger(mins) || mins < 1) return null;
    const stepMs = mins * 60_000;
    const base = Number.isFinite(anchorMs) ? anchorMs : nowMs;
    let next = base + stepMs;
    if (next <= nowMs) {
      const k = Math.floor((nowMs - base) / stepMs) + 1;
      next = base + k * stepMs;
    }
    return next;
  }

  if (job.trigger.kind === 'once') {
    const atMs = Date.parse(String(job.trigger.at ?? ''));
    if (!Number.isFinite(atMs) || atMs <= nowMs) return null;
    return atMs;
  }

  return null;
}

/** 纯函数：计算最近一次已过去的计划触发时间（供 missedPolicy: 'run_once' 补跑检查）。 */
export function computeLastDue(job, now = Date.now()) {
  if (!job || job.enabled === false || !job.trigger) return null;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(nowMs)) return null;

  if (job.trigger.kind === 'daily') {
    const m = DAILY_TIME_RE.exec(String(job.trigger.time ?? ''));
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    const d = new Date(nowMs);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0);
    if (today.getTime() <= nowMs) return today.getTime();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, hh, mm, 0, 0).getTime();
  }

  if (job.trigger.kind === 'weekly') {
    const m = DAILY_TIME_RE.exec(String(job.trigger.time ?? ''));
    const days = Array.isArray(job.trigger.days) ? job.trigger.days : [];
    if (!m || !days.length) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    const daySet = new Set(days.map(Number));
    const d = new Date(nowMs);
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset, hh, mm, 0, 0);
      if (daySet.has(candidate.getDay()) && candidate.getTime() <= nowMs) {
        return candidate.getTime();
      }
    }
    return null;
  }

  if (job.trigger.kind === 'once') {
    const atMs = Date.parse(String(job.trigger.at ?? ''));
    if (Number.isFinite(atMs) && atMs <= nowMs) return atMs;
    return null;
  }

  return null;
}

/** 生成用于微信/Telegram 推送的简洁中文摘要文本。 */
export function formatRunNotification(job, run) {
  const statusMap = {
    success: '✅ 成功',
    failed: '❌ 失败',
    timeout: '⏱️ 超时',
    interrupted: '⏹️ 已停止',
  };
  const label = statusMap[run?.status] || run?.status || '完成';
  const durMs = run?.startedAt && run?.endedAt ? Math.max(0, Date.parse(run.endedAt) - Date.parse(run.startedAt)) : 0;
  const durText = durMs >= 60_000
    ? `${Math.floor(durMs / 60_000)}m ${Math.round((durMs % 60_000) / 1000)}s`
    : `${Math.max(1, Math.round(durMs / 1000))}s`;
  const retryTag = run?.attempt > 1 ? `（第 ${run.attempt} 次尝试）` : '';
  const header = `【定时脚本】${job.name}：${label}${retryTag} · 耗时 ${durText}`;

  const steps = Array.isArray(run?.steps) ? run.steps : [];
  const lastStep = [...steps].reverse().find((s) => s.stdoutTail || s.stderrTail) || steps[steps.length - 1];
  const rawBody = run?.status === 'success'
    ? (lastStep?.stdoutTail || lastStep?.stderrTail || '')
    : (lastStep?.stderrTail || lastStep?.stdoutTail || '');
  const lines = String(rawBody).trim().split(/\r?\n/).filter(Boolean).slice(-8);
  const snippet = lines.join('\n').slice(-700);
  return snippet ? `${header}\n${snippet}` : header;
}

export function createScheduleManager({ dir, logger = console, nowFn = () => Date.now(), onRunFinished = null } = {}) {
  const jobsFile = path.join(dir, 'schedules.json');
  const runsFile = path.join(dir, 'schedule-runs.json');

  let jobs = [];
  let runsByJob = {};
  const nextRunMap = new Map(); // jobId -> ms
  const activeRuns = new Map(); // jobId -> { runId, child, abort, aborted, mutexGroup }
  const mutexQueues = new Map(); // mutexGroup -> Array<{ jobId, trigger, attempt, queuedAt }>
  const pendingRetries = new Map(); // jobId -> { timer, attempt, maxRetries, scheduledFor }
  let timer = null;
  let started = false;
  let disposed = false;
  let lastTick = nowFn();

  const log = (msg) => {
    try {
      logger?.warn?.(`[memory-notes] schedules: ${msg}`);
    } catch {
      /* ignore */
    }
  };

  function saveJobs(updated) {
    atomicWriteJson(jobsFile, { version: 1, jobs: updated });
  }

  function saveRuns() {
    atomicWriteJson(runsFile, { version: 1, runs: runsByJob });
  }

  function loadFromDisk() {
    const jData = readJsonSafe(jobsFile, { version: 1, jobs: [] });
    const seen = new Set();
    for (const job of Array.isArray(jData.jobs) ? jData.jobs : []) {
      if (!job?.id || typeof job.id !== 'string' || seen.has(job.id)) continue;
      const checked = validateJobInput(job, { existing: job, checkCwdExists: false, nowMs: nowFn() });
      if (!checked.ok) {
        log(checked.error);
        continue;
      }
      seen.add(job.id);
      jobs.push({ ...checked.job, updatedAt: job.updatedAt || checked.job.updatedAt });
    }

    const rData = readJsonSafe(runsFile, { version: 1, runs: {} });
    runsByJob = rData.runs && typeof rData.runs === 'object' ? { ...rData.runs } : {};

    // 重启恢复：任何落盘时仍为 running 的记录一律标为 interrupted
    let dirtyRuns = false;
    const nowIso = new Date(nowFn()).toISOString();
    for (const [jid, records] of Object.entries(runsByJob)) {
      const list = Array.isArray(records)
        ? records.filter(r => r?.jobId === jid && typeof r.id === 'string').slice(0, MAX_RUNS_PER_JOB)
        : [];
      if (list.length !== records?.length) dirtyRuns = true;
      runsByJob[jid] = list;
      for (const run of list) {
        if (run && run.status === 'running') {
          run.status = 'interrupted';
          run.endedAt = run.endedAt || nowIso;
          if (Array.isArray(run.steps)) {
            for (const st of run.steps) {
              if (st && st.status === 'running') {
                st.status = 'interrupted';
                st.endedAt = st.endedAt || nowIso;
              }
            }
          }
          dirtyRuns = true;
        }
      }
    }
    if (dirtyRuns) {
      try {
        saveRuns();
      } catch {
        /* ignore */
      }
    }
  }

  function recordRun(jobId, run) {
    const list = Array.isArray(runsByJob[jobId]) ? runsByJob[jobId] : [];
    const idx = list.findIndex((r) => r.id === run.id);
    if (idx >= 0) list[idx] = run;
    else list.unshift(run);
    runsByJob[jobId] = list.slice(0, MAX_RUNS_PER_JOB);
    try { saveRuns(); } catch (err) { log(err.message); }
  }

  function isMutexBusy(group) {
    if (!group) return false;
    for (const ctx of activeRuns.values()) {
      if (ctx.mutexGroup === group) return true;
    }
    return false;
  }

  function findQueuedEntry(jobId) {
    for (const [group, list] of mutexQueues.entries()) {
      const idx = list.findIndex((item) => item.jobId === jobId);
      if (idx >= 0) return { group, list, idx, entry: list[idx] };
    }
    return null;
  }

  function dequeueJob(jobId) {
    const hit = findQueuedEntry(jobId);
    if (!hit) return false;
    hit.list.splice(hit.idx, 1);
    if (hit.list.length === 0) mutexQueues.delete(hit.group);
    return true;
  }

  function cancelPendingRetry(jobId) {
    const entry = pendingRetries.get(jobId);
    if (!entry) return false;
    clearTimeout(entry.timer);
    pendingRetries.delete(jobId);
    return true;
  }

  function drainMutexQueue(group) {
    if (!group || disposed || isMutexBusy(group)) return;
    const list = mutexQueues.get(group);
    if (!list || list.length === 0) return;
    while (list.length > 0) {
      const nextItem = list.shift();
      if (list.length === 0) mutexQueues.delete(group);
      const job = jobs.find((j) => j.id === nextItem.jobId);
      if (!job) continue;
      // 显式停用会移出队列，单次任务自动停用后仍须执行。
      const result = dispatchJob(job, nextItem.trigger, nextItem.attempt);
      if (result.started && job.mutexGroup === group) return;
    }
  }

  function dispatchJob(job, trigger, attempt = 1) {
    if (disposed) return { started: false, queued: false };
    if (activeRuns.has(job.id)) {
      if (trigger === 'schedule') {
        const nowIso = new Date(nowFn()).toISOString();
        recordRun(job.id, {
          id: `run-${randomUUID().slice(0, 8)}`,
          jobId: job.id,
          trigger,
          attempt,
          startedAt: nowIso,
          endedAt: nowIso,
          status: 'skipped',
          exitCode: null,
          steps: [],
        });
        log(`跳过任务「${job.name}」(${job.id})：上一次运行尚未结束`);
      }
      return { started: false, queued: false, reason: 'running' };
    }
    if (findQueuedEntry(job.id)) {
      return { started: false, queued: false, reason: 'queued' };
    }
    cancelPendingRetry(job.id);
    if (job.mutexGroup && isMutexBusy(job.mutexGroup)) {
      const list = mutexQueues.get(job.mutexGroup) || [];
      list.push({ jobId: job.id, trigger, attempt, queuedAt: new Date(nowFn()).toISOString() });
      mutexQueues.set(job.mutexGroup, list);
      log(`任务「${job.name}」(${job.id}) 进入互斥组「${job.mutexGroup}」排队等待`);
      return { started: false, queued: true, mutexGroup: job.mutexGroup };
    }
    const promise = executeJob(job, trigger, attempt);
    const runId = activeRuns.get(job.id)?.runId || '';
    return { started: true, queued: false, runId, promise };
  }

  function markTriggered(job, nowMs) {
    const nowIso = new Date(nowMs).toISOString();
    let changed = false;
    if (job.lastTriggeredAt !== nowIso) {
      job.lastTriggeredAt = nowIso;
      changed = true;
    }
    if (job.trigger?.kind === 'once' && job.enabled) {
      job.enabled = false;
      nextRunMap.delete(job.id);
      changed = true;
    }
    if (changed) {
      try { saveJobs(jobs); } catch (err) { log(err.message); }
    }
  }

  function disableExpiredOnce(job) {
    job.enabled = false;
    nextRunMap.delete(job.id);
    try { saveJobs(jobs); } catch (err) { log(err.message); }
  }

  function checkMissedCatchups(nowMs) {
    if (!started || disposed) return;
    for (const job of jobs) {
      if (!job.enabled || job.missedPolicy !== 'run_once') continue;
      if (activeRuns.has(job.id) || findQueuedEntry(job.id)) continue;
      const lastDue = computeLastDue(job, nowMs);
      if (!Number.isFinite(lastDue)) continue;
      if (nowMs - lastDue > MISSED_CATCHUP_WINDOW_MS) continue;
      const createdMs = Date.parse(job.createdAt || '') || 0;
      const lastTrigMs = Date.parse(job.lastTriggeredAt || '') || 0;
      const baseline = Math.max(createdMs, lastTrigMs, Date.parse(job.updatedAt) || 0);
      if (lastDue > baseline) {
        log(`任务「${job.name}」(${job.id}) 错过计划点 ${new Date(lastDue).toISOString()}，按补跑策略执行一次`);
        markTriggered(job, nowMs);
        dispatchJob(job, 'catchup', 1);
      }
    }
  }

  function recomputeAllNextRuns(resetAll = false) {
    const now = nowFn();
    const validIds = new Set(jobs.map((j) => j.id));
    for (const id of [...nextRunMap.keys()]) {
      if (!validIds.has(id)) nextRunMap.delete(id);
    }
    for (const job of jobs) {
      if (!job.enabled) {
        nextRunMap.delete(job.id);
        continue;
      }
      const existing = nextRunMap.get(job.id);
      if (resetAll || !Number.isFinite(existing)) {
        const nxt = computeNextRun(job, now);
        if (nxt !== null) nextRunMap.set(job.id, nxt);
        else nextRunMap.delete(job.id);
      }
    }
  }

  function armTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!started || disposed) return;

    let soonest = Infinity;
    for (const ms of nextRunMap.values()) {
      if (Number.isFinite(ms) && ms < soonest) soonest = ms;
    }
    if (!Number.isFinite(soonest)) return;

    const delay = Math.min(WATCHDOG_MAX_MS, Math.max(50, soonest - nowFn()));
    timer = setTimeout(() => {
      timer = null;
      onTick();
    }, delay);
    if (typeof timer.unref === 'function') timer.unref();
  }

  function onTick() {
    if (!started || disposed) return;
    const now = nowFn();
    const gap = now - lastTick;
    if (now < lastTick) {
      recomputeAllNextRuns(true);
    }
    lastTick = now;

    const dueJobs = [];
    for (const job of jobs) {
      if (!job.enabled) continue;
      const dueAt = nextRunMap.get(job.id);
      if (Number.isFinite(dueAt) && dueAt <= now) {
        dueJobs.push({ job, dueAt });
      }
    }

    for (const { job, dueAt } of dueJobs) {
      const next = computeNextRun(job, now, dueAt);
      if (next !== null) nextRunMap.set(job.id, next);
      else nextRunMap.delete(job.id);

      const missed = gap > WATCHDOG_MAX_MS * 2 && now - dueAt > WATCHDOG_MAX_MS && job.trigger.kind !== 'interval';
      if (missed) {
        const lastDue = computeLastDue(job, now);
        if (job.missedPolicy !== 'run_once' || lastDue === null || now - lastDue > MISSED_CATCHUP_WINDOW_MS) {
          if (job.trigger.kind === 'once') disableExpiredOnce(job);
          continue;
        }
      }
      markTriggered(job, now);
      dispatchJob(job, missed ? 'catchup' : 'schedule', 1);
    }

    armTimer();
  }

  async function executeStep(job, step, trigger, activeCtx) {
    const startedAt = new Date(nowFn()).toISOString();
    const stepRecord = {
      command: step.command,
      args: [...step.args],
      startedAt,
      endedAt: null,
      status: 'running',
      exitCode: null,
      stdoutTail: '',
      stderrTail: '',
    };

    const cwd = step.cwd || process.cwd();
    const timeoutMs = (step.timeoutSeconds || 1800) * 1000;

    return new Promise((resolve) => {
      let stdoutBuf = Buffer.alloc(0);
      let stderrBuf = Buffer.alloc(0);
      let settled = false;
      let timedOut = false;
      let stepTimer = null;

      let child;
      try {
        child = spawn(step.command, step.args, {
          cwd,
          shell: false,
          detached: process.platform !== 'win32',
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            DSH_MUNINN_JOB: job.id,
            DSH_MUNINN_TRIGGER: trigger,
          },
        });
      } catch (err) {
        stepRecord.endedAt = new Date(nowFn()).toISOString();
        stepRecord.status = 'failed';
        stepRecord.exitCode = null;
        stepRecord.stderrTail = String(err?.message ?? err).slice(0, MAX_TAIL_CHARS);
        resolve(stepRecord);
        return;
      }

      activeCtx.child = child;

      const finish = (status, exitCode, extraErr = '') => {
        if (settled) return;
        settled = true;
        if (stepTimer) {
          clearTimeout(stepTimer);
          stepTimer = null;
        }
        if (activeCtx.child === child) activeCtx.child = null;
        activeCtx.abort = null;
        stepRecord.endedAt = new Date(nowFn()).toISOString();
        stepRecord.status = status;
        stepRecord.exitCode = typeof exitCode === 'number' ? exitCode : null;
        stepRecord.stdoutTail = tailText(stdoutBuf);
        const errOut = tailText(stderrBuf);
        stepRecord.stderrTail = extraErr ? (errOut ? `${errOut}\n${extraErr}` : extraErr).slice(-MAX_TAIL_CHARS) : errOut;
        resolve(stepRecord);
      };

      activeCtx.abort = () => {
        activeCtx.abort = null;
        if (stepTimer) clearTimeout(stepTimer);
        if (!timedOut) void killProcessTree(child).then(() => finish('interrupted', null, activeCtx.abortReason || ''));
      };

      if (child.stdout) {
        child.stdout.on('data', (chunk) => {
          stdoutBuf = appendRingBuffer(stdoutBuf, chunk);
        });
      }
      if (child.stderr) {
        child.stderr.on('data', (chunk) => {
          stderrBuf = appendRingBuffer(stderrBuf, chunk);
        });
      }

      stepTimer = setTimeout(() => {
        timedOut = true;
        void killProcessTree(child).then(() => finish('timeout', null, '步骤超时，已请求终止进程'));
      }, timeoutMs);
      if (typeof stepTimer.unref === 'function') stepTimer.unref();

      child.on('error', (err) => {
        if (activeCtx.aborted) finish('interrupted', null, activeCtx.abortReason || '');
        else if (timedOut) return;
        else finish('failed', null, String(err?.message ?? err));
      });

      child.on('close', (code) => {
        if (activeCtx.aborted) finish('interrupted', code, activeCtx.abortReason || '');
        else if (timedOut) return;
        else if (code === 0) finish('success', 0);
        else finish('failed', code);
      });
    });
  }

  async function executeJob(job, trigger, attempt = 1) {
    const runId = `run-${randomUUID().slice(0, 8)}`;
    const run = {
      id: runId,
      jobId: job.id,
      trigger,
      attempt,
      startedAt: new Date(nowFn()).toISOString(),
      endedAt: null,
      status: 'running',
      exitCode: null,
      steps: [],
    };
    const activeCtx = { runId, child: null, aborted: false, mutexGroup: job.mutexGroup || '' };
    activeRuns.set(job.id, activeCtx);
    recordRun(job.id, run);
    log(`启动任务「${job.name}」(${job.id}, trigger=${trigger}, attempt=${attempt}, run=${runId})`);

    let overallStatus = 'success';
    let lastExitCode = 0;

    try {
      for (let i = 0; i < job.steps.length; i += 1) {
        const step = job.steps[i];
        if (activeCtx.aborted || disposed) {
          overallStatus = 'interrupted';
          lastExitCode = null;
          for (let j = i; j < job.steps.length; j += 1) {
            run.steps.push({
              command: job.steps[j].command,
              args: [...job.steps[j].args],
              startedAt: null,
              endedAt: null,
              status: 'skipped',
              exitCode: null,
              stdoutTail: '',
              stderrTail: '',
            });
          }
          break;
        }

        const stepRes = await executeStep(job, step, trigger, activeCtx);
        run.steps.push(stepRes);
        lastExitCode = stepRes.exitCode;

        if (stepRes.status !== 'success') {
          overallStatus = stepRes.status; // 'failed' | 'timeout' | 'interrupted'
          for (let j = i + 1; j < job.steps.length; j += 1) {
            run.steps.push({
              command: job.steps[j].command,
              args: [...job.steps[j].args],
              startedAt: null,
              endedAt: null,
              status: 'skipped',
              exitCode: null,
              stdoutTail: '',
              stderrTail: '',
            });
          }
          break;
        }
      }
    } finally {
      run.endedAt = new Date(nowFn()).toISOString();
      run.status = activeCtx.aborted ? 'interrupted' : overallStatus;
      run.exitCode = lastExitCode;
      activeRuns.delete(job.id);
      try {
        if (!disposed) recordRun(job.id, run);
      } catch {
        /* ignore */
      }
      log(`结束任务「${job.name}」(${job.id}, run=${runId}, status=${run.status}, exit=${run.exitCode})`);

      // 释放互斥组给下一个排队任务
      if (activeCtx.mutexGroup) {
        drainMutexQueue(activeCtx.mutexGroup);
      }
    }

    // 失败自动重试（手动停止或卸载不重试）
    const live = jobs.find(j => j.id === job.id);
    const maxRetries = live?.retryOnFailure.maxRetries || 0;
    const willRetry = !disposed
      && !activeCtx.aborted
      && (run.status === 'failed' || run.status === 'timeout')
      && attempt <= maxRetries
      && !activeCtx.retryCancelled;

    if (willRetry) {
      const delaySec = live.retryOnFailure?.delaySeconds || 120;
      const scheduledFor = new Date(nowFn() + delaySec * 1000).toISOString();
      const retryTimer = setTimeout(() => {
        pendingRetries.delete(job.id);
        const liveJob = jobs.find((j) => j.id === job.id);
        if (!liveJob || disposed) return;
        dispatchJob(liveJob, 'retry', attempt + 1);
      }, delaySec * 1000);
      if (typeof retryTimer.unref === 'function') retryTimer.unref();
      pendingRetries.set(job.id, { timer: retryTimer, attempt: attempt + 1, maxRetries, scheduledFor });
      log(`任务「${job.name}」(${job.id}) 将在 ${delaySec}s 后进行第 ${attempt + 1} 次尝试`);
    } else if (!disposed && typeof onRunFinished === 'function') {
      const mode = live.notify?.mode || 'off';
      const shouldNotify = mode === 'always' || (mode === 'on_failure' && (run.status === 'failed' || run.status === 'timeout'));
      if (shouldNotify) {
        try {
          const res = await onRunFinished({
            job: live,
            run,
            platform: live.notify.platform,
            text: formatRunNotification(job, run),
          });
          run.notifyResult = { ok: res?.ok !== false, error: res?.ok === false ? (res.error || 'send failed') : '' };
        } catch (err) {
          run.notifyResult = { ok: false, error: err?.message ?? String(err) };
        }
        // 通知期间任务可能已删除或记录已被淘汰。
        if (!disposed && runsByJob[job.id]?.includes(run)) recordRun(job.id, run);
      }
    }

    return run;
  }

  loadFromDisk();
  recomputeAllNextRuns(true);

  return {
    start() {
      if (disposed || started) return;
      started = true;
      lastTick = nowFn();
      recomputeAllNextRuns(true);
      checkMissedCatchups(lastTick);
      for (const job of jobs) {
        if (job.enabled && job.trigger.kind === 'once' && Date.parse(job.trigger.at) <= lastTick) disableExpiredOnce(job);
      }
      armTimer();
    },

    dispose() {
      if (disposed) return;
      nextRunMap.clear();
      mutexQueues.clear();
      for (const entry of pendingRetries.values()) clearTimeout(entry.timer);
      pendingRetries.clear();
      disposed = true;
      started = false;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      for (const [jobId, ctx] of activeRuns.entries()) {
        ctx.aborted = true;
        ctx.abort?.();
        const list = runsByJob[jobId];
        const run = Array.isArray(list) ? list.find((r) => r.id === ctx.runId) : null;
        if (run && run.status === 'running') {
          run.status = 'interrupted';
          run.endedAt = new Date(nowFn()).toISOString();
        }
      }
      try {
        if (activeRuns.size > 0) saveRuns();
      } catch {
        /* ignore */
      }
      activeRuns.clear();
    },

    list() {
      const now = nowFn();
      return {
        ok: true,
        now: new Date(now).toISOString(),
        jobs: jobs.map((job) => {
          const runs = Array.isArray(runsByJob[job.id]) ? runsByJob[job.id] : [];
          const latest = runs[0] || null;
          const nextMs = job.enabled && !disposed ? (nextRunMap.get(job.id) ?? computeNextRun(job, now)) : null;
          const queued = findQueuedEntry(job.id);
          const retry = pendingRetries.get(job.id);
          return {
            ...job,
            nextRun: nextMs !== null ? new Date(nextMs).toISOString() : null,
            running: activeRuns.has(job.id),
            queued: Boolean(queued),
            queuedAt: queued?.entry?.queuedAt || null,
            retrying: retry ? { attempt: retry.attempt, maxRetries: retry.maxRetries, scheduledFor: retry.scheduledFor } : null,
            lastRun: latest
              ? {
                  id: latest.id,
                  trigger: latest.trigger,
                  attempt: latest.attempt || 1,
                  status: latest.status,
                  startedAt: latest.startedAt,
                  endedAt: latest.endedAt,
                  exitCode: latest.exitCode,
                  notifyResult: latest.notifyResult || null,
                }
              : null,
          };
        }),
      };
    },

    save(rawJob, { checkCwdExists = true } = {}) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      if (rawJob?.scriptPath !== undefined && (typeof rawJob.scriptPath !== 'string' || !rawJob.scriptPath.trim() || rawJob.scriptPath.includes('\0'))) {
        return { ok: false, status: 400, error: '脚本路径无效' };
      }
      const existing = rawJob?.id ? jobs.find(j => j.id === rawJob.id) : null;
      if (rawJob?.id && !existing) return { ok: false, status: 404, error: '任务已删除，请刷新列表' };
      let input = existing ? {
        ...existing,
        ...rawJob,
        ...(rawJob.notify && typeof rawJob.notify === 'object' && !Array.isArray(rawJob.notify) ? { notify: { ...(existing.notify || {}), ...rawJob.notify } } : {}),
        ...(rawJob.retryOnFailure && typeof rawJob.retryOnFailure === 'object' && !Array.isArray(rawJob.retryOnFailure) ? { retryOnFailure: { ...(existing.retryOnFailure || {}), ...rawJob.retryOnFailure } } : {}),
      } : rawJob;
      if (typeof input?.scriptPath === 'string' && input.scriptPath.trim()) {
        if (rawJob.steps !== undefined) return { ok: false, status: 400, error: '脚本路径和执行步骤只能选一种' };
        const timeoutSecs = Number(input.timeoutSeconds ?? (input.timeoutMinutes != null
          ? Math.round(Number(input.timeoutMinutes) * 60) : existing?.steps[0]?.timeoutSeconds ?? 1800));
        if (!Number.isInteger(timeoutSecs) || timeoutSecs < 1 || timeoutSecs > 86400) {
          return { ok: false, status: 400, error: '超时时间应在 1 秒到 24 小时之间' };
        }
        const resolved = resolveScriptToStep(input.scriptPath, { timeoutSeconds: timeoutSecs });
        if (!resolved.ok) return { ok: false, status: 400, error: resolved.error };
        input = {
          ...input,
          name: String(input.name ?? '').trim() || resolved.suggestedName,
          steps: [resolved.step, ...(existing?.steps.slice(1) ?? [])],
        };
      }
      const checked = validateJobInput(input, { existing, checkCwdExists, nowMs: nowFn() });
      if (!checked.ok) return { ok: false, status: 400, error: checked.error };

      const job = checked.job;
      if (job.enabled && job.trigger.kind === 'once' && Date.parse(job.trigger.at) <= nowFn()) {
        return { ok: false, status: 400, error: '单次执行时间必须在未来' };
      }
      const updated = existing ? jobs.map(j => j === existing ? job : j) : [...jobs, job];
      saveJobs(updated);
      jobs = updated;

      const disabled = rawJob.enabled === false;
      const queued = findQueuedEntry(job.id);
      const stepsChanged = existing && JSON.stringify(existing.steps) !== JSON.stringify(job.steps);
      const retryAttempt = pendingRetries.get(job.id)?.attempt ?? (queued?.entry.trigger === 'retry' ? queued.entry.attempt : 0);
      if (disabled || stepsChanged || retryAttempt > job.retryOnFailure.maxRetries + 1) {
        cancelPendingRetry(job.id);
        if (queued?.entry.trigger === 'retry') dequeueJob(job.id);
      }
      const active = activeRuns.get(job.id);
      if (active && (disabled || stepsChanged)) active.retryCancelled = true;
      if (disabled) {
        dequeueJob(job.id);
      } else if (queued && queued.group !== job.mutexGroup && dequeueJob(job.id)) {
        dispatchJob(job, queued.entry.trigger, queued.entry.attempt);
      }

      // 仅改名/改通知等不推迟已有 interval 的下次触发
      if (job.enabled && existing?.enabled && nextRunMap.has(job.id)
          && JSON.stringify(existing.trigger) === JSON.stringify(job.trigger)) return { ok: true, job };
      if (job.enabled) {
        const nxt = computeNextRun(job, nowFn());
        if (nxt !== null) nextRunMap.set(job.id, nxt);
        else nextRunMap.delete(job.id);
      } else {
        nextRunMap.delete(job.id);
      }
      armTimer();
      return { ok: true, job };
    },

    runNow(id) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      const job = jobs.find((j) => j.id === id);
      if (!job) return { ok: false, status: 404, error: `未找到任务：${id}` };
      if (activeRuns.has(job.id)) {
        return { ok: false, status: 409, error: '任务正在运行' };
      }
      if (findQueuedEntry(job.id)) {
        return { ok: false, status: 409, error: '任务已在排队等待中' };
      }
      // 手动运行不改变 nextRun
      const res = dispatchJob(job, 'manual', 1);
      if (res.queued) {
        return { ok: true, queued: true, mutexGroup: res.mutexGroup, runId: '' };
      }
      return { ok: true, queued: false, runId: res.runId, promise: res.promise };
    },

    stopRun(id) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      const job = jobs.find((j) => j.id === id);
      if (!job) return { ok: false, status: 404, error: `未找到任务：${id}` };
      const cancelledRetry = cancelPendingRetry(id);
      if (dequeueJob(id)) {
        log(`任务「${job.name}」(${job.id}) 已取消排队`);
        return { ok: true, action: 'dequeued' };
      }
      const ctx = activeRuns.get(id);
      if (ctx) {
        ctx.aborted = true;
        ctx.abortReason = '已手动停止';
        ctx.abort?.();
        log(`已请求停止任务「${job.name}」(${job.id}, run=${ctx.runId})`);
        return { ok: true, action: 'stopping', runId: ctx.runId };
      }
      if (cancelledRetry) {
        log(`任务「${job.name}」(${job.id}) 已取消等待重试`);
        return { ok: true, action: 'retry_cancelled' };
      }
      return { ok: false, status: 409, error: '任务当前未在运行或排队' };
    },

    remove(id) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      const idx = jobs.findIndex((j) => j.id === id);
      if (idx < 0) return { ok: false, status: 404, error: `未找到任务：${id}` };
      if (activeRuns.has(id)) {
        return { ok: false, status: 409, error: '任务正在运行，请先停止再删除' };
      }
      saveJobs(jobs.filter(j => j.id !== id));
      dequeueJob(id);
      cancelPendingRetry(id);
      jobs.splice(idx, 1);
      delete runsByJob[id];
      nextRunMap.delete(id);
      try { saveRuns(); } catch (err) { log(err.message); }
      armTimer();
      return { ok: true, id };
    },

    runs(id, limit = MAX_RUNS_PER_JOB) {
      if (!id || !jobs.some((j) => j.id === id)) {
        return { ok: false, status: 404, error: `未找到任务：${id || '(空)'}` };
      }
      const requested = Number(limit ?? MAX_RUNS_PER_JOB);
      const cap = Number.isFinite(requested) ? Math.max(1, Math.min(MAX_RUNS_PER_JOB, Math.trunc(requested))) : MAX_RUNS_PER_JOB;
      const list = Array.isArray(runsByJob[id]) ? runsByJob[id].slice(0, cap) : [];
      return { ok: true, runs: list };
    },

    /** 测试辅助：立即驱动一次到期检查。 */
    _tickForTest: onTick,
  };
}
