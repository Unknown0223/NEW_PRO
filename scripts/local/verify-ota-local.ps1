# Lokal eski → yangi OTA tekshiruvi (aksit, API :18080, emulator).
# Ishlatish (repo ildizi):
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\local\verify-ota-local.ps1
param(
  [string]$OldVersion = "3.2.12",
  [int]$OldBuild = 342,
  [string]$NewVersion = "3.2.13",
  [int]$NewBuild = 343,
  [string]$Api = "http://127.0.0.1:18080",
  [string]$Slug = "aksit",
  [string]$AdminPassword = "secret123",
  [switch]$SkipBuild,
  [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$Mobile = Join-Path $Root "mobile"
$BuildDir = "C:\salesdoc_mobile"
$ApkOut = Join-Path $BuildDir "build\app\outputs\flutter-apk\app-salesdoc-release.apk"
$Pubspec = Join-Path $Mobile "pubspec.yaml"
$Releases = Join-Path $Mobile "releases"
$SwitchLocal = Join-Path $Root "scripts\env\switch-local.ps1"
$SyncCmd = Join-Path $Mobile "scripts\sync-to-build-dir.cmd"
$FlutterEnv = Join-Path $Root "scripts\env\resolve-flutter.ps1"

function Write-Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }

function Set-PubspecVersion([string]$ver, [int]$build) {
  $content = Get-Content $Pubspec -Raw
  $content = $content -replace '(?m)^version:\s*.*$', "version: ${ver}+${build}"
  Set-Content -Path $Pubspec -Value $content -NoNewline
}

function Get-AdminToken {
  $body = @{ slug = $Slug; login = "admin"; password = $AdminPassword } | ConvertTo-Json
  $r = Invoke-RestMethod -Uri "$Api/api/auth/login" -Method POST -Body $body -ContentType "application/json"
  if (-not $r.accessToken) { throw "login token yo‘q" }
  return $r.accessToken
}

function Upload-Apk([string]$token, [string]$apkPath) {
  # Flutter/robocopy chiqishi funksiya natijasiga aralashishi mumkin — oxirgi yo‘lni olamiz.
  if ($apkPath -is [System.Array]) { $apkPath = @($apkPath | Where-Object { $_ })[-1] }
  $apkPath = [string]$apkPath
  if (-not (Test-Path -LiteralPath $apkPath)) { throw "APK topilmadi: $apkPath" }
  $boundary = [guid]::NewGuid().ToString()
  $fileBytes = [System.IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $apkPath))
  $fileName = [System.IO.Path]::GetFileName($apkPath)
  $enc = [System.Text.Encoding]::UTF8
  $lf = "`r`n"
  $bodyStream = New-Object System.IO.MemoryStream
  $header = "--$boundary$lf" +
    "Content-Disposition: form-data; name=`"file`"; filename=`"$fileName`"$lf" +
    "Content-Type: application/vnd.android.package-archive$lf$lf"
  $bodyStream.Write($enc.GetBytes($header), 0, $header.Length)
  $bodyStream.Write($fileBytes, 0, $fileBytes.Length)
  $footer = "$lf--$boundary--$lf"
  $bodyStream.Write($enc.GetBytes($footer), 0, $footer.Length)
  return Invoke-RestMethod -Uri "$Api/api/$Slug/settings/mobile-app-release/upload" `
    -Method POST `
    -Headers @{ Authorization = "Bearer $token" } `
    -ContentType "multipart/form-data; boundary=$boundary" `
    -Body $bodyStream.ToArray()
}

function Set-ForcePolicy([string]$token, [string]$latest) {
  $dlUrl = "$Api/api/mobile/apk-download?slug=$Slug"
  $body = @{
    min_version    = "3.2.0"
    latest_version = $latest
    force_update   = $true
    download_url   = $dlUrl
    release_notes  = "Lokal majburiy yangilash $latest (OTA verify)"
  } | ConvertTo-Json
  return Invoke-RestMethod -Uri "$Api/api/$Slug/settings/mobile-app-release" `
    -Method PATCH `
    -Headers @{ Authorization = "Bearer $token" } `
    -Body $body -ContentType "application/json"
}

function Get-AppRelease([string]$clientVersion) {
  $ver = [uri]::EscapeDataString($clientVersion)
  return Invoke-RestMethod -Uri "$Api/api/mobile/app-release?slug=$Slug&version=$ver&platform=android"
}

function Build-LocalApk([string]$ver, [int]$build, [string]$outName) {
  Write-Step "Build $ver+$build (APP_ENV=local)"
  Set-PubspecVersion $ver $build
  & cmd /c "`"$SyncCmd`""
  if ($LASTEXITCODE -ne 0) { throw "sync-to-build-dir xato" }
  robocopy (Join-Path $Mobile "android") (Join-Path $BuildDir "android") /E /XD .gradle /NFL /NDL /NJH /NJS | Out-Null
  if (Test-Path (Join-Path $Mobile ".env.local")) {
    Copy-Item (Join-Path $Mobile ".env.local") (Join-Path $BuildDir ".env.local") -Force
    Copy-Item (Join-Path $Mobile ".env.local") (Join-Path $BuildDir ".env") -Force
  }
  Push-Location $BuildDir
  try {
    # Incremental cache ba’zan dart-define ni yutib yuboradi — local OTA da clean.
    flutter clean *>$null
    flutter pub get *>$null
    if ($LASTEXITCODE -ne 0) { throw "flutter pub get xato" }
    # API_BASE_URL define — APP_ENV yo‘qolib qolsa ham lokal serverga ulanadi.
    $log = Join-Path $env:TEMP "salesdoc-ota-build-$ver.log"
    & flutter build apk --release --flavor salesdoc --no-tree-shake-icons `
      --dart-define=APP_ENV=local `
      --dart-define=API_BASE_URL=http://127.0.0.1:18080 `
      *>&1 | Tee-Object -FilePath $log | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "flutter build apk xato (log: $log)" }
  } finally {
    Pop-Location
  }
  if (-not (Test-Path -LiteralPath $ApkOut)) { throw "APK yo‘q: $ApkOut" }
  New-Item -ItemType Directory -Force -Path $Releases | Out-Null
  $dest = Join-Path $Releases $outName
  Copy-Item -LiteralPath $ApkOut -Destination $dest -Force
  Write-Host "APK: $dest" -ForegroundColor Green
  # Faqat yo‘l — Write-Output emas, caller o‘zi pathni biladi.
  $script:LastBuiltApk = [string]$dest
}

