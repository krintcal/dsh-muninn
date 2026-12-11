/**
 * src/gateway/daemon.js — 网关守护进程开机自启动控制器（Windows 任务计划程序）。
 *
 * 安全与兼容设计：
 *   - 零命令插值：所有路径与参数通过环境变量传入静态 PowerShell 脚本，免疫单引号/弯引号注入；
 *   - 零编码依赖：通过 Task Scheduler COM 读取数值状态（1=Disabled, 3=Ready, 4=Running），不依赖中英文文本匹配；
 *   - 绝对系统路径调用 powershell.exe，免疫受损 PATH；
 *   - 内置 5 秒状态缓存，删除仅在成功或确认任务不存在时返回 ok: true。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TASK_NAME = 'DSH-Muninn-Gateway';
const DAEMON_SCRIPT = fileURLToPath(new URL('./gateway-daemon.ps1', import.meta.url));
const LAUNCHER_VBS = fileURLToPath(new URL('./gateway-launcher.vbs', import.meta.url));
const CACHE_TTL_MS = 5000;

// 静态查询脚本：通过 Task Scheduler COM 返回纯 ASCII 状态（MISSING / STATE:<int>）
const PS_QUERY_SCRIPT = [
  '$svc = New-Object -ComObject Schedule.Service',
  '$svc.Connect()',
  'try {',
  '  $task = $svc.GetFolder("\\").GetTask($env:MUNINN_TASK_NAME)',
  '  Write-Output ("STATE:" + [int]$task.State)',
  '} catch {',
  '  Write-Output "MISSING"',
  '}',
].join('; ');

// 静态注册脚本：优先经 wscript.exe + gateway-launcher.vbs 静默拉起（Windows 11 彻底不弹黑色终端窗）
const PS_REGISTER_SCRIPT = [
  'if ($env:MUNINN_WSCRIPT_BIN -and (Test-Path $env:MUNINN_LAUNCHER_VBS)) {',
  '  $argLine = "//B //NoLogo `"" + $env:MUNINN_LAUNCHER_VBS + "`" -ProfileName `"" + $env:MUNINN_PROFILE + "`" -Port " + $env:MUNINN_PORT + " -DshHome `"" + $env:MUNINN_DSH_HOME + "`""',
  '  $action = New-ScheduledTaskAction -Execute $env:MUNINN_WSCRIPT_BIN -Argument $argLine',
  '} else {',
  '  $argLine = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"" + $env:MUNINN_DAEMON_SCRIPT + "`" -ProfileName `"" + $env:MUNINN_PROFILE + "`" -Port " + $env:MUNINN_PORT + " -DshHome `"" + $env:MUNINN_DSH_HOME + "`""',
  '  $action = New-ScheduledTaskAction -Execute $env:MUNINN_PS_BIN -Argument $argLine',
  '}',
  '$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME',
  '$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)',
  'Register-ScheduledTask -TaskName $env:MUNINN_TASK_NAME -Action $action -Trigger $trigger -Settings $settings -Description "DSH + dsh-muninn gateway background daemon" -Force | Out-Null',
].join('; ');

// 静态移除脚本：存在则删除，不存在返回 MISSING
const PS_DELETE_SCRIPT = [
  '$svc = New-Object -ComObject Schedule.Service',
  '$svc.Connect()',
  '$folder = $svc.GetFolder("\\")',
  'try {',
  '  [void]$folder.GetTask($env:MUNINN_TASK_NAME)',
  '  $folder.DeleteTask($env:MUNINN_TASK_NAME, 0)',
  '  Write-Output "DELETED"',
  '} catch {',
  '  Write-Output "MISSING"',
  '}',
].join('; ');

function systemBinary(parts) {
  const roots = [process.env.SystemRoot, process.env.windir, 'C:\\Windows'];
  const seen = new Set();
  for (const root of roots) {
    if (typeof root !== 'string' || root === '' || seen.has(root)) continue;
    seen.add(root);
    const candidate = path.join(root, ...parts);
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      /* try next */
    }
  }
  return null;
}

