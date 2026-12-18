/**
 * src/schedules.js — 零模型、宿主机内「定时脚本」调度与执行引擎。
 *
 * 设计要点：
 *  - 零第三方依赖，仅使用 node: 内置模块；
 *  - 落盘：<dir>/schedules.json 与 <dir>/schedule-runs.json（tmp + rename 原子写）；
 *  - 仅支持 daily (HH:MM 本地时区) 与 interval (1~10080 分钟)；错过不补跑；
 *  - 单定时器 setTimeout 指向最近到期点，封顶 60s（兼看门狗），unref 不阻塞退出；
 *  - 串行执行步骤（spawn, shell:false, windowsHide:true），任一步非 0 或超时即终止后续；
 *  - 超时杀整棵进程树（Win: taskkill /PID /T /F；非 Win: SIGKILL）；
 *  - 注：Windows 下若脚本以 Start-Process -Verb RunAs 提权拉起独立进程，非管理员宿主无法强杀提权孙进程。
 */
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

const MAX_RUNS_PER_JOB = 20;
const MAX_BUFFER_BYTES = 64 * 1024;
const MAX_TAIL_CHARS = 4000;
const WATCHDOG_MAX_MS = 60_000;
const DAILY_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

/** 追加 UTF-8 片段并保留末尾最多 maxBytes 字节。 */
function appendRingBuffer(prevBuf, chunk, maxBytes = MAX_BUFFER_BYTES) {
  const piece = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
  if (piece.length >= maxBytes) return piece.subarray(piece.length - maxBytes);
  const combined = prevBuf.length ? Buffer.concat([prevBuf, piece]) : piece;
  return combined.length > maxBytes ? combined.subarray(combined.length - maxBytes) : combined;
}

