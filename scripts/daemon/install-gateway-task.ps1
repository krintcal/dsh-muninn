<#
.SYNOPSIS
  一键注册 Windows 任务计划程序「DSH-Muninn-Gateway」（当前用户登录时无窗后台自启，无需管理员权限）。
#>
param(
  [string]$ProfileName = "desktop",
  [int]$Port = 9072,
  [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME ".dsh" }),
  [switch]$StartNow
)

$ErrorActionPreference = "Stop"
$taskName = "DSH-Muninn-Gateway"
$daemonScript = Join-Path $PSScriptRoot "gateway-daemon.ps1"
if (-not (Test-Path $daemonScript)) {
  throw "找不到守护脚本：$daemonScript"
}

$argsLine = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$daemonScript`" -ProfileName `"$ProfileName`" -Port $Port -DshHome `"$DshHome`""
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $argsLine
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 3 `
  -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "DSH + dsh-muninn 纯后台微信网关与记忆守护进程" `
  -Force | Out-Null

Write-Host "已注册计划任务：$taskName（登录自动无窗启动，控制台 http://127.0.0.1:$Port）"

if ($StartNow) {
  Start-ScheduledTask -TaskName $taskName
  Write-Host "已立即触发启动 $taskName。"
}
