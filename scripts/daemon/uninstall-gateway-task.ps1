<#
.SYNOPSIS
  卸载 Windows 计划任务「DSH-Muninn-Gateway」并停止后台守护。
#>
$ErrorActionPreference = "SilentlyContinue"
$taskName = "DSH-Muninn-Gateway"
Stop-ScheduledTask -TaskName $taskName
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
Write-Host "已卸载计划任务：$taskName"
