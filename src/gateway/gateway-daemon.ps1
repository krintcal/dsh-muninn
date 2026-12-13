<#
.SYNOPSIS
  DSH 桌面端开机静默自启动（Windows）。
  开机登录后自动最小化启动 DeepSeek Harness 桌面端本体（共用 desktop profile 全部插件、
  记忆库、模型凭据与微信通道，不再启用独立的 web profile，彻底消除双进程冲突）。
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

function Test-DesktopGuiRunning {
  try {
    $procs = Get-CimInstance Win32_Process -Filter "Name='DeepSeek Harness.exe'" -ErrorAction SilentlyContinue
    foreach ($p in $procs) {
      if ($p.CommandLine -and ($p.CommandLine -match 'dsh-desktop-host[\\/]lib[\\/]index\.js' -or $p.CommandLine -match 'profiles[\\/]desktop' -or $p.CommandLine -match '--type=renderer')) {
        return $p.ProcessId
      }
    }
  } catch {
    # ignore
  }
  return $null
}

# 1. 单实例互斥锁：防止重复并发拉起
$mutexName = "Local\dsh-muninn-gateway-$ProfileName"
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, $mutexName, [ref]$createdNew)
if (-not $createdNew) {
  Write-DaemonLog "检测到已有开机自启引导实例在运行，本次退出。"
  exit 0
}

try {
  # 2. 若 DeepSeek Harness 桌面端已在运行，直接跳过
  $guiPid = Test-DesktopGuiRunning
  if ($guiPid) {
    Write-DaemonLog "检测到 DeepSeek Harness 桌面端已在运行（PID=$guiPid），跳过重复拉起。"
    exit 0
  }

  # 3. 定位 DeepSeek Harness.exe 桌面端本体
  $exePath = $null
  $candidates = @(
    (Join-Path (Split-Path -Parent $DshHome) "DeepSeekHarness\DeepSeek Harness.exe"),
    "E:\DeepSeekHarness\DeepSeek Harness.exe",
    "D:\DeepSeekHarness\DeepSeek Harness.exe",
    "C:\DeepSeekHarness\DeepSeek Harness.exe",
    (Join-Path $env:LOCALAPPDATA "Programs\DeepSeek Harness\DeepSeek Harness.exe"),
    "C:\Program Files\DeepSeek Harness\DeepSeek Harness.exe"
  )
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) {
      $exePath = $c
      break
    }
  }
  if (-not $exePath) {
    Write-DaemonLog "未找到 DeepSeek Harness.exe，请检查安装目录。"
    exit 1
  }

  $workDir = Join-Path (Split-Path -Parent $DshHome) "work"
  if (-not (Test-Path $workDir)) { $workDir = $DshHome }

  Write-DaemonLog "开机自动最小化启动 DeepSeek Harness 桌面端：$exePath（cwd=$workDir）"
  $proc = Start-Process -FilePath $exePath -WorkingDirectory $workDir -WindowStyle Minimized -PassThru

  # 4. Electron 启动后可能自行恢复主窗，前 20 秒内捕获主窗口句柄后立即无焦点最小化（SW_SHOWMINNOACTIVE = 7）
  try {
    Add-Type -Namespace Win32 -Name NativeWin -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool ShowWindowAsync(System.IntPtr hWnd, int nCmdShow);
'@
    $minimized = $false
    for ($i = 0; $i -lt 100; $i++) {
      Start-Sleep -Milliseconds 200
      $guiProcs = Get-Process -Name "DeepSeek Harness" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }
      if ($guiProcs) {
        foreach ($gp in $guiProcs) {
          [Win32.NativeWin]::ShowWindowAsync($gp.MainWindowHandle, 7) | Out-Null
        }
        $minimized = $true
        Write-DaemonLog "已将 DeepSeek Harness 主窗口静默最小化至后台（PID=$($guiProcs[0].Id)）。"
        break
      }
    }
    if (-not $minimized) {
      Write-DaemonLog "已拉起 DeepSeek Harness（PID=$($proc.Id)），窗口保持后台状态。"
    }
  } catch {
    Write-DaemonLog "最小化辅助调用跳过（不影响桌面端运行）：$($_.Exception.Message)"
  }
} finally {
  if ($mutex) {
    try { $mutex.ReleaseMutex() } catch {}
    $mutex.Dispose()
  }
}
