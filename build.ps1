param()

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $root "src"
$dist = Join-Path $root "dist"

function Publish-BrowserBuild {
  param(
    [string]$BrowserName
  )

  $target = Join-Path $dist $BrowserName
  $manifestTemplate = Join-Path $src ("manifest." + $BrowserName + ".json")

  New-Item -ItemType Directory -Path $dist -Force | Out-Null
  Remove-Item -Path $target -Recurse -Force -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $target -Force | Out-Null

  Get-ChildItem -Path $src -Force |
    Where-Object { $_.Name -notin @("manifest.chrome.json", "manifest.firefox.json") } |
    Copy-Item -Destination $target -Recurse -Force

  Copy-Item -Path $manifestTemplate -Destination (Join-Path $target "manifest.json") -Force
  Remove-Item -Path (Join-Path $target "manifest.chrome.json") -Force -ErrorAction SilentlyContinue
  Remove-Item -Path (Join-Path $target "manifest.firefox.json") -Force -ErrorAction SilentlyContinue
}

Publish-BrowserBuild -BrowserName "chrome"
Publish-BrowserBuild -BrowserName "firefox"

Write-Host "Built Chrome extension at $dist\\chrome"
Write-Host "Built Firefox extension at $dist\\firefox"
