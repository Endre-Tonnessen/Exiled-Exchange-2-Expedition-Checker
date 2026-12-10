# One-off cross-check for imported PNG fixtures: decode a PNG with System.Drawing
# (an independent implementation) and write every pixel's RGB as hex, one row of
# pixels per line, to stdout. Compare that with specs/support/png.ts `decodePng`
# to prove the home-grown decoder reads third-party captures correctly. Kept so
# a re-import of other PNGs can be checked the same way.
#
#   powershell -File verify-png-decode.ps1 -Path ..\images\external\x\a.png > a.hex
#
# Output: "<width> <height>" first, then <height> lines of <width> * 6 hex digits
# (RRGGBB per pixel). Alpha is ignored (decodePng's RGB is compared, not alpha).
param([Parameter(Mandatory = $true)][string]$Path)

Add-Type -AssemblyName System.Drawing
$full = (Resolve-Path -LiteralPath $Path).Path
$img = [System.Drawing.Bitmap]::FromFile($full)
try {
  $w = $img.Width
  $h = $img.Height
  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  # Force 32bpp ARGB so palette/16-bit/odd formats all come out as plain BGRA bytes.
  $data = $img.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    $stride = $data.Stride
    $bytes = New-Object byte[] ($stride * $h)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
  } finally {
    $img.UnlockBits($data)
  }
  $out = [System.Console]::Out
  $out.WriteLine("$w $h")
  $sb = New-Object System.Text.StringBuilder ($w * 6)
  for ($y = 0; $y -lt $h; $y++) {
    [void]$sb.Clear()
    $o = $y * $stride
    for ($x = 0; $x -lt $w; $x++) {
      $i = $o + $x * 4
      # BGRA in memory -> RRGGBB
      [void]$sb.Append($bytes[$i + 2].ToString("x2")).Append($bytes[$i + 1].ToString("x2")).Append($bytes[$i].ToString("x2"))
    }
    $out.WriteLine($sb.ToString())
  }
} finally {
  $img.Dispose()
}
