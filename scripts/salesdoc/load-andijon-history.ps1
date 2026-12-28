# Andijon zakaz/vozvrat/to'lovini Sales Doctor dan lokal bazaga yozadi.
# Parol: $env:SALESDOC_PASSWORD. Faylga yozilmaydi.
param(
  [Parameter(Mandatory = $true)][string]$SalesXlsx,
  [Parameter(Mandatory = $true)][string]$PaymentsXlsx,
  [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"
if (-not $env:SALESDOC_PASSWORD) { throw "SALESDOC_PASSWORD berilmagan." }
if (-not $env:SALESDOC_USER) { $env:SALESDOC_USER = "admin" }

$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not (Test-Path (Join-Path $root "backend\package.json"))) {
  $root = Split-Path $PSScriptRoot -Parent
}
Set-Location $root

if (-not $OutDir) {
  $day = Get-Date -Format "yyyy-MM-dd"
  $OutDir = Join-Path $root "tmp\salesdoc-snapshot\$day\andijon"
}

$pull = Join-Path $PSScriptRoot "pull-andijon.ps1"
foreach ($group in @("2", "3", "7", "8", "5", "6")) {
  Write-Host "pull guruh $group"
  & $pull -DealerId 1 -DealerName "Andijon" -From "2025-01-01" -Group $group -OutDir $OutDir
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "pull $group yiqildi" }
}

Write-Host "lokalga yozish"
Push-Location backend
npx tsx scripts/import-salesdoc-marked.ts $OutDir Andijon 1 --staff
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "import yiqildi" }
npx tsx scripts/bind-andijon-client-workslots.ts $SalesXlsx $PaymentsXlsx
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "ishchi o'rin yiqildi" }
Pop-Location
Write-Host "tayyor $OutDir"
