Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

$rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(34, 211, 238),
    [System.Drawing.Color]::FromArgb(139, 92, 246),
    45
)
$g.FillRectangle($bg, $rect)

$dark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(11, 11, 16))
$g.FillEllipse($dark, 112, 112, 800, 800)

$ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(46, 255, 255, 255), 3)
foreach ($r in 160, 205, 250, 295, 340) {
    $g.DrawEllipse($ringPen, 512 - $r, 512 - $r, $r * 2, $r * 2)
}

$labelRect = New-Object System.Drawing.Rectangle(362, 362, 300, 300)
$label = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $labelRect,
    [System.Drawing.Color]::FromArgb(34, 211, 238),
    [System.Drawing.Color]::FromArgb(139, 92, 246),
    45
)
$g.FillEllipse($label, $labelRect)

$font = New-Object System.Drawing.Font("Segoe UI", 200, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$textRect = New-Object System.Drawing.RectangleF(362, 362, 300, 300)
$g.DrawString("A", $font, [System.Drawing.Brushes]::White, $textRect, $sf)

$outDir = Join-Path $PSScriptRoot '..\assets'
New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$bmp.Save((Join-Path $outDir 'app-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Host "Icon created at assets/app-icon.png"
