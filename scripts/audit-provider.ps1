# Audit live provider — mengukur status HTTP + latency per request.
# Tidak menulis ke config mana pun. Output: ringkasan agregat per model.
param(
  [string]$BaseUrl,
  [string]$ApiKey,
  [string[]]$Models,
  [int]$N = 3,
  [string]$UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
)

$ErrorActionPreference = "Continue"
$headers = @{
  "Authorization" = "Bearer $ApiKey"
  "Content-Type"  = "application/json"
  "User-Agent"    = $UserAgent
  "Accept"        = "application/json"
}

$results = @()
foreach ($m in $Models) {
  $codes = @()
  $lat   = @()
  $err   = @()
  for ($i = 1; $i -le $N; $i++) {
    $body = @{
      model      = $m
      messages   = @(@{ role = "user"; content = "Reply with exactly: OK" })
      max_tokens = 8
      stream     = $false
    } | ConvertTo-Json -Depth 6 -Compress

    $sw = [Diagnostics.Stopwatch]::StartNew()
    try {
      $r = Invoke-WebRequest -Uri "$BaseUrl/chat/completions" -Method Post -Headers $headers `
             -Body $body -TimeoutSec 45 -UseBasicParsing -ErrorAction Stop
      $code = [int]$r.StatusCode
      $txt  = $r.Content
    } catch {
      $code = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { -1 }
      $txt  = "$($_.Exception.Message)"
    }
    $sw.Stop()
    $codes += $code
    $lat   += [math]::Round($sw.Elapsed.TotalSeconds, 2)
    if ($code -ne 200) {
      $snippet = ($txt -replace '\s+', ' ')
      if ($snippet.Length -gt 160) { $snippet = $snippet.Substring(0, 160) }
      $err += "[$code] $snippet"
    }
    Start-Sleep -Milliseconds 400
  }

  $ok     = ($codes | Where-Object { $_ -eq 200 }).Count
  $sorted = $lat | Sort-Object
  $p50    = if ($sorted.Count) { $sorted[[math]::Floor(($sorted.Count - 1) / 2)] } else { $null }
  $results += [pscustomobject]@{
    model      = $m
    ok         = "$ok/$N"
    codes      = ($codes -join ",")
    p50s       = $p50
    maxs       = ($lat | Measure-Object -Maximum).Maximum
    err_sample = ($err | Select-Object -First 1)
  }
  Write-Output ("{0,-32} {1,5}  codes={2,-16} p50={3}s max={4}s {5}" -f $m, "$ok/$N", ($codes -join ","), $p50, ($lat | Measure-Object -Maximum).Maximum, ($err | Select-Object -First 1))
}
$results | ConvertTo-Json -Depth 5
