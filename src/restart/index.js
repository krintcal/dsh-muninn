/**
 * src/restart/index.js — 顶栏重启助手后端（合并优化自 dsh-topbar-restart）。
 *
 * 完整保留经本机实测验证的 Windows 桌面端安全重启机制：
 *   - 通过 WMI (`Win32_Process.Create`, `ShowWindow=0`) 拉起脱离进程树的 `relaunch-helper.cjs`；
 *   - 仅使用系统绝对路径二进制（避免受损 PATH 导致 ENOENT）；
 *   - UTF-8 sidecar `config.json` 携带含中文路径与必要 `DSH_*` 环境变量；
 *   - `BOOT_TOKEN` 标识当前宿主进程，供前端重启后精准探活自动重载；
 *   - 复用 `%DSH_HOME%\restart-helper\ui-prefs.json`（平滑继承原有「免二次确认」偏好）；
 *   - 挂载于 `/api/dsh-memory-notes/restart/*`，与旧插件路由零冲突，并接入 loopback/sameOrigin 安全校验。
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLoopbackRequest } from '../web.js';

const ROUTE = '/api/dsh-memory-notes/restart';
const DESKTOP_PORT = 19387;
const HELPER_SCRIPT = fileURLToPath(new URL('./relaunch-helper.cjs', import.meta.url));
const HELPER_CONFIG = 'config.json';
const PREFS_FILE = 'ui-prefs.json';
const PREFS_MAX_BYTES = 2048;
const BOOT_TOKEN = randomUUID();

function servingPort(req) {
  const header = req?.headers?.host;
  if (typeof header !== 'string') return DESKTOP_PORT;
  const tail = header.includes(':') ? header.slice(header.lastIndexOf(':') + 1) : '';
  const port = Number.parseInt(tail, 10);
  return Number.isFinite(port) && port > 0 && port < 65536 ? port : DESKTOP_PORT;
}

function sendJson(res, status, value) {
  try {
    const body = Buffer.from(JSON.stringify(value), 'utf8');
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': String(body.byteLength),
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    try {
      res.end();
    } catch {
      /* socket already closed */
    }
  }
}

function sameOrigin(origin, host) {
  if (typeof origin !== 'string' || origin === '') return false;
  if (typeof host !== 'string' || host === '') return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return parsed.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

function findNodeBinary(dir, depth) {
  if (depth < 0) return null;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.toLowerCase() === 'node.exe') {
      return join(dir, entry.name);
    }
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const found = findNodeBinary(join(dir, entry.name), depth - 1);
    if (found !== null) return found;
  }
  return null;
}

function systemBinary(parts) {
  const roots = [process.env.SystemRoot, process.env.windir, 'C:\\Windows'];
  const seen = new Set();
  for (const root of roots) {
    if (typeof root !== 'string' || root === '' || seen.has(root)) continue;
    seen.add(root);
    const candidate = join(root, ...parts);
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      /* try next */
    }
  }
  return null;
}

function resolveNode() {
  const exeDir = dirname(process.execPath);
  if (process.platform === 'darwin') {
    // macOS bundle layout: Contents/MacOS/<App> -> Contents/Resources/runtime/...
    // Use the real bundled Node binary (plain node, not the Electron executable,
    // which would need ELECTRON_RUN_AS_NODE and would not survive the app quit).
    const candidates = [
      join(exeDir, '..', 'Resources', 'runtime', 'primary-runtime', 'dependencies', 'node', 'bin', 'node'),
      join(exeDir, '..', 'Resources', 'runtime', 'bin', 'node'),
    ];
    for (const candidate of candidates) {
      try {
        if (statSync(candidate).isFile()) return candidate;
      } catch {
        /* try next candidate */
      }
    }
    return null;
  }
  const explicit = join(
    exeDir, 'resources', 'runtime', 'primary-runtime', 'dependencies', 'node', 'bin', 'node.exe',
  );
  try {
    if (statSync(explicit).isFile()) return explicit;
  } catch {
    /* fallback search */
  }
  return findNodeBinary(join(exeDir, 'resources', 'runtime'), 6);
}

function helperDir() {
  const home = process.env.DSH_HOME;
  if (typeof home === 'string' && home !== '') return join(home, 'restart-helper');
  return join(tmpdir(), 'dsh-restart-helper');
}

