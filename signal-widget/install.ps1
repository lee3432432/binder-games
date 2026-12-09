# Signal widget installer
# Usage (PowerShell):  irm https://binder-games.vercel.app/signal-widget/install.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$name = "$([regex]::Unescape('\uc2dc\uadf8\ub110')) $([regex]::Unescape('\uc2e4\uac80'))"
$dir  = Join-Path $env:LOCALAPPDATA 'SignalWidget'
$exe  = Join-Path $dir 'SignalWidget.exe'
$url  = 'https://binder-games.vercel.app/signal-widget/SignalWidget.exe'

Write-Host "$name $([regex]::Unescape('\uc704\uc82f')) $([regex]::Unescape('\uc124\uce58')) $([regex]::Unescape('\uc911'))..." -ForegroundColor Green
Get-Process SignalWidget -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$tmp = "$exe.download"
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing
Move-Item -Force $tmp $exe

$sh = New-Object -ComObject WScript.Shell
$lnk = $sh.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) "$name.lnk"))
$lnk.TargetPath = $exe; $lnk.WorkingDirectory = $dir; $lnk.Save()
$sm = Join-Path ([Environment]::GetFolderPath('Programs')) $name
New-Item -ItemType Directory -Force -Path $sm | Out-Null
$lnk = $sh.CreateShortcut((Join-Path $sm "$name.lnk"))
$lnk.TargetPath = $exe; $lnk.WorkingDirectory = $dir; $lnk.Save()

Start-Process $exe
Write-Host "$([regex]::Unescape('\uc124\uce58')) $([regex]::Unescape('\uc644\ub8cc'))! $([regex]::Unescape('\ud654\uba74')) $([regex]::Unescape('\uc624\ub978\ucabd')) $([regex]::Unescape('\uc544\ub798\uc5d0')) $([regex]::Unescape('\uc2e4\uac80\uc774')) $([regex]::Unescape('\ub5a0\uc694'))." -ForegroundColor Green
