#Requires -Version 5.1
<#
.SYNOPSIS
  Zip/supabase-mirror dan Andijon+Namangan+Qoqon ni lokal savdo_aksit ga ustiga yozadi.
  Hodim: faqat agent + SVR (expeditor nofaol).

.EXAMPLE
  .\scripts\local\reimport-anq-from-mirror.ps1 -MirrorData "$env:TEMP\workspace-...\salesdoc_supabase\data"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$MirrorData,
  [string]$OutRoot = "D:\salesdoc-pull-zip",
  [string]$BalancesRoot = "D:\salesdoc-pull",
  [string]$DatabaseUrl = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

if (-not $DatabaseUrl) {
  if ($env:DATABASE_URL) { $DatabaseUrl = $env:DATABASE_URL }
  else {
    $envLocal = Join-Path $Root "backend\.env.local"
    if (Test-Path $envLocal) {
      $line = Get-Content $envLocal | Where-Object { $_ -match '^\s*DATABASE_URL=' } | Select-Object -First 1
      if ($line) { $DatabaseUrl = ($line -replace '^\s*DATABASE_URL=', '').Trim().Trim('"').Trim("'") }
    }
  }
}
if (-not $DatabaseUrl) { throw "DATABASE_URL berilmagan (-DatabaseUrl yoki backend/.env.local)" }

node (Join-Path $Root "scripts\salesdoc\convert-mirror-to-pull.mjs") $MirrorData $OutRoot $BalancesRoot
if ($LASTEXITCODE -ne 0) { throw "convert failed" }

$env:DATABASE_URL = $DatabaseUrl
$env:SALESDOC_STAFF_PASSWORD = if ($env:SALESDOC_STAFF_PASSWORD) { $env:SALESDOC_STAFF_PASSWORD } else { "unknown" }
Push-Location (Join-Path $Root "backend")
try {
  npx tsx scripts/wipe-branch-docs.ts 001 f2-WH f5-WH
  if ($LASTEXITCODE -ne 0) { throw "wipe failed" }
  npx tsx scripts/import-salesdoc-marked.ts "$OutRoot/andijon" Andijon 1 --staff
  if ($LASTEXITCODE -ne 0) { throw "andijon failed" }
  npx tsx scripts/import-salesdoc-marked.ts "$OutRoot/namangan" Namangan 2 --staff
  if ($LASTEXITCODE -ne 0) { throw "namangan failed" }
  npx tsx scripts/import-salesdoc-marked.ts "$OutRoot/qoqon" Qoqon 5 --staff
  if ($LASTEXITCODE -ne 0) { throw "qoqon failed" }
  npx tsx scripts/deactivate-non-agent-svr-staff.ts
  if ($LASTEXITCODE -ne 0) { throw "deactivate failed" }
} finally {
  Pop-Location
}
Write-Host "OK: Andijon/Namangan/Qoqon zipdan lokalga yozildi (agent+SVR)." -ForegroundColor Green
