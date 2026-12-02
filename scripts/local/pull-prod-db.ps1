#Requires -Version 5.1
<#
.SYNOPSIS
  Hetzner prod (savdo_db) dan to'liq dump olib lokal savdo_aksit ga tiklaydi.

.DESCRIPTION
  1) SSH orqali salec-postgres-1 da pg_dump -Fc
  2) SCP -> backups/postgres/
  3) Lokal savdo_postgres (PG18) da DROP/CREATE savdo_aksit + pg_restore
  Seed qilinmaydi. Keyin: npm run dev:quick

.NOTES
  SSH kalit: %USERPROFILE%\.ssh\salec_hetzner
  Host: 157.180.116.50  /opt/salec
  Lokal DB: postgresql://postgres:***@localhost:15432/savdo_aksit
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Key = Join-Path $env:USERPROFILE ".ssh\salec_hetzner"
$HostName = "157.180.116.50"
$RemoteUser = "root"
$BackupDir = Join-Path $Root "backups\postgres"
$LocalDb = "savdo_aksit"
$ComposeFile = Join-Path $Root "infrastructure\docker-compose.yml"
$ComposeEnv = Join-Path $Root "infrastructure\.env.local"

if (-not (Test-Path $Key)) { throw "SSH kalit topilmadi: $Key" }
if (-not (Test-Path $ComposeEnv)) { throw "Yo'q: $ComposeEnv" }

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$dumpName = "local_copy_aksit_$stamp.dump"
$remoteDump = "/opt/salec/backups/$dumpName"
$localDump = Join-Path $BackupDir $dumpName

function Invoke-RemoteBash([string]$Bash) {
  $unix = ($Bash -replace "`r`n", "`n" -replace "`r", "`n")
  $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($unix))
  ssh -i $Key -o BatchMode=yes -o ConnectTimeout=20 "${RemoteUser}@${HostName}" `
    "echo $b64 | base64 -d > /tmp/pull-prod-db.sh && bash /tmp/pull-prod-db.sh"
  if ($LASTEXITCODE -ne 0) { throw "Remote bash failed: $LASTEXITCODE" }
}

Write-Host "=== 1) Prod dump ($stamp) ===" -ForegroundColor Cyan
Invoke-RemoteBash @"
set -euo pipefail
OUT='$remoteDump'
echo DUMP_START $stamp
docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -Fc --no-owner --no-acl -f /tmp/local_copy.dump
docker cp salec-postgres-1:/tmp/local_copy.dump "`$OUT"
docker exec salec-postgres-1 rm -f /tmp/local_copy.dump
ls -lh "`$OUT"
docker exec salec-postgres-1 psql -U postgres -d savdo_db -tAc "SELECT 'tenants='||count(*) FROM tenants; SELECT 'users='||count(*) FROM users; SELECT 'clients='||count(*) FROM clients; SELECT 'products='||count(*) FROM products; SELECT 'warehouses='||count(*) FROM warehouses;"
echo DUMP_DONE `$OUT
"@

Write-Host "=== 2) SCP ===" -ForegroundColor Cyan
scp -i $Key -o BatchMode=yes -o ConnectTimeout=30 "${RemoteUser}@${HostName}:${remoteDump}" $localDump
if ($LASTEXITCODE -ne 0) { throw "scp failed: $LASTEXITCODE" }
Get-Item $localDump | Format-List FullName, Length, LastWriteTime
# Prod diskni to'ldirmaslik: nusxa lokalga tushgach remote dump o'chiriladi
Invoke-RemoteBash "set -euo pipefail; rm -f '$remoteDump'; echo REMOTE_DUMP_REMOVED"

Write-Host "=== 3) Lokal Postgres (PG18) ===" -ForegroundColor Cyan
docker compose --env-file $ComposeEnv -f $ComposeFile up -d postgres redis | Out-Host
$tries = 0
do {
  Start-Sleep -Seconds 2
  $tries++
  $pgh = docker inspect --format "{{.State.Health.Status}}" savdo_postgres 2>$null
} while ($pgh -ne "healthy" -and $tries -lt 40)
if ($pgh -ne "healthy") { throw "savdo_postgres healthy emas: $pgh" }

docker exec savdo_postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$LocalDb' AND pid <> pg_backend_pid();" | Out-Null
docker exec savdo_postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS $LocalDb;"
docker exec savdo_postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $LocalDb OWNER postgres;"

Write-Host "=== 4) pg_restore -> $LocalDb ===" -ForegroundColor Cyan
docker cp $localDump "savdo_postgres:/tmp/$dumpName"
$log = Join-Path $BackupDir "restore_$stamp.log"
docker exec savdo_postgres pg_restore -U postgres -d $LocalDb --no-owner --no-acl "/tmp/$dumpName" *> $log
$rc = $LASTEXITCODE
docker exec savdo_postgres rm -f "/tmp/$dumpName"
Write-Host "pg_restore exit=$rc (log: $log)"
# Custom-format restore ba'zan warning bilan 1 qaytaradi — haqiqiy muvaffaqiyat: jadval sonlari.
$counts = docker exec savdo_postgres psql -U postgres -d $LocalDb -tAc "SELECT count(*) FROM tenants; SELECT count(*) FROM users; SELECT count(*) FROM clients; SELECT count(*) FROM products; SELECT count(*) FROM warehouses;"
$lines = @($counts | Where-Object { $_ -match '\S' })
Write-Host ($lines -join " / ")
if ($lines.Count -lt 5) { throw "Restore tekshiruvi yiqildi (counts): $counts" }
$nums = $lines | ForEach-Object { [int]$_ }
if ($nums[0] -lt 1 -or $nums[1] -lt 1 -or $nums[2] -lt 1) {
  throw "Restore bo'sh yoki buzilgan: tenants=$($nums[0]) users=$($nums[1]) clients=$($nums[2]) (log: $log)"
}
docker exec savdo_postgres psql -U postgres -d $LocalDb -tAc "SELECT 'slug='||coalesce(string_agg(slug, ','), '') FROM tenants;"

Write-Host ""
Write-Host "Tayyor. Seed qilmang. Ishga tushirish:" -ForegroundColor Green
Write-Host "  npm run dev:quick"
Write-Host "Login: slug=aksit  login=admin"