async function readPrefs() {
  try {
    const text = await readFile(join(helperDir(), PREFS_FILE), 'utf8');
    const value = JSON.parse(text);
    return { skipConfirm: value?.skipConfirm === true };
  } catch {
    return { skipConfirm: false };
  }
}

async function writePrefs(skipConfirm) {
  const dir = helperDir();
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, PREFS_FILE), JSON.stringify({ skipConfirm }, null, 2) + '\n', 'utf8');
}

function resolveTarget() {
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    return { ok: false, reason: '顶栏重启目前仅支持 Windows 与 macOS 桌面版 DSH。' };
  }
  const appPid = process.ppid;
  const exePath = process.execPath;
  if (typeof appPid !== 'number' || appPid <= 1) {
    return { ok: false, reason: '无法读取父进程 PID。' };
  }
  if (typeof exePath !== 'string' || exePath === '') {
    return { ok: false, reason: '当前进程不是由桌面应用启动。' };
  }
  let appBundle;
  if (process.platform === 'darwin') {
    // The Desktop Host is a child of the Electron main process and runs under
    // the app bundle's executable, e.g. /Applications/DSH.app/Contents/MacOS/DSH.
    const match = /^(.*?\.app)(?:\/|$)/.exec(exePath);
    if (match === null) {
      return { ok: false, reason: '当前进程不是由 macOS 桌面应用启动。' };
    }
    appBundle = match[1];
  } else if (extname(exePath).toLowerCase() !== '.exe') {
    return { ok: false, reason: '当前进程不是由桌面应用启动。' };
  }
  if (process.connected !== true || typeof process.send !== 'function') {
    return { ok: false, reason: '当前不是桌面版 DSH（无 Electron IPC 通道）。' };
  }
  return {
    ok: true,
    appPid,
    exePath,
    appBundle: appBundle ?? null,
    appName: basename(exePath),
    workingDir: process.cwd() === '' ? dirname(exePath) : process.cwd(),
  };
}

