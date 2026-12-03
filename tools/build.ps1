# Arma dist\CiudadLibre\CiudadLibre.exe a partir de Electron + el juego
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$zip = Join-Path $PSScriptRoot 'electron-dl\electron-v45.6.1-win32-x64.zip'
$ex = Join-Path $PSScriptRoot 'electron'
$dist = Join-Path $root 'dist\CiudadLibre'

if (-not (Test-Path (Join-Path $ex 'electron.exe'))) {
  Write-Host 'Extrayendo Electron...'
  Expand-Archive -Path $zip -DestinationPath $ex -Force
}

# Icono
$icon = Join-Path $root 'electron\icon.png'
if (-not (Test-Path $icon)) {
  Add-Type -AssemblyName System.Drawing
  $b = New-Object System.Drawing.Bitmap 256, 256
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear([System.Drawing.Color]::FromArgb(14, 20, 32))
  $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point 0, 256), [System.Drawing.Color]::FromArgb(255, 210, 74), [System.Drawing.Color]::FromArgb(255, 120, 20))
  $g.FillEllipse($br, 18, 18, 220, 220)
  $f = New-Object System.Drawing.Font('Segoe UI', 92, [System.Drawing.FontStyle]::Bold)
  $sf = New-Object System.Drawing.StringFormat; $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'
  $g.DrawString('CL', $f, (New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(20, 14, 0))), (New-Object System.Drawing.RectangleF 0, 6, 256, 256), $sf)
  $b.Save($icon, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
}

Write-Host 'Armando dist...'
if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item -ItemType Directory -Force $dist | Out-Null
Copy-Item (Join-Path $ex '*') $dist -Recurse
Rename-Item (Join-Path $dist 'electron.exe') 'CiudadLibre.exe'
$da = Join-Path $dist 'resources\default_app.asar'
if (Test-Path $da) { Remove-Item $da -Force }
$app = Join-Path $dist 'resources\app'
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $root 'electron\*') $app -Recurse
Copy-Item (Join-Path $root 'game') (Join-Path $app 'game') -Recurse
Write-Host "Listo: $dist\CiudadLibre.exe"
