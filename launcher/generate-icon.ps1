param(
  [string]$OutPath = (Join-Path (Split-Path -Parent $PSScriptRoot) 'assets\shanhai.ico')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function New-MountainBitmap([int]$Size) {
  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  try {
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = [float]$Size / 40.0

    # Rounded square background (#183431) + border (#2f554d)
    $rx = 10.0 * $s
    $d = $rx * 2.0
    $x = 1.0 * $s
    $y = 1.0 * $s
    $w = 38.0 * $s
    $h = 38.0 * $s
    $rectPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rectPath.AddArc($x, $y, $d, $d, 180, 90)
    $rectPath.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $rectPath.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $rectPath.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $rectPath.CloseFigure()

    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 24, 52, 49))
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 47, 85, 77), [Math]::Max(1.0, 1.2 * $s))
    $g.FillPath($bgBrush, $rectPath)
    $g.DrawPath($borderPen, $rectPath)

    # Jade mountain peaks + horizon line (#7be7c9)
    $strokeWidth = [Math]::Max(1.25, 1.75 * $s)
    $jadeColor = [System.Drawing.Color]::FromArgb(255, 123, 231, 201)
    $jadePen = New-Object System.Drawing.Pen($jadeColor, $strokeWidth)
    $jadePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $jadePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $jadePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    $pts = [System.Drawing.PointF[]]@(
      (New-Object System.Drawing.PointF((7.5 * $s), (27.5 * $s))),
      (New-Object System.Drawing.PointF((17.0 * $s), (13.0 * $s))),
      (New-Object System.Drawing.PointF((22.6 * $s), (21.2 * $s))),
      (New-Object System.Drawing.PointF((26.6 * $s), (15.1 * $s))),
      (New-Object System.Drawing.PointF((32.5 * $s), (27.5 * $s)))
    )
    $g.DrawPolygon($jadePen, $pts)

    $ridge = [System.Drawing.PointF[]]@(
      (New-Object System.Drawing.PointF((13.5 * $s), (18.2 * $s))),
      (New-Object System.Drawing.PointF((17.0 * $s), (21.1 * $s))),
      (New-Object System.Drawing.PointF((19.1 * $s), (16.4 * $s)))
    )
    $g.DrawLines($jadePen, $ridge)

    $g.DrawLine($jadePen, [float](20.0 * $s), [float](30.5 * $s), [float](29.5 * $s), [float](30.5 * $s))

    # Moon dot (#7be7c9)
    $jadeBrush = New-Object System.Drawing.SolidBrush($jadeColor)
    $mr = [Math]::Max(1.2, 1.65 * $s)
    $g.FillEllipse($jadeBrush, [float](25.8 * $s - $mr), [float](10.8 * $s - $mr), [float]($mr * 2.0), [float]($mr * 2.0))

    $bgBrush.Dispose()
    $borderPen.Dispose()
    $jadePen.Dispose()
    $jadeBrush.Dispose()
    $rectPath.Dispose()
  } finally {
    $g.Dispose()
  }
  return $bmp
}

$sizes = @(16, 32, 48, 256)
$pngBlobs = @()
foreach ($sz in $sizes) {
  $bmp = New-MountainBitmap $sz
  $ms = New-Object System.IO.MemoryStream
  try {
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBlobs += ,($ms.ToArray())
  } finally {
    $ms.Dispose()
    $bmp.Dispose()
  }
}

$outDir = Split-Path -Parent $OutPath
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

$fs = [System.IO.File]::Create($OutPath)
$bw = New-Object System.IO.BinaryWriter($fs)
try {
  # ICONDIR header
  $bw.Write([UInt16]0)
  $bw.Write([UInt16]1)
  $bw.Write([UInt16]$sizes.Count)

  $offset = 6 + (16 * $sizes.Count)
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]
    $blob = $pngBlobs[$i]
    $bw.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
    $bw.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([UInt16]1)
    $bw.Write([UInt16]32)
    $bw.Write([UInt32]$blob.Length)
    $bw.Write([UInt32]$offset)
    $offset += $blob.Length
  }

  for ($i = 0; $i -lt $pngBlobs.Count; $i++) {
    $bw.Write($pngBlobs[$i])
  }
} finally {
  $bw.Dispose()
  $fs.Dispose()
}

Write-Host "Generated icon: $OutPath ($((Get-Item $OutPath).Length) bytes)"
