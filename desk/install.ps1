# TypingFriends installer
# Usage (PowerShell):  irm https://binder-games.vercel.app/desk/install.ps1 | iex
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$name = "$([regex]::Unescape('\ud0c0\uc790\uce58\ub294')) $([regex]::Unescape('\uce5c\uad6c\ub4e4'))"
$dir  = Join-Path $env:LOCALAPPDATA 'Programs\TypingFriends'
$exe  = Join-Path $dir 'TypingFriends.exe'
$url  = 'https://binder-games.vercel.app/desk/TypingFriends.exe'

Write-Host "$name $([regex]::Unescape('\uc124\uce58')) $([regex]::Unescape('\uc911'))..." -ForegroundColor Cyan
Get-Process TypingFriends -ErrorAction SilentlyContinue | Stop-Process -Force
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
Write-Host "$([regex]::Unescape('\uc124\uce58')) $([regex]::Unescape('\uc644\ub8cc'))! $([regex]::Unescape('\ubc14\ud0d5\ud654\uba74\uc758')) '$name' $([regex]::Unescape('\uc544\uc774\ucf58\uc73c\ub85c')) $([regex]::Unescape('\uc2e4\ud589\ud560')) $([regex]::Unescape('\uc218')) $([regex]::Unescape('\uc788\uc5b4\uc694'))." -ForegroundColor Green
