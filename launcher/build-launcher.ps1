param(
  [string]$OutExe = (Join-Path (Split-Path -Parent $PSScriptRoot) '山海诡卷.exe')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$icoPath = Join-Path $root 'assets\shanhai.ico'
$srcPath = Join-Path $PSScriptRoot 'ShanHaiTray.cs'

# 1. Generate multi-resolution emerald mountain icon
& (Join-Path $PSScriptRoot 'generate-icon.ps1') -OutPath $icoPath

# 2. Locate Windows built-in .NET Framework C# compiler
$cscCandidates = @(
  'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe',
  'C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe'
)
$csc = $cscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $csc) {
  throw '未找到 Windows 内置 C# 编译器 (csc.exe)，无法编译启动器。'
}

$outDir = Split-Path -Parent $OutExe
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

Write-Host "Compiling $OutExe with $csc ..."
& $csc `
  /nologo `
  /utf8output `
  /target:winexe `
  /platform:anycpu `
  /optimize+ `
  "/win32icon:$icoPath" `
  "/out:$OutExe" `
  /r:System.dll `
  /r:System.Core.dll `
  /r:System.Drawing.dll `
  /r:System.Windows.Forms.dll `
  $srcPath

if ($LASTEXITCODE -ne 0) {
  throw "csc.exe 编译失败，退出码：$LASTEXITCODE"
}

$info = Get-Item $OutExe
Write-Host ("Built launcher: {0} ({1:N1} KB)" -f $info.FullName, ($info.Length / 1KB))