function tailText(buf, maxChars = MAX_TAIL_CHARS) {
  if (!buf || !buf.length) return '';
  const text = buf.toString('utf8');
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
export function validateJobInput(raw, { existing = null, checkCwdExists = true } = {}) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: '任务配置必须是对象' };
  }
  const name = String(raw.name ?? '').trim();
  if (!name) return { ok: false, error: '任务名称不能为空' };
  if (name.length > 60) return { ok: false, error: '任务名称不能超过 60 个字符' };

  const enabled = raw.enabled !== false;

  const trig = raw.trigger;
  if (!trig || typeof trig !== 'object') {
    return { ok: false, error: '请选择每天运行或按间隔运行' };
  }
  let trigger;
  if (trig.kind === 'daily') {
    const time = String(trig.time ?? '').trim();
    if (!DAILY_TIME_RE.test(time)) {
      return { ok: false, error: '请输入有效时间，例如 09:30' };
    }
    trigger = { kind: 'daily', time };
  } else if (trig.kind === 'interval') {
    const minutes = Number(trig.minutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) {
      return { ok: false, error: '运行间隔请填 1～10080 的整数（分钟）' };
    }
    trigger = { kind: 'interval', minutes };
  } else {
    return { ok: false, error: '请选择每天运行或按间隔运行' };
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
    if (!command) {
      return { ok: false, error: `第 ${i + 1} 步的程序路径（command）不能为空` };
    }
    const argsRaw = s.args === undefined ? [] : s.args;
    if (!Array.isArray(argsRaw) || !argsRaw.every((a) => typeof a === 'string')) {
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

  const nowIso = new Date().toISOString();
  const id = existing?.id || `job-${randomUUID().slice(0, 8)}`;
  const createdAt = existing?.createdAt || nowIso;
  return {
    ok: true,
    job: {
      id,
      name,
      enabled,
      trigger,
      steps,
      createdAt,
      updatedAt: nowIso,
    },
  };
}

/**
 * 纯函数：计算下一次计划运行时间戳（毫秒）。
 * - enabled:false -> null
 * - daily：使用宿主本地时区 getHours/getMinutes，若今天该时刻 > now 则今天，否则明天
 * - interval：若提供 anchorMs（上次计划触发时刻），从 anchorMs + N 分钟起算，且严格大于 now；否则 now + N 分钟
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
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, hh, mm).getTime();
    }
    return candidate.getTime();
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

  return null;
}

export function createScheduleManager({ dir, logger = console, nowFn = () => Date.now() } = {}) {
  const jobsFile = path.join(dir, 'schedules.json');
  const runsFile = path.join(dir, 'schedule-runs.json');

  let jobs = [];
  let runsByJob = {};
  const nextRunMap = new Map(); // jobId -> ms
  const activeRuns = new Map(); // jobId -> { runId, child, abort }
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
      const checked = validateJobInput(job, { existing: job, checkCwdExists: false });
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
    if (now < lastTick) recomputeAllNextRuns(true);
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
      // 重算下一次（interval 从本次计划触发起算，daily 算下一次未来时间）
      const next = computeNextRun(job, now, dueAt);
      if (next !== null) nextRunMap.set(job.id, next);
      else nextRunMap.delete(job.id);

      if (activeRuns.has(job.id)) {
        const nowIso = new Date(now).toISOString();
        const skippedRun = {
          id: `run-${randomUUID().slice(0, 8)}`,
          jobId: job.id,
          trigger: 'schedule',
          startedAt: nowIso,
          endedAt: nowIso,
          status: 'skipped',
          exitCode: null,
          steps: [],
        };
        recordRun(job.id, skippedRun);
        log(`跳过任务「${job.name}」(${job.id})：上一次运行尚未结束`);
        continue;
      }

      void executeJob(job, 'schedule');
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
        if (stepTimer) clearTimeout(stepTimer);
        if (!timedOut) void killProcessTree(child).then(() => finish('interrupted', null));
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
        if (activeCtx.aborted) finish('interrupted', null);
        else if (timedOut) return;
        else finish('failed', null, String(err?.message ?? err));
      });

      child.on('close', (code) => {
        if (activeCtx.aborted) finish('interrupted', code);
        else if (timedOut) return;
        else if (code === 0) finish('success', 0);
        else finish('failed', code);
      });
    });
  }

  async function executeJob(job, trigger) {
    const runId = `run-${randomUUID().slice(0, 8)}`;
    const run = {
      id: runId,
      jobId: job.id,
      trigger,
      startedAt: new Date(nowFn()).toISOString(),
      endedAt: null,
      status: 'running',
      exitCode: null,
      steps: [],
    };
    const activeCtx = { runId, child: null, aborted: false };
    activeRuns.set(job.id, activeCtx);
    recordRun(job.id, run);
    log(`启动任务「${job.name}」(${job.id}, trigger=${trigger}, run=${runId})`);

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
      armTimer();
    },

    dispose() {
      if (disposed) return;
      nextRunMap.clear();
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
          return {
            ...job,
            nextRun: nextMs !== null ? new Date(nextMs).toISOString() : null,
            running: activeRuns.has(job.id),
            lastRun: latest
              ? {
                  id: latest.id,
                  trigger: latest.trigger,
                  status: latest.status,
                  startedAt: latest.startedAt,
                  endedAt: latest.endedAt,
                  exitCode: latest.exitCode,
                }
              : null,
          };
        }),
      };
    },

    save(rawJob, { checkCwdExists = true } = {}) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      const existing = rawJob?.id ? jobs.find(j => j.id === rawJob.id) : null;
      if (rawJob?.id && !existing) return { ok: false, status: 404, error: '任务已删除，请刷新列表' };
      let input = existing ? { ...existing, ...rawJob } : rawJob;
      if (typeof input?.scriptPath === 'string' && input.scriptPath.trim()) {
        if (rawJob.steps?.length) return { ok: false, status: 400, error: '脚本路径和执行步骤只能选一种' };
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
      const checked = validateJobInput(input, { existing, checkCwdExists });
      if (!checked.ok) return { ok: false, status: 400, error: checked.error };

      const job = checked.job;
      const updated = existing ? jobs.map(j => j === existing ? job : j) : [...jobs, job];
      saveJobs(updated);
      jobs = updated;

      // Renaming a job must not postpone its next interval.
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
      // 手动运行不改变 nextRun
      const promise = executeJob(job, 'manual');
      const runId = activeRuns.get(job.id)?.runId || '';
      return { ok: true, runId, promise };
    },

    remove(id) {
      if (disposed) return { ok: false, status: 503, error: '定时服务已停止' };
      const idx = jobs.findIndex((j) => j.id === id);
      if (idx < 0) return { ok: false, status: 404, error: `未找到任务：${id}` };
      if (activeRuns.has(id)) {
        return { ok: false, status: 409, error: '任务正在运行，无法删除' };
      }
      saveJobs(jobs.filter(j => j.id !== id));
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
