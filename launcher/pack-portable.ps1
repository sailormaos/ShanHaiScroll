param(
  [string]$OutRoot = (Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'),
  [switch]$NoZip,
  [switch]$NoBundleNode
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pkg = Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$version = if ($pkg.version) { $pkg.version } else { '1.0.0' }

# 1. Build launcher exe (compile directly into bundle if root exe is currently running)
$exePath = Join-Path $root '山海诡卷.exe'
$builtExeSource = $exePath
try {
  & (Join-Path $PSScriptRoot 'build-launcher.ps1') -OutExe $exePath
} catch {
  Write-Warning '根目录 山海诡卷.exe 正在运行中，改为直接编译新副本到便携包目录…'
  $builtExeSource = Join-Path $OutRoot '_temp_launcher.exe'
  & (Join-Path $PSScriptRoot 'build-launcher.ps1') -OutExe $builtExeSource
}

# 2. Prepare clean portable directory (never includes private .shanhai / API keys / backups)
$bundleName = "山海诡卷-便携版-v$version"
$bundleDir = Join-Path $OutRoot $bundleName
if (Test-Path $bundleDir) {
  Remove-Item -Path $bundleDir -Recurse -Force
}
New-Item -ItemType Directory -Path $bundleDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $bundleDir 'assets') -Force | Out-Null

$appFiles = @(
  '山海诡卷.exe',
  'package.json',
  'server.mjs',
  'index.html',
  'style.css',
  'app.js',
  'views.js',
  'data.js',
  'ui.js',
  'maps.js',
  'forms.js',
  'stories.js',
  'model-settings.js',
  'chapter-elements.js',
  'world-guide.js',
  'avatar-store.js',
  'mcp-presets.js',
  'character-minds.js',
  'voice-butler.js',
  'book-market.js',
  'deai-engine.js',
  'export-center.js',
  'memory-recall.js'
)

foreach ($f in $appFiles) {
  $src = if ($f -eq '山海诡卷.exe') { $builtExeSource } else { Join-Path $root $f }
  if (-not (Test-Path $src)) {
    throw "缺少核心文件：$src"
  }
  Copy-Item -Path $src -Destination (Join-Path $bundleDir $f) -Force
}
if ($builtExeSource -ne $exePath -and (Test-Path $builtExeSource)) {
  Remove-Item -Path $builtExeSource -Force -ErrorAction SilentlyContinue
}

$assetFiles = @(
  'assets\mark.svg',
  'assets\shanhai.ico',
  'assets\terrain.webp',
  'assets\cover.webp',
  'assets\relationship-landscape.webp'
)
foreach ($af in $assetFiles) {
  $src = Join-Path $root $af
  if (Test-Path $src) {
    Copy-Item -Path $src -Destination (Join-Path $bundleDir $af) -Force
  }
}

# 3. Bundle portable Node.js runtime so recipients need ZERO installation
$bundledNode = $false
if (-not $NoBundleNode) {
  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if ($nodeCmd -and (Test-Path $nodeCmd.Source)) {
    $runtimeDir = Join-Path $bundleDir 'runtime'
    New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null
    Copy-Item -Path $nodeCmd.Source -Destination (Join-Path $runtimeDir 'node.exe') -Force
    $bundledNode = $true
    Write-Host ("Bundled Node.js runtime: {0}" -f $nodeCmd.Source)
  } else {
    Write-Warning '未找到本机 node.exe，便携包将依赖目标机器已安装的 Node.js 20+。'
  }
}

# 4. Write UTF-8 BOM 使用说明.txt
$readmeText = @"
============================================================
  山海诡卷 · 本地 AI 长篇小说创作工作台 (v$version 绿色便携版)
============================================================

【一、开箱即用（免命令行黑框）】
1. 解压本文件夹到任意非中文乱码路径（推荐放在 D:\ShanHaiScroll 等常用目录）。
2. 直接双击运行「山海诡卷.exe」：
   - 全程无命令行黑框，内置 Node.js 运行时，无需额外安装任何依赖；
   - 自动启动本地创作服务，并在系统右下角显示「山海诡卷」托盘图标；
   - 自动弹出独立桌面应用窗口（如未安装 Edge/Chrome 则自动用默认浏览器打开）。

【二、系统托盘右键功能】
双击右下角托盘图标：随时重新打开创作台窗口
右键托盘图标支持：
  - 打开山海诡卷（桌面窗口 / 默认浏览器）
  - 复制访问地址（默认 http://127.0.0.1:4173/，端口被占时自动顺延）
  - 重启本地服务
  - 打开数据与备份目录（.shanhai 文件夹）
  - 查看运行日志（排查问题用）
  - 开机静默自启（可选）
  - 退出并关闭服务（自动安全落盘并关闭托管的本地 Ollama）

【三、AI 模型配置】
首次打开工作台后，点击右上角「模型设置」即可配置：
  - 云端模型：支持 DeepSeek / 火山方舟（豆包）/ OpenAI / 任意 OpenAI 兼容接口
  - 本地离线模型：支持 Ollama（推荐 16GB 显存运行 gemma4:26b / qwen2.5 等）

【四、数据安全与换电脑迁移】
- 你的全部书籍、大纲、正文、角色头像、自动备份均保存在本目录的「.shanhai」文件夹中；
- 本便携包不含任何他人隐私数据或 API Key；
- 换电脑或备份整库时，直接复制整个文件夹（或仅复制「.shanhai」文件夹）即可完整迁移。

【五、高级启动参数（可选）】
  山海诡卷.exe --port=4200       指定监听端口
  山海诡卷.exe --mode=browser    使用默认浏览器标签页打开
  山海诡卷.exe --no-browser      仅在系统托盘静默启动服务
"@

$utf8Bom = New-Object System.Text.UTF8Encoding($true)
[System.IO.File]::WriteAllText((Join-Path $bundleDir '使用说明.txt'), $readmeText, $utf8Bom)

# 5. Create distributable .zip
$zipPath = Join-Path $OutRoot ($bundleName + '.zip')
if (-not $NoZip) {
  if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory($bundleDir, $zipPath, [System.IO.Compression.CompressionLevel]::Optimal, $true)
  $zipInfo = Get-Item $zipPath
  Write-Host ("Created portable archive: {0} ({1:N1} MB)" -f $zipInfo.FullName, ($zipInfo.Length / 1MB))
}

$dirFiles = Get-ChildItem -Path $bundleDir -Recurse -File
$totalMb = (($dirFiles | Measure-Object -Property Length -Sum).Sum / 1MB)
Write-Host ("Portable directory ready: {0} ({1} files, {2:N1} MB, bundledNode={3})" -f $bundleDir, $dirFiles.Count, $totalMb, $bundledNode)
