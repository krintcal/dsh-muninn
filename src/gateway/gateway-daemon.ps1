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

try {
  # 2. 检测桌面端是否已打开（避免双实例同时写 memories）
  $guiProc = Get-Process -Name "DeepSeek Harness" -ErrorAction SilentlyContinue
  if ($guiProc) {
    Write-DaemonLog "检测到 DeepSeek Harness 桌面端正在运行（PID=$($guiProc[0].Id)），为保护记忆库单实例一致性，跳过启动后台守护。"
    exit 0
  }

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
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.Environment["DSH_HOME"] = $DshHome

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()
    Write-DaemonLog "dsh web 已启动（PID=$($proc.Id)），控制台地址 http://127.0.0.1:$Port"

    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()
    $proc.WaitForExit()

    $outText = $stdoutTask.Result
    $errText = $stderrTask.Result
    if ($outText) { Add-Content -Path $outLog -Value $outText -Encoding UTF8 }
    if ($errText) { Add-Content -Path $errLog -Value $errText -Encoding UTF8 }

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
