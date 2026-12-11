<#
.SYNOPSIS
  Lokal savdo_aksit ni prod savdo_db ga to'liq almashtiradi (DROP).

  Odatiy holatda BLOKLANADI — lokal dump prod kunlik savdo/hodimlarni o'chirishi mumkin
  (2026-12-05: Fargona savdo + operatorlar yo'qolgan).

.PARAMETER SkipProdBackup
  VPS dagi alohida pre_push dump bosqichini o'tkazib yuboradi (remote skript baribir full snap oladi).

.PARAMETER SkipRestore
  Faqat dump yuklaydi, restore qilmaydi.

.PARAMETER ForceFullWipe
  To'liq DROP/restore ni ochadi. Interaktiv CONFIRM_PHRASE talab qiladi.
#>
param(
  [switch]$SkipProdBackup,
  [switch]$SkipRestore,
  [switch]$ForceFullWipe
)

$ErrorActionPreference = "Stop"
$SshKey = Join-Path $env:USERPROFILE ".ssh\salec_hetzner"
$HostName = "157.180.116.50"
$Stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$LocalDumpName = "aksit_push_$Stamp.dump"
$LocalDumpPath = Join-Path $env:TEMP $LocalDumpName
$RemoteDump = "/opt/salec/backups/$LocalDumpName"
$RemotePre = "/opt/salec/backups/pre_push_$Stamp.dump"
$RepoRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not (Test-Path (Join-Path $PSScriptRoot "remote-push-restore.sh"))) {
  $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}
$RestoreSh = Join-Path $PSScriptRoot "remote-push-restore.sh"
$ConfirmPhrase = "I_UNDERSTAND_FULL_PROD_WIPE"

function Invoke-Remote([string]$Cmd) {
  ssh -i $SshKey -o StrictHostKeyChecking=accept-new "root@$HostName" $Cmd
}

if (-not $SkipRestore -and -not $ForceFullWipe) {
  Write-Host @"
REFUSED: lokal DB ni prodga push qilish default o'chirilgan.

Sabab: aksit_push dump prod kunlik savdo/hodimlarni o'chirib yuboradi.
Kerak bo'lsa aniq bayroq bilan qayta ishga tushiring:

  .\scripts\hetzner\push-local-db-to-prod.ps1 -ForceFullWipe

Yoki faqat dump yuklash (restore yo'q):

  .\scripts\hetzner\push-local-db-to-prod.ps1 -SkipRestore
"@ -ForegroundColor Red
  exit 2
}

Write-Host "=== 1) Lokal pg_dump savdo_aksit ===" -ForegroundColor Cyan
docker exec savdo_postgres pg_dump -U postgres -d savdo_aksit -Fc --no-owner --no-acl -f "/tmp/$LocalDumpName"
docker cp "savdo_postgres:/tmp/$LocalDumpName" $LocalDumpPath
docker exec savdo_postgres rm -f "/tmp/$LocalDumpName"
$sz = (Get-Item $LocalDumpPath).Length
Write-Host ("Local dump: {0} ({1:N1} MB)" -f $LocalDumpPath, ($sz / 1MB))

if (-not $SkipProdBackup) {
  Write-Host "=== 2) Prod xavfsizlik dump ===" -ForegroundColor Cyan
  Invoke-Remote "docker exec salec-postgres-1 pg_dump -U postgres -d savdo_db -Fc --no-owner --no-acl -f /tmp/pre_push.dump && docker cp salec-postgres-1:/tmp/pre_push.dump $RemotePre && docker exec salec-postgres-1 rm -f /tmp/pre_push.dump && ls -lh $RemotePre"
}

Write-Host "=== 3) SCP dump + restore script → VPS ===" -ForegroundColor Cyan
scp -i $SshKey -o StrictHostKeyChecking=accept-new $LocalDumpPath "root@${HostName}:$RemoteDump"
scp -i $SshKey -o StrictHostKeyChecking=accept-new $RestoreSh "root@${HostName}:/tmp/remote-push-restore.sh"
Invoke-Remote "ls -lh $RemoteDump; chmod +x /tmp/remote-push-restore.sh"

if ($SkipRestore) {
  Write-Host "SkipRestore: dump faqat yuklandi: $RemoteDump"
  exit 0
}

Write-Host "=== 4) Restore (DROP savdo_db) ===" -ForegroundColor Yellow
Write-Host "WARNING: dumpda yo'q savdo/hodimlar O'CHADI. Orders kamaysa avtomatik rollback." -ForegroundColor Yellow
$typed = Read-Host "Tasdiqlash uchun yozing: $ConfirmPhrase"
if ($typed -ne $ConfirmPhrase) {
  throw "REFUSED: noto'g'ri tasdiq phrase. Restore bekor."
}

# CRLF → LF (Windows checkout)
Invoke-Remote "sed -i 's/\r$//' /tmp/remote-push-restore.sh && chmod +x /tmp/remote-push-restore.sh"
$envRemote = @(
  "CONFIRM_DROP_RESTORE=YES"
  "CONFIRM_PHRASE='$ConfirmPhrase'"
  "ALLOW_STALE_LOCAL_PUSH=YES"
  "DUMP_NAME='$LocalDumpName'"
) -join " "
$restoreOut = Invoke-Remote "$envRemote bash /tmp/remote-push-restore.sh"
$restoreText = @($restoreOut | ForEach-Object { "$_" }) -join "`n"
Write-Host $restoreText
if ($restoreText -match "RESTORE_ROLLED_BACK") {
  throw "Prod restore rolled back (data shrink detected). Live DB saqlangan."
}
if ($restoreText -notmatch "RESTORE_OK") {
  throw "Prod restore failed (no RESTORE_OK)"
}

Write-Host "=== Done ===" -ForegroundColor Green
Write-Host "Dump: $RemoteDump"
Write-Host "Pre-backup: $RemotePre"
