<#
SPDX-License-Identifier: CPAL-1.0

The contents of this file are subject to the Common Public Attribution
License Version 1.0 (the “License”); you may not use this file except in
compliance with the License. You may obtain a copy of the License at
https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
Public License Version 1.1 but Sections 14 and 15 have been added to cover
use of software over a computer network and provide for limited attribution
for the Original Developer.
In addition, Exhibit A has been modified to be consistent with Exhibit B.

Software distributed under the License is distributed on an “AS IS” basis,
WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
the specific language governing rights and limitations under the License.

The Original Code is AynAyn Lookup.
The Initial Developer of the Original Code is Zeev Belkin. All portions of
the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
Zeev Belkin. All Rights Reserved.
#>

[CmdletBinding()]
param(
  [string]$ChromeExecutable,
  [string]$ChromeKeyPath
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $root "src"
$dist = Join-Path $root "dist"

if (-not $ChromeKeyPath) {
  $ChromeKeyPath = Join-Path $dist "aynayn.pem"
}

function Get-LibraryBuildFiles {
  param([string]$Directory)

  foreach ($item in Get-ChildItem -LiteralPath $Directory -Force -ErrorAction Stop) {
    if ($item.Name -in @(".git", "node_modules")) {
      continue
    }
    if ($item.Attributes.HasFlag([System.IO.FileAttributes]::ReparsePoint)) {
      throw "Library build output contains a link: $($item.FullName)."
    }
    if ($item.PSIsContainer) {
      Get-LibraryBuildFiles -Directory $item.FullName
    }
    else {
      $item
    }
  }
}

function Import-LocalLibraryBuild {
  param([string]$Name)

  $librariesRoot = Join-Path (Split-Path -Parent $root) "libs"
  $libraryDist = Join-Path $librariesRoot "${Name}-js\dist"
  if (-not (Test-Path -LiteralPath $libraryDist -PathType Container)) {
    return
  }

  $libraryDist = (Resolve-Path -LiteralPath $libraryDist -ErrorAction Stop).ProviderPath
  $files = @(Get-LibraryBuildFiles -Directory $libraryDist)
  if ($files.Count -eq 0) {
    return
  }
  if (-not ($files | Where-Object { $_.DirectoryName -eq $libraryDist -and $_.Name -like "LICENSE*" })) {
    throw "Library build is missing its license file in $libraryDist."
  }

  $target = Join-Path $src "lex\devanagari\vendor\$Name"
  if (Test-Path -LiteralPath (Join-Path $target ".git")) {
    throw "Library import target is a Git checkout: $target."
  }

  $stage = Join-Path $root (".tmp-aynayn-library-" + [Guid]::NewGuid().ToString("N"))
  $replacement = Join-Path $stage "package"
  $previous = Join-Path $stage "previous"
  $installed = $false
  try {
    foreach ($file in $files) {
      $relativePath = $file.FullName.Substring($libraryDist.Length + 1)
      $destination = Join-Path $replacement $relativePath
      [void][System.IO.Directory]::CreateDirectory((Split-Path -Parent $destination))
      Copy-Item -LiteralPath $file.FullName -Destination $destination -Force -ErrorAction Stop
    }

    [void][System.IO.Directory]::CreateDirectory((Split-Path -Parent $target))
    if (Test-Path -LiteralPath $target) {
      [System.IO.Directory]::Move($target, $previous)
    }
    [System.IO.Directory]::Move($replacement, $target)
    $installed = $true
  }
  finally {
    if (-not $installed -and (Test-Path -LiteralPath $previous)) {
      [System.IO.Directory]::Move($previous, $target)
    }
    if (Test-Path -LiteralPath $stage -PathType Container) {
      Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction Stop
    }
  }

  Write-Host "Imported $Name from $libraryDist"
}

function Publish-BrowserBuild {
  param(
    [ValidateSet("chrome", "firefox")]
    [string]$BrowserName
  )

  $target = Join-Path $dist $BrowserName
  $manifestTemplate = Join-Path $src ("manifest." + $BrowserName + ".json")

  New-Item -ItemType Directory -Path $dist -Force | Out-Null
  if (Test-Path -LiteralPath $target) {
    $distDirectory = Get-Item -LiteralPath $dist -Force
    $buildDirectory = Get-Item -LiteralPath $target -Force
    if ($buildDirectory.Parent.FullName -ne $distDirectory.FullName -or
        (($distDirectory.Attributes -bor $buildDirectory.Attributes) -band [IO.FileAttributes]::ReparsePoint)) {
      throw "Unexpected browser build directory '$target'."
    }
    Remove-Item -LiteralPath $buildDirectory.FullName -Recurse -Force
  }
  New-Item -ItemType Directory -Path $target -Force | Out-Null

  Get-ChildItem -Path $src -Force |
    Where-Object { $_.Name -notin @("manifest.chrome.json", "manifest.firefox.json") } |
    Copy-Item -Destination $target -Recurse -Force

  Copy-Item -Path $manifestTemplate -Destination (Join-Path $target "manifest.json") -Force
  Remove-Item -Path (Join-Path $target "manifest.chrome.json") -Force -ErrorAction SilentlyContinue
  Remove-Item -Path (Join-Path $target "manifest.firefox.json") -Force -ErrorAction SilentlyContinue
}

function Resolve-ChromeExecutable {
  param(
    [string]$ConfiguredPath
  )

  if ($ConfiguredPath) {
    if (-not (Test-Path -LiteralPath $ConfiguredPath -PathType Leaf)) {
      throw "Chrome executable was not found at $ConfiguredPath."
    }

    return (Resolve-Path -LiteralPath $ConfiguredPath).Path
  }

  $candidates = @()
  foreach ($basePath in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
    if ($basePath) {
      $candidates += Join-Path $basePath "Google\\Chrome\\Application\\chrome.exe"
    }
  }

  $chrome = $candidates | Where-Object {
    Test-Path -LiteralPath $_ -PathType Leaf
  } | Select-Object -First 1

  if (-not $chrome) {
    throw "Google Chrome was not found. Install Chrome or pass -ChromeExecutable with its chrome.exe path."
  }

  return (Resolve-Path -LiteralPath $chrome).Path
}

function New-ZipPackage {
  param(
    [string]$BuildPath,
    [string]$PackagePath
  )

  Remove-Item -LiteralPath $PackagePath -Force -ErrorAction SilentlyContinue
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $packageStream = [System.IO.File]::Open(
    $PackagePath,
    [System.IO.FileMode]::CreateNew,
    [System.IO.FileAccess]::Write,
    [System.IO.FileShare]::None
  )
  $archive = [System.IO.Compression.ZipArchive]::new(
    $packageStream,
    [System.IO.Compression.ZipArchiveMode]::Create,
    $false
  )

  try {
    Get-ChildItem -LiteralPath $BuildPath -Recurse -File | ForEach-Object {
      $relativePath = $_.FullName.Substring($BuildPath.Length).TrimStart("\", "/")
      $entry = $archive.CreateEntry(
        $relativePath.Replace("\", "/"),
        [System.IO.Compression.CompressionLevel]::Optimal
      )
      $sourceStream = [System.IO.File]::OpenRead($_.FullName)
      $entryStream = $entry.Open()

      try {
        $sourceStream.CopyTo($entryStream)
      }
      finally {
        $entryStream.Dispose()
        $sourceStream.Dispose()
      }
    }
  }
  finally {
    $archive.Dispose()
    $packageStream.Dispose()
  }
}

function New-OperaPackage {
  param(
    [string]$ChromeBuildPath,
    [string]$PackagePath
  )

  $stage = Join-Path $dist (".tmp-aynayn-opera-" + [Guid]::NewGuid().ToString("N"))
  $stagedExtension = Join-Path $stage "aynayn"

  try {
    New-Item -ItemType Directory -Path $stagedExtension -Force | Out-Null
    Copy-Item -Path (Join-Path $ChromeBuildPath "*") -Destination $stagedExtension -Recurse

    $manifestPath = Join-Path $stagedExtension "manifest.json"
    $manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
    $manifest.name = "AynAyn Lookup"
    $manifestJson = $manifest | ConvertTo-Json -Depth 100
    [System.IO.File]::WriteAllText(
      $manifestPath,
      $manifestJson,
      [System.Text.UTF8Encoding]::new($false)
    )

    New-ZipPackage -BuildPath $stagedExtension -PackagePath $PackagePath
  }
  finally {
    if (Test-Path -LiteralPath $stage) {
      Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

function New-CrxPackage {
  param(
    [string]$ChromeBuildPath,
    [string]$PackagePath,
    [string]$SigningKeyPath,
    [string]$ChromePath
  )

  $stage = Join-Path $dist (".tmp-aynayn-crx-" + [Guid]::NewGuid().ToString("N"))
  $stagedExtension = Join-Path $stage "aynayn"
  $hasSigningKey = Test-Path -LiteralPath $SigningKeyPath -PathType Leaf

  try {
    New-Item -ItemType Directory -Path $stagedExtension -Force | Out-Null
    Copy-Item -Path (Join-Path $ChromeBuildPath "*") -Destination $stagedExtension -Recurse

    $chromeArguments = @(
      "--pack-extension=$stagedExtension",
      "--user-data-dir=$(Join-Path $stage 'profile')",
      "--no-first-run",
      "--disable-background-networking",
      "--disable-crash-reporter"
    )
    if ($hasSigningKey) {
      $chromeArguments += "--pack-extension-key=$SigningKeyPath"
    }

    $processStartInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $processStartInfo.FileName = $ChromePath
    $processStartInfo.Arguments = (($chromeArguments | ForEach-Object { '"' + $_ + '"' }) -join " ")
    $processStartInfo.UseShellExecute = $false
    $chromeProcess = [System.Diagnostics.Process]::Start($processStartInfo)
    $chromeProcess.WaitForExit()
    if ($chromeProcess.ExitCode -ne 0) {
      throw "Chrome failed to create the CRX package (exit code $($chromeProcess.ExitCode))."
    }

    $stagedPackage = "$stagedExtension.crx"
    if (-not (Test-Path -LiteralPath $stagedPackage -PathType Leaf)) {
      throw "Chrome did not create a CRX package."
    }

    Remove-Item -LiteralPath $PackagePath -Force -ErrorAction SilentlyContinue
    Move-Item -LiteralPath $stagedPackage -Destination $PackagePath -Force

    $zipPackagePath = [System.IO.Path]::ChangeExtension($PackagePath, ".zip")
    Copy-Item -LiteralPath $PackagePath -Destination $zipPackagePath -Force

    if (-not $hasSigningKey) {
      $generatedKey = "$stagedExtension.pem"
      if (-not (Test-Path -LiteralPath $generatedKey -PathType Leaf)) {
        throw "Chrome did not create a signing key."
      }

      $keyDirectory = Split-Path -Parent $SigningKeyPath
      New-Item -ItemType Directory -Path $keyDirectory -Force | Out-Null
      Move-Item -LiteralPath $generatedKey -Destination $SigningKeyPath -Force
      Write-Host "Created Chrome signing key at $SigningKeyPath"
    }
  }
  finally {
    if (Test-Path -LiteralPath $stage) {
      Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

function Copy-VersionedPackage {
  param(
    [string]$PackagePath,
    [string]$Version
  )

  $versionedPackagePath = Join-Path (
    Split-Path -Parent $PackagePath
  ) ("{0}_{1}{2}" -f `
    [System.IO.Path]::GetFileNameWithoutExtension($PackagePath),
    $Version,
    [System.IO.Path]::GetExtension($PackagePath))

  Copy-Item -LiteralPath $PackagePath -Destination $versionedPackagePath -Force
  return $versionedPackagePath
}

Import-LocalLibraryBuild -Name "vidyut-sandhi"
Import-LocalLibraryBuild -Name "sanskrit-parser"

Publish-BrowserBuild -BrowserName "chrome"
Publish-BrowserBuild -BrowserName "firefox"

$firefoxPackage = Join-Path $dist "aynayn.xpi"
$chromePackage = Join-Path $dist "aynayn.crx"
$chromeZipPackage = [System.IO.Path]::ChangeExtension($chromePackage, ".zip")
$edgePackage = Join-Path $dist "aynayn-edge.zip"
$operaPackage = Join-Path $dist "aynayn-opera.zip"
$chromeManifest = Get-Content -Raw -LiteralPath (Join-Path $dist "chrome\manifest.json") |
  ConvertFrom-Json
$version = $chromeManifest.version
$resolvedChromePath = Resolve-ChromeExecutable -ConfiguredPath $ChromeExecutable

New-ZipPackage -BuildPath (Join-Path $dist "firefox") -PackagePath $firefoxPackage
New-CrxPackage -ChromeBuildPath (Join-Path $dist "chrome") -PackagePath $chromePackage -SigningKeyPath $ChromeKeyPath -ChromePath $resolvedChromePath
New-ZipPackage -BuildPath (Join-Path $dist "chrome") -PackagePath $edgePackage
New-OperaPackage -ChromeBuildPath (Join-Path $dist "chrome") -PackagePath $operaPackage

foreach ($packagePath in @(
  $firefoxPackage,
  $chromePackage,
  $chromeZipPackage,
  $edgePackage,
  $operaPackage
)) {
  $versionedPackagePath = Copy-VersionedPackage -PackagePath $packagePath -Version $version
  Write-Host "Copied $packagePath to $versionedPackagePath"
}

Write-Host "Built Chrome extension at $dist\\chrome"
Write-Host "Built Firefox extension at $dist\\firefox"
Write-Host "Created Chrome package at $chromePackage"
Write-Host "Copied Chrome package to $chromeZipPackage"
Write-Host "Created Edge package at $edgePackage"
Write-Host "Created Opera package at $operaPackage"
Write-Host "Created Firefox package at $firefoxPackage"

date
