# Fetch OpenCV's official opencv.js into this folder, verified by SHA-256.
#
# opencv.js is not published on npm by OpenCV; the only official copy is inside
# the docs zip attached to each GitHub release. Read that zip's digest with:
#   gh api repos/opencv/opencv/releases/tags/<ver> --jq '.assets[]|select(.name|test("docs"))|.digest'
# (the value looks like "sha256:<hex>"; pass the hex part).
#
# Usage:  .\fetch-opencv.ps1 -Sha256 <hex> [-Version 4.12.0]
# Works in Windows PowerShell 5.1.
param(
  [string]$Version = "4.12.0",
  [Parameter(Mandatory = $true)][string]$Sha256
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

$Sha256 = $Sha256 -replace '^sha256:', ''
$url = "https://github.com/opencv/opencv/releases/download/$Version/opencv-$Version-docs.zip"
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("opencv-fetch-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  $zip = Join-Path $tmp "docs.zip"
  Write-Host "Downloading $url"
  Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing

  $actual = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash
  if ($actual -ne $Sha256.ToUpperInvariant()) {
    throw "SHA-256 mismatch for the docs zip: expected $Sha256, got $actual. Nothing was written."
  }

  $out = Join-Path $PSScriptRoot "opencv.js"
  $archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
  try {
    $entry = $archive.GetEntry("$Version/opencv.js")
    if (-not $entry) { throw "$Version/opencv.js not found in the zip." }
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $out, $true)
  } finally {
    $archive.Dispose()
  }

  $item = Get-Item $out
  Write-Host ("Wrote {0}: {1} bytes" -f $item.FullName, $item.Length)
  Write-Host ("SHA-256 of opencv.js: {0}" -f (Get-FileHash -Algorithm SHA256 -Path $out).Hash.ToLowerInvariant())
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
