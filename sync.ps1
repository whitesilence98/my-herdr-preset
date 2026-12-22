[CmdletBinding()]
param(
    [switch]$Symlink
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$HerdrHome = Join-Path $env:USERPROFILE ".config\herdr-app"
$LayoutsDest = Join-Path $HerdrHome "layouts"
$ModsDest = Join-Path $HerdrHome "mods"
$ThemesDest = Join-Path $HerdrHome "themes"
$PetsDest = Join-Path $HerdrHome "pets"

$ShippedLayouts = @("main.json", "terminals.json", "win98.json", "win98.svg")
$ShippedThemes = @("atom-one-dark.json", "win98.json")

New-Item -ItemType Directory -Force -Path $LayoutsDest, $ModsDest, $ThemesDest | Out-Null

function Sync-Item {
    param(
        [string]$Source,
        [string]$Destination,
        [switch]$IsDirectory
    )

    if (Test-Path $Destination) {
        Remove-Item -LiteralPath $Destination -Recurse -Force
    }

    if ($Symlink) {
        New-Item -ItemType SymbolicLink -Path $Destination -Target $Source | Out-Null
        Write-Host "[symlink] $Destination -> $Source"
    } elseif ($IsDirectory) {
        Copy-Item -LiteralPath $Source -Destination $Destination -Recurse -Force
        Write-Host "[copy]    $Destination"
    } else {
        Copy-Item -LiteralPath $Source -Destination $Destination -Force
        Write-Host "[copy]    $Destination"
    }
}

# 1. Custom layouts & layout previews (never touch shipped defaults)
Get-ChildItem -Path (Join-Path $RepoRoot "layouts") -File | ForEach-Object {
    if ($ShippedLayouts -contains $_.Name) {
        throw "Refusing to overwrite shipped layout: $($_.Name)"
    }
    Sync-Item -Source $_.FullName -Destination (Join-Path $LayoutsDest $_.Name)
}

# 2. Custom mods
Get-ChildItem -Path (Join-Path $RepoRoot "mods") -Directory | ForEach-Object {
    Sync-Item -Source $_.FullName -Destination (Join-Path $ModsDest $_.Name) -IsDirectory
}

# 3. Custom themes & pets (if present)
$ThemesSrc = Join-Path $RepoRoot "themes"
if (Test-Path $ThemesSrc) {
    Get-ChildItem -Path $ThemesSrc -Filter "*.json" -File | ForEach-Object {
        if ($ShippedThemes -contains $_.Name) {
            throw "Refusing to overwrite shipped theme: $($_.Name)"
        }
        Sync-Item -Source $_.FullName -Destination (Join-Path $ThemesDest $_.Name)
    }
}
$PetsSrc = Join-Path $RepoRoot "pets"
if (Test-Path $PetsSrc) {
    Sync-Item -Source $PetsSrc -Destination $PetsDest -IsDirectory
}

# 4. Keybindings, programs, & local agent rules
Sync-Item -Source (Join-Path $RepoRoot "keys.json") -Destination (Join-Path $HerdrHome "keys.json")
Sync-Item -Source (Join-Path $RepoRoot "programs.json") -Destination (Join-Path $HerdrHome "programs.json")
Sync-Item -Source (Join-Path $RepoRoot "AGENTS.local.md") -Destination (Join-Path $HerdrHome "AGENTS.local.md")

Write-Host "Sync complete -> $HerdrHome"