async function startHelper(target, dryRun = false, port = DESKTOP_PORT) {
  const node = resolveNode();
  if (node === null) {
    return { helperPid: null, error: '找不到 DSH 自带的 node.exe，无法启动重启助手' };
  }

  const dir = helperDir();
  mkdirSync(dir, { recursive: true });

  const env = {};
  for (const key of ['DSH_HOME', 'DSH_PROFILE', 'DSH_PROFILE_DIR']) {
    const value = process.env[key];
    if (typeof value === 'string' && value !== '') env[key] = value;
  }

  const configPath = join(dir, HELPER_CONFIG);
  writeFileSync(configPath, JSON.stringify({
    appPid: target.appPid,
    hostPid: process.pid,
    exePath: target.exePath,
    appBundle: target.appBundle ?? null,
    platform: process.platform,
    port,
    workingDir: target.workingDir ?? null,
    env,
    dryRun,
    requestedAt: new Date().toISOString(),
  }, null, 2), 'utf8');

  if (process.platform === 'darwin') {
    // macOS has no WMI/taskkill. Spawn the helper as a detached session leader
    // with the bundled Node binary; it survives Electron quitting and relaunches
    // the .app bundle through /usr/bin/open.
    const launched = await new Promise((resolve) => {
      let child;
      try {
        child = spawn(node, [HELPER_SCRIPT, configPath], { detached: true, stdio: 'ignore' });
      } catch (error) {
        resolve({ pid: null, error: `无法启动重启助手：${String(error?.code ?? error?.message ?? error)}` });
        return;
      }
      let settled = false;
      const settle = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      child.once('error', (error) => {
        settle({ pid: null, error: `无法启动重启助手：${String(error?.code ?? error?.message ?? error)}` });
      });
      child.once('spawn', () => {
        const pid = child.pid ?? null;
        try {
          child.unref();
        } catch {
          /* the helper is already running */
        }
        settle(pid !== null && pid > 0 ? { pid } : { pid: null, error: '重启助手未返回进程号' });
      });
    });
    return {
      helperPid: launched.pid,
      error: launched.error,
      dir,
      logPath: join(dir, 'relaunch.log'),
      node,
    };
  }

  const commandLine = `"${node}" "${HELPER_SCRIPT}" "${configPath}"`;
  const psCommand = 'Invoke-CimMethod -ClassName Win32_Process -MethodName Create '
    + '-Arguments @{ '
    + `CommandLine = '${commandLine.replace(/'/g, "''")}'; `
    + 'ProcessStartupInformation = ([ciminstance]::new((Get-CimClass -ClassName Win32_ProcessStartup)) | '
    + 'ForEach-Object { $_.ShowWindow = 0; $_ }) '
    + '} | Select-Object -ExpandProperty ProcessId';

  const shell = systemBinary(['System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe']);
  if (shell === null) {
    return {
      helperPid: null,
      error: '找不到 powershell.exe（System32\\WindowsPowerShell\\v1.0），无法通过 WMI 创建重启助手',
      dir,
      logPath: join(dir, 'relaunch.log'),
      node,
    };
  }

  const created = await new Promise((resolve) => {
    const child = spawn(shell, [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psCommand,
    ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (chunk) => { out += String(chunk); });
    child.stderr.on('data', (chunk) => { err += String(chunk); });
    child.on('error', (error) => {
      resolve({ pid: null, error: `${shell} 启动失败：${String(error.code ?? error.message)}` });
    });
    child.on('close', (code) => {
      const pid = Number.parseInt(out.trim(), 10);
      if (Number.isFinite(pid) && pid > 0) resolve({ pid });
      else {
        const detail = err.trim() || out.trim() || '(没有输出)';
        resolve({ pid: null, error: `WMI 未返回进程号（退出码 ${String(code)}）：${detail}` });
      }
    });
  });

  return {
    helperPid: created.pid,
    error: created.error,
    dir,
    logPath: join(dir, 'relaunch.log'),
    node,
  };
}

export function helperDeathVerdict(state) {
  if (state.alive) return null;
  if (!state.restarting) return null;
  return '重启助手提前退出了（DSH 未关闭）。请查看重启日志。';
}

export function registerTopbarRestart(ctx) {
  if (typeof ctx?.inject !== 'function') return;

  ctx.inject(['webServer', 'connection'], (webCtx) => {
    try {
      const server = webCtx.webServer ?? webCtx.get?.('webServer');
      if (!server || typeof server.register !== 'function') return;
      const connection = webCtx.connection ?? webCtx.get?.('connection');

      const authorize = (req, res) => {
        if (!isLoopbackRequest(req)) {
          sendJson(res, 403, { ok: false, error: '仅允许本机回环访问重启接口。' });
          return true;
        }
        if (typeof connection?.requestRejection !== 'function') return false;
        const rejection = connection.requestRejection(req);
        if (rejection === undefined) return false;
        res.statusCode = rejection;
        res.setHeader('cache-control', 'no-store');
        res.end();
        return true;
      };

      let restarting = false;
      let restartFailed = null;
      let helperWatch = null;

      const watchHelper = (pid) => {
        if (helperWatch !== null) clearInterval(helperWatch);
        helperWatch = setInterval(() => {
          let alive = true;
          try {
            process.kill(pid, 0);
          } catch (error) {
            alive = error.code === 'EPERM';
          }
          const verdict = helperDeathVerdict({ alive, restarting });
          if (verdict === null) {
            if (!alive) {
              clearInterval(helperWatch);
              helperWatch = null;
            }
            return;
          }
          clearInterval(helperWatch);
          helperWatch = null;
          restarting = false;
          restartFailed = verdict;
        }, 500);
        if (typeof helperWatch.unref === 'function') helperWatch.unref();
      };

      const describe = (req) => {
        const target = resolveTarget();
        const node = resolveNode();
        return {
          token: BOOT_TOKEN,
          pid: process.pid,
          restarting,
          restartFailed,
          available: target.ok && node !== null,
          reason: target.ok
            ? (node === null
              ? (process.platform === 'darwin'
                ? '找不到 DSH 自带的 Node 运行时，重启助手无法运行。'
                : '找不到 DSH 自带的 node.exe，重启助手无法运行。')
              : null)
            : target.reason,
          appPid: target.ok ? target.appPid : null,
          appName: target.ok ? target.appName : null,
          port: servingPort(req),
          platform: process.platform,
        };
      };

      const mount = () => {
        const disposers = [];
        disposers.push(server.register({
          kind: 'exact',
          path: `${ROUTE}/info`,
          handler: (req, res) => {
            if (authorize(req, res)) return;
            sendJson(res, 200, describe(req));
          },
        }));

        disposers.push(server.register({
          kind: 'exact',
          path: `${ROUTE}/trigger`,
          handler: (req, res) => {
            if (authorize(req, res)) return;
            if (req.method !== 'POST') {
              sendJson(res, 405, { ok: false, error: '仅接受 POST 请求。' });
              return;
            }
            const origin = req.headers?.origin;
            if (origin !== undefined && !sameOrigin(origin, req.headers?.host)) {
              sendJson(res, 403, { ok: false, error: '拒绝跨源触发重启。' });
              return;
            }
            const target = resolveTarget();
            if (!target.ok) {
              sendJson(res, 409, { ok: false, error: target.reason });
              return;
            }
            const dryRun = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('dryRun') === '1';
            if (!dryRun) {
              if (restarting) {
                sendJson(res, 409, { ok: false, error: '已有重启正在进行中。' });
                return;
              }
              restarting = true;
              restartFailed = null;
            }
            void (async () => {
              const started = await startHelper(target, dryRun, servingPort(req));
              if (started.helperPid === null) {
                if (!dryRun) {
                  restarting = false;
                  restartFailed = String(started.error);
                }
                sendJson(res, 500, { ok: false, error: `启动重启助手失败：${String(started.error)}。DSH 未被关闭。` });
                return;
              }
              if (!dryRun) watchHelper(started.helperPid);
              sendJson(res, 200, {
                ok: true,
                dryRun,
                helperPid: started.helperPid,
                logPath: started.logPath,
                token: BOOT_TOKEN,
              });
            })().catch((error) => {
              if (!dryRun) restarting = false;
              if (!res.headersSent) {
                sendJson(res, 500, { ok: false, error: `重启失败：${String(error)}。DSH 未被关闭。` });
              } else {
                res.end();
              }
            });
          },
        }));

        disposers.push(server.register({
          kind: 'exact',
          path: `${ROUTE}/prefs`,
          handler: async (req, res) => {
            if (authorize(req, res)) return;
            if (req.method === 'GET') {
              sendJson(res, 200, await readPrefs());
              return;
            }
            if (req.method !== 'POST') {
              sendJson(res, 405, { ok: false, error: '仅接受 GET 或 POST 请求。' });
              return;
            }
            const contentType = typeof req.headers?.['content-type'] === 'string' ? req.headers['content-type'] : '';
            if (contentType.split(';')[0].trim().toLowerCase() !== 'application/json') {
              sendJson(res, 415, { ok: false, error: '需要 application/json。' });
              return;
            }
            const origin = req.headers?.origin;
            if (origin !== undefined && !sameOrigin(origin, req.headers?.host)) {
              sendJson(res, 403, { ok: false, error: '拒绝跨源写入偏好。' });
              return;
            }
            let size = 0;
            const chunks = [];
            try {
              for await (const chunk of req) {
                size += chunk.length;
                if (size > PREFS_MAX_BYTES) {
                  sendJson(res, 413, { ok: false, error: '偏好内容超过 2 KB。' });
                  return;
                }
                chunks.push(chunk);
              }
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (!parsed || typeof parsed !== 'object' || typeof parsed.skipConfirm !== 'boolean') {
                sendJson(res, 400, { ok: false, error: '需要 { skipConfirm: boolean }。' });
                return;
              }
              await writePrefs(parsed.skipConfirm);
              sendJson(res, 200, { ok: true, skipConfirm: parsed.skipConfirm });
            } catch {
              sendJson(res, 400, { ok: false, error: '偏好内容解析失败。' });
            }
          },
        }));

        return () => {
          if (helperWatch !== null) {
            clearInterval(helperWatch);
            helperWatch = null;
          }
          for (const d of disposers.splice(0)) {
            try {
              d?.();
            } catch {
              /* ignore */
            }
          }
        };
      };

      if (typeof webCtx.effect === 'function') {
        webCtx.effect(mount, 'dsh-memory-notes: topbar restart routes');
      } else {
        mount();
      }
    } catch {
      /* CLI 宿主无 webServer 时静默跳过 */
    }
  });
}
