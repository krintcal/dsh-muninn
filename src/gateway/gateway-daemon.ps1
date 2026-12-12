<#
.SYNOPSIS
  DSH + dsh-muninn 单实例纯后台守护进程（Windows）。
  开机无窗常驻运行 `dsh web --profile <ProfileName> --no-open`，崩溃自动退避重启，
  并在启动前检测桌面端/旧守护进程，防止双进程同时读写 MEMORY.md / memory.db。
#>
param(
  [string]$ProfileName = "desktop",
  [int]$Port = 9072,
  [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME ".dsh" })
)

$ErrorActionPreference = "Stop"
$env:DSH_HOME = $DshHome
$logDir = Join-Path $DshHome "logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-DaemonLog([string]$Message) {
  $today = (Get-Date).ToString("yyyy-MM-dd")
  $stamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
  $line = "[$stamp] $Message"
  Add-Content -Path (Join-Path $logDir "gateway-$today.log") -Value $line -Encoding UTF8
}

# 1. 单实例互斥锁：防止重复拉起多个守护进程
$mutexName = "Local\dsh-muninn-gateway-$ProfileName"
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, $mutexName, [ref]$createdNew)
if (-not $createdNew) {
  Write-DaemonLog "检测到已有同 profile ($ProfileName) 的网关守护在运行，本次退出。"
  exit 0
}

function Test-DesktopGuiRunning {
  try {
    $procs = Get-CimInstance Win32_Process -Filter "Name='DeepSeek Harness.exe'" -ErrorAction SilentlyContinue
    foreach ($p in $procs) {
      if ($p.CommandLine -and ($p.CommandLine -match 'dsh-desktop-host[\\/]lib[\\/]index\.js' -or $p.CommandLine -match 'profiles[\\/]desktop')) {
        return $p.ProcessId
      }
    }
  } catch {
    /* ignore */
  }
  return $null
}

try {
  # 2. 定位 dsh CLI（提前查找，避免在桌面端退出后才发现路径缺失）

  $dshSrc = $null
  $dshCmd = Get-Command dsh -ErrorAction SilentlyContinue
  if ($dshCmd) {
    $dshSrc = $dshCmd.Source
  } else {
    $candidates = @(
      (Join-Path (Split-Path -Parent $DshHome) "DeepSeekHarness\resources\runtime\cli\bin\dsh.cmd"),
      "E:\DeepSeekHarness\resources\runtime\cli\bin\dsh.cmd",
      "D:\DeepSeekHarness\resources\runtime\cli\bin\dsh.cmd",
      "C:\DeepSeekHarness\resources\runtime\cli\bin\dsh.cmd",
      (Join-Path $env:LOCALAPPDATA "Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"),
      "C:\Program Files\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"
    )
    foreach ($c in $candidates) {
      if ($c -and (Test-Path $c)) {
        $dshSrc = $c
        break
      }
    }
  }
  if (-not $dshSrc) {
    Write-DaemonLog "未在 PATH 或 DeepSeekHarness 安装目录中找到 dsh 命令，请先确认 DSH 已安装。"
    exit 1
  }
  Write-DaemonLog "已定位 dsh CLI：$dshSrc"

  $backoff = @(3, 10, 30)
  $attempt = 0

  Write-DaemonLog "启动 DSH 纯后台网关守护：profile=$ProfileName port=$Port DSH_HOME=$DshHome"

  while ($true) {
    # 桌面端正在运行时，守护进程静默待命（不启动 dsh web，防止双 poller 抢微信消息与写锁冲突）
    $guiPid = Test-DesktopGuiRunning
    if ($guiPid) {
      Write-DaemonLog "检测到 DeepSeek Harness 桌面端运行中（PID=$guiPid），后台网关静默让位，等待桌面端关闭后自动接管…"
      while (Test-DesktopGuiRunning) {
        Start-Sleep -Seconds 5
      }
      Write-DaemonLog "桌面端已关闭，3 秒后由后台网关接管微信通道…"
      Start-Sleep -Seconds 3
    }

    $startedAt = Get-Date
    $today = $startedAt.ToString("yyyy-MM-dd")
    $outLog = Join-Path $logDir "dsh-web-$today.log"
    $errLog = Join-Path $logDir "dsh-web-$today.err.log"

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $dshExt = [System.IO.Path]::GetExtension($dshSrc).ToLowerInvariant()
    # dsh 0.2.x 中 `dsh web` 本身即选定 web profile，禁止重复传 --profile（且 desktop 仅允许 Electron 启动）
    $dshArgs = "web --port $Port --no-open"
    if ($dshExt -eq ".ps1") {
      $psi.FileName = Join-Path $PSHOME "powershell.exe"
      $psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$dshSrc`" $dshArgs"
    } elseif ($dshExt -eq ".cmd" -or $dshExt -eq ".bat") {
      $psi.FileName = if ($env:ComSpec) { $env:ComSpec } else { "C:\Windows\System32\cmd.exe" }
      $psi.Arguments = "/d /c `"`"$dshSrc`" $dshArgs`""
    } else {
      $psi.FileName = $dshSrc
      $psi.Arguments = $dshArgs
    }
    $workDir = Join-Path (Split-Path -Parent $DshHome) "work"
    $psi.WorkingDirectory = if (Test-Path $workDir) { $workDir } else { $DshHome }
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.Environment["DSH_HOME"] = $DshHome

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()
    Write-DaemonLog "dsh web 已启动（PID=$($proc.Id)，cwd=$($psi.WorkingDirectory)），控制台地址 http://127.0.0.1:$Port"

    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()
    $yieldedToDesktop = $false
    while (-not $proc.HasExited) {
      Start-Sleep -Seconds 3
      if ($proc.HasExited) { break }
      $liveGui = Test-DesktopGuiRunning
      if ($liveGui) {
        $yieldedToDesktop = $true
        Write-DaemonLog "检测到桌面端已启动（PID=$liveGui），主动停止后台 dsh web（PID=$($proc.Id)）将微信通道无缝移交桌面端。"
        try {
          & taskkill /T /F /PID $proc.Id 2>&1 | Out-Null
        } catch {
          try { $proc.Kill() } catch {}
        }
        break
      }
    }
    $proc.WaitForExit(5000) | Out-Null

    $outText = try { $stdoutTask.Result } catch { "" }
    $errText = try { $stderrTask.Result } catch { "" }
    if ($outText) { Add-Content -Path $outLog -Value $outText -Encoding UTF8 }
    if ($errText) { Add-Content -Path $errLog -Value $errText -Encoding UTF8 }

    if ($yieldedToDesktop) {
      $attempt = 0
      continue
    }

    $elapsed = ((Get-Date) - $startedAt).TotalSeconds
    Write-DaemonLog "dsh web 已退出（ExitCode=$($proc.ExitCode)，运行 $([math]::Round($elapsed, 1))s）"

    if ($elapsed -ge 60) { $attempt = 0 }
    $waitSec = $backoff[[math]::Min($attempt, $backoff.Length - 1)]
    $attempt += 1
    Write-DaemonLog "${waitSec}s 后自动重启守护…"
    Start-Sleep -Seconds $waitSec
  }
} finally {
  $mutex.ReleaseMutex() | Out-Null
  $mutex.Dispose()
}