export function createDaemonController({
  platform = process.platform,
  profileName = process.env.DSH_PROFILE || 'desktop',
  port = 9072,
  dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh'),
  runner,
} = {}) {
  let cachedStatus = null;
  let cachedAt = 0;

  const execCmd =
    typeof runner === 'function'
      ? runner
      : (bin, args, extraEnv = {}) =>
          spawnSync(bin, args, {
            encoding: 'utf8',
            windowsHide: true,
            timeout: 12_000,
            env: { ...process.env, ...extraEnv },
          });

  function resolvePsBin() {
    if (typeof runner === 'function') return 'powershell.exe';
    return systemBinary(['System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe']);
  }

  function queryStatus(force = false) {
    if (platform !== 'win32') {
      return {
        supported: false,
        enabled: false,
        running: false,
        taskName: TASK_NAME,
        reason: '开机自启动目前仅支持 Windows 任务计划程序',
      };
    }

    const now = Date.now();
    if (!force && cachedStatus && now - cachedAt < CACHE_TTL_MS) {
      return cachedStatus;
    }

    const psBin = resolvePsBin();
    if (!psBin) {
      return {
        supported: false,
        enabled: false,
        running: false,
        taskName: TASK_NAME,
        reason: '未找到 System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      };
    }

    const res = execCmd(
      psBin,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_QUERY_SCRIPT],
      { MUNINN_TASK_NAME: TASK_NAME },
    );
    const out = String(res?.stdout || '').trim();
    const stateMatch = /STATE:(\d+)/.exec(out);
    const stateCode = stateMatch ? Number(stateMatch[1]) : 0;
    const queryOk = Boolean(res && res.status === 0 && (stateMatch || out.includes('MISSING')));
    // Task Scheduler TASK_STATE: 1=Disabled, 2=Queued, 3=Ready, 4=Running
    const enabled = queryOk && stateCode >= 2;
    const running = queryOk && stateCode === 4;

    cachedStatus = {
      supported: true,
      enabled,
      running,
      exists: queryOk && Boolean(stateMatch),
      queryOk,
      taskName: TASK_NAME,
      profileName,
      port,
    };
    cachedAt = now;
    return cachedStatus;
  }

  function setAutoStart(enabled) {
    if (platform !== 'win32') {
      return { ok: false, error: '开机自启动目前仅支持 Windows 任务计划程序', daemon: queryStatus(true) };
    }

    const psBin = resolvePsBin();
    if (!psBin) {
      return { ok: false, error: '未找到 System32\\WindowsPowerShell\\v1.0\\powershell.exe', daemon: queryStatus(true) };
    }

    const want = Boolean(enabled);
    if (!want) {
      const res = execCmd(
        psBin,
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_DELETE_SCRIPT],
        { MUNINN_TASK_NAME: TASK_NAME },
      );
      const out = String(res?.stdout || '').trim();
      const status = queryStatus(true);
      const deleteOk = Boolean(res && res.status === 0 && (out.includes('DELETED') || out.includes('MISSING')));
      if (!deleteOk || !status.queryOk || status.exists) {
        return {
          ok: false,
          error: String(res?.stderr || res?.stdout || '移除开机自启任务失败').trim(),
          daemon: status,
        };
      }
      return { ok: true, enabled: false, daemon: status };
    }

    if (typeof runner !== 'function' && !fs.existsSync(DAEMON_SCRIPT)) {
      return { ok: false, error: `找不到守护脚本：${DAEMON_SCRIPT}`, daemon: queryStatus(true) };
    }

    const safeProfile = String(profileName || 'desktop').replace(/[^A-Za-z0-9_.-]/g, '') || 'desktop';
    const safePort = Number.isFinite(Number(port)) && Number(port) > 0 && Number(port) < 65536 ? Math.round(Number(port)) : 9072;

    const wscriptBin = typeof runner === 'function' ? '' : systemBinary(['System32', 'wscript.exe']) || '';
    const res = execCmd(
      psBin,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_REGISTER_SCRIPT],
      {
        MUNINN_TASK_NAME: TASK_NAME,
        MUNINN_DAEMON_SCRIPT: DAEMON_SCRIPT,
        MUNINN_LAUNCHER_VBS: LAUNCHER_VBS,
        MUNINN_WSCRIPT_BIN: wscriptBin,
        MUNINN_PROFILE: safeProfile,
        MUNINN_PORT: String(safePort),
        MUNINN_DSH_HOME: String(dshHome || ''),
        MUNINN_PS_BIN: psBin,
      },
    );
    const status = queryStatus(true);
    if (!res || res.status !== 0 || !status.enabled) {
      return {
        ok: false,
        error: String(res?.stderr || res?.stdout || '注册开机自启任务失败').trim(),
        daemon: status,
      };
    }
    return { ok: true, enabled: true, daemon: status };
  }

  return {
    getStatus: () => queryStatus(false),
    refreshStatus: () => queryStatus(true),
    setAutoStart,
    taskName: TASK_NAME,
  };
}
