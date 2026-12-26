# Andijon (diler 1) ni lokal tmp ga 0 dan olish.
# Parol: $env:SALESDOC_PASSWORD (faylga yozilmaydi).
param(
  [string]$From = "2020-01-01",
  [string]$To = (Get-Date -Format "yyyy-MM-dd"),
  [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not $OutDir) {
  $OutDir = Join-Path $repo "tmp\salesdoc-snapshot\$To\andijon"
}

if (-not $env:SALESDOC_PASSWORD) {
  throw "SALESDOC_PASSWORD berilmagan. Masalan: `$env:SALESDOC_PASSWORD = '...'"
}

if (Test-Path $OutDir) {
  $parent = Split-Path $OutDir -Parent
  $bakName = "$(Split-Path $OutDir -Leaf).bak-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  $bak = Join-Path $parent $bakName
  Write-Host "Eski papka ko‘chiriladi: $bak"
  Rename-Item -Path $OutDir -NewName $bakName
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Write-Host "Andijon pull: DealerId=1  From=$From  To=$To"
Write-Host "OutDir=$OutDir"

& (Join-Path $PSScriptRoot "pull-andijon.ps1") `
  -DealerId 1 `
  -DealerName "Andijon" `
  -From $From `
  -To $To `
  -OutDir $OutDir `
  -Group all

& (Join-Path $PSScriptRoot "pull-andijon-balances.ps1") -OutDir $OutDir

Write-Host "=== Davr xulosa ==="
Write-Host "So‘ralgan: $From .. $To"
$sl = Get-ChildItem (Join-Path $OutDir "05-buyurtma") -Filter "sale-lines-*.json" -ErrorAction SilentlyContinue
if ($sl) {
  $names = $sl.Name | Sort-Object
  Write-Host "sale-lines fayllar: $($sl.Count)  first=$($names[0])  last=$($names[-1])"
}
$bal = Join-Path $OutDir "06-pul\client-balances.json"
if (Test-Path $bal) {
  Write-Host "client-balances: $((Get-Item $bal).Length) bayt"
}
Write-Host "Tayyor: $OutDir"
