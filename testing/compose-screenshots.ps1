Add-Type -AssemblyName System.Drawing

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$files = @(
  (Join-Path $dir "escrutinio-demo-a.png"),
  (Join-Path $dir "escrutinio-demo-b.png")
)

function Get-PixelData([System.Drawing.Bitmap]$bmp) {
  $rect = New-Object System.Drawing.Rectangle 0, 0, $bmp.Width, $bmp.Height
  $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($data.Stride * $data.Height)
  [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  return [pscustomobject]@{ Bytes = $bytes; Stride = $data.Stride; Data = $data }
}

function Get-Background([System.Drawing.Bitmap]$bmp, $pixels) {
  $i = (5 * $pixels.Stride) + (5 * 4)
  return [pscustomobject]@{
    R = $pixels.Bytes[$i]
    G = $pixels.Bytes[$i + 1]
    B = $pixels.Bytes[$i + 2]
  }
}

function Get-ContentHeight([System.Drawing.Bitmap]$bmp, $pixels, $bg) {
  for ($y = $bmp.Height - 1; $y -ge 0; $y--) {
    $row = $y * $pixels.Stride
    $diff = 0
    for ($x = 0; $x -lt $bmp.Width; $x += 4) {
      $i = $row + ($x * 4)
      if ([Math]::Abs($pixels.Bytes[$i] - $bg.R) -gt 8 -or
          [Math]::Abs($pixels.Bytes[$i + 1] - $bg.G) -gt 8 -or
          [Math]::Abs($pixels.Bytes[$i + 2] - $bg.B) -gt 8) {
        $diff++
        if ($diff -ge 3) { break }
      }
    }
    if ($diff -ge 3) { return [int][Math]::Min($bmp.Height, $y + 16) }
  }
  return [int]$bmp.Height
}

$images = @()
$bgColor = $null
foreach ($f in $files) {
  if (-not (Test-Path $f)) { throw "No existe $f" }
  $bmp = [System.Drawing.Bitmap]::FromFile($f)
  $pixels = Get-PixelData $bmp
  $bg = Get-Background $bmp $pixels
  if ($null -eq $bgColor) { $bgColor = $bg }
  $h = Get-ContentHeight $bmp $pixels $bg
  $bmp.UnlockBits($pixels.Data)

  $crop = $bmp.Clone((New-Object System.Drawing.Rectangle 0, 0, $bmp.Width, $h), $bmp.PixelFormat)
  $out = [System.IO.Path]::ChangeExtension($f, ".cropped.png")
  $crop.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $images += [pscustomobject]@{ Bitmap = $crop; Path = $out; Width = [int]$crop.Width; Height = [int]$crop.Height }
  $bmp.Dispose()
}

$gap = 24
$maxH = [int](($images | Measure-Object -Property Height -Maximum).Maximum)
$totalW = [int](($images | Measure-Object -Property Width -Sum).Sum + ($gap * ($images.Count - 1)))

$combined = New-Object System.Drawing.Bitmap ([int]$totalW), ([int]$maxH)
$g = [System.Drawing.Graphics]::FromImage($combined)
$g.Clear([System.Drawing.Color]::FromArgb([int]$bgColor.R, [int]$bgColor.G, [int]$bgColor.B))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

$x = 0
foreach ($img in $images) {
  $g.DrawImage($img.Bitmap, [int]$x, 0, [int]$img.Width, [int]$img.Height)
  $x += $img.Width + $gap
}
$g.Dispose()

$combinedPath = Join-Path $dir "escrutinio-demo-consistencia.png"
$combined.Save($combinedPath, [System.Drawing.Imaging.ImageFormat]::Png)
$combined.Dispose()

foreach ($img in $images) { $img.Bitmap.Dispose() }

"Combinado: $combinedPath ($totalW x $maxH)"
foreach ($img in $images) { "  $($img.Path) ($($img.Width) x $($img.Height))" }
