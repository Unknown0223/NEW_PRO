# Diler mijoz kartasi saldo — to‘liq sahifalab (1=Andijon, 2=Namangan, 5=Qoqon).
# Parol: $env:SALESDOC_PASSWORD. Faylga yozilmaydi.
param(
  [int]$DealerId = 1,
  [string]$OutDir = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) "tmp\salesdoc-snapshot\$(Get-Date -Format 'yyyy-MM-dd')\andijon"),
  [int]$PageSize = 500
)

$ErrorActionPreference = "Stop"
$pass = $env:SALESDOC_PASSWORD
$user = if ($env:SALESDOC_USER) { $env:SALESDOC_USER } else { "admin" }
if (-not $pass) { throw "SALESDOC_PASSWORD yoq" }

$base = "https://aksitgroupcs.salesdoc.io"
$s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$null = Invoke-WebRequest -Uri "$base/user/login" -WebSession $s -UseBasicParsing
$login = Invoke-RestMethod -Uri "$base/user/login" -Method POST -WebSession $s -Body @{
  "LoginForm[username]" = $user
  "LoginForm[password]" = $pass
  "LoginForm[rememberMe]" = "1"
}
if (-not $login.result) { throw "CS login rad" }

$open = Invoke-WebRequest -Uri "$base/directory/dealer/open?returnUrl=/clients/finans/report&id=$DealerId" -WebSession $s -UseBasicParsing
$dealerUser = [regex]::Match($open.Content, 'name="LoginForm\[username\]" value="([^"]+)"').Groups[1].Value
$action = [regex]::Match($open.Content, 'action="([^"]+)"').Groups[1].Value
$hostMatch = [regex]::Match($action, "^//([^/]+)/")
if (-not $dealerUser -or -not $hostMatch.Success) { throw "Diler $DealerId login topilmadi" }
$dealerHost = "https://$($hostMatch.Groups[1].Value)"

$ds = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$null = Invoke-WebRequest -Uri "$dealerHost/site/login" -WebSession $ds -UseBasicParsing
$null = Invoke-WebRequest -Uri "$dealerHost/site/login" -Method POST -WebSession $ds -Body @{
  "LoginForm[username]" = $dealerUser
  "LoginForm[password]" = $pass
} -UseBasicParsing

function Parse-Money([string]$raw) {
  $t = $raw.Trim()
  if (-not $t) { return 0.0 }
  $neg = $t.StartsWith("-")
  $n = [double](($t -replace "[^0-9.]", ""))
  if ($neg) { return -$n }
  return $n
}

$sum = @{}
$start = 0
$total = $null
do {
  $body = "draw=1&start=$start&length=$PageSize"
  $r = Invoke-WebRequest -Uri "$dealerHost/clients/finans/AjaxReport/" -Method POST -WebSession $ds -ContentType "application/x-www-form-urlencoded" -Body $body -UseBasicParsing
  $parsed = $r.Content | ConvertFrom-Json
  if ($null -eq $total) { $total = [int]$parsed.recordsTotal }
  $batch = @($parsed.data)
  foreach ($row in $batch) {
    $id = "$($row[0])".Trim()
    if (-not $id) { continue }
    $bal = Parse-Money "$($row[11])"
    if ($sum.ContainsKey($id)) { $sum[$id] += $bal } else { $sum[$id] = $bal }
  }
  Write-Host "balances page start=$start got=$($batch.Count) unique=$($sum.Count) total=$total"
  $start += $PageSize
  if ($batch.Count -eq 0) { break }
} while ($start -lt $total)

$clients = foreach ($id in ($sum.Keys | Sort-Object)) {
  [ordered]@{ id = $id; balance = [math]::Round($sum[$id], 2) }
}
$dir = Join-Path $OutDir "06-pul"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$out = Join-Path $dir "client-balances.json"
$payload = @{
  note = "Kassa kartasi. Yo'nalishlar yig'indisi. Manfiy = qarz. Diler $DealerId to'liq sahifa."
  dealer_id = $DealerId
  at = (Get-Date).ToUniversalTime().ToString("o")
  clients = @($clients)
} | ConvertTo-Json -Depth 5 -Compress
[IO.File]::WriteAllText($out, $payload, [Text.UTF8Encoding]::new($false))
$grand = 0.0
foreach ($v in $sum.Values) { $grand += $v }
Write-Host "DEALER_${DealerId}_BALANCES clients=$($sum.Count) sum=$([math]::Round($grand,0)) file=$out"