Write-Step "0) Lokal muhit + API"
& $SwitchLocal
. $FlutterEnv
Set-MobileBuildEnv | Out-Null
$health = Invoke-RestMethod -Uri "$Api/health" -TimeoutSec 5
Write-Host "API health OK: $($health | ConvertTo-Json -Compress)"

$apkOld = Join-Path $Releases "SalesDoc-local-$OldVersion-release.apk"
$apkNew = Join-Path $Releases "SalesDoc-local-$NewVersion-release.apk"

if (-not $SkipBuild) {
  Build-LocalApk $OldVersion $OldBuild "SalesDoc-local-$OldVersion-release.apk"
  $apkOld = $script:LastBuiltApk
  Build-LocalApk $NewVersion $NewBuild "SalesDoc-local-$NewVersion-release.apk"
  $apkNew = $script:LastBuiltApk
  # pubspec ni yangi versiyada qoldiramiz
  Set-PubspecVersion $NewVersion $NewBuild
} else {
  if (-not (Test-Path -LiteralPath $apkOld)) { throw "SkipBuild: $apkOld yo‘q" }
  if (-not (Test-Path -LiteralPath $apkNew)) { throw "SkipBuild: $apkNew yo‘q" }
}

if (-not (Test-Path -LiteralPath $apkOld)) { throw "Old APK yo‘q: $apkOld" }
if (-not (Test-Path -LiteralPath $apkNew)) { throw "New APK yo‘q: $apkNew" }
Write-Host "Old=$apkOld"
Write-Host "New=$apkNew"

Write-Step "1) Serverga yangi APK + force policy"
$token = Get-AdminToken
$upload = Upload-Apk $token $apkNew
Write-Host "Uploaded bytes=$($upload.bytes) url=$($upload.download_url)"
$pol = Set-ForcePolicy $token $NewVersion
Write-Host "Policy latest=$($pol.policy.latest_version) force=$($pol.policy.force_update) dl=$($pol.policy.download_url)"

Write-Step "2) API app-release signal"
$before = Get-AppRelease $OldVersion
$after = Get-AppRelease $NewVersion
Write-Host "Client $OldVersion : required=$($before.update.required) optional=$($before.update.optional)"
Write-Host "  apk_url=$($before.update.apk_url)"
Write-Host "Client $NewVersion : required=$($after.update.required) optional=$($after.update.optional)"

if (-not $before.update.required) { throw "FAIL: $OldVersion uchun required=true kutilgan" }
if (-not $before.update.apk_url) { throw "FAIL: apk_url yo‘q" }
if ($after.update.required -or $after.update.optional) {
  throw "FAIL: $NewVersion uchun update bo‘lmasligi kerak"
}

$head = Invoke-WebRequest -Uri $before.update.apk_url -Method Head -UseBasicParsing
if ($head.StatusCode -ne 200) { throw "FAIL: APK HEAD $($head.StatusCode)" }
Write-Host "APK HEAD OK ($($head.StatusCode))" -ForegroundColor Green

if (-not $SkipInstall) {
  Write-Step "3) Emulator: eski APK + adb reverse"
  $devs = adb devices | Select-String "device$"
  if (-not $devs) { throw "Emulator/device topilmadi" }
  adb reverse tcp:18080 tcp:18080 | Out-Null
  adb shell appops set uz.salesdoc.salesdoc_mobile REQUEST_INSTALL_PACKAGES allow 2>$null | Out-Null
  # -d: versionCode pastga (3.2.13 → 3.2.12) o‘rnatishga ruxsat
  adb install -r -d $apkOld
  if ($LASTEXITCODE -ne 0) {
    adb uninstall uz.salesdoc.salesdoc_mobile | Out-Null
    adb install $apkOld
  }
  if ($LASTEXITCODE -ne 0) { throw "adb install old failed" }
  $verLine = adb shell dumpsys package uz.salesdoc.salesdoc_mobile | Select-String "versionName=$OldVersion"
  if (-not $verLine) { throw "FAIL: o‘rnatilgan versiya $OldVersion emas" }
  Write-Host "Installed: $verLine" -ForegroundColor Green

  Write-Step "4) Ilovani ochish (update dialog kutiladi)"
  adb shell am force-stop uz.salesdoc.salesdoc_mobile
  adb shell monkey -p uz.salesdoc.salesdoc_mobile -c android.intent.category.LAUNCHER 1 | Out-Null
  Start-Sleep -Seconds 4
  Write-Host "Emulatorda login oynasi / majburiy yangilash dialogini tekshiring." -ForegroundColor Yellow
  Write-Host "Slug=$Slug  admin/secret123 yoki agent login."
}

Write-Host ""
Write-Host "=== LOKAL OTA VERIFY PASSED (API + install old APK) ===" -ForegroundColor Green
Write-Host "Old APK: $apkOld"
Write-Host "New APK: $apkNew"
Write-Host "Download: $Api/api/mobile/apk-download?slug=$Slug"
Write-Host "UI: login → majburiy dialog → Android Update tasdiq (emulatorda)."
