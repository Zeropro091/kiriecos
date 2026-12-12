# Benchmark reliability provider OpenAI-compatible.
# Body ditulis sebagai byte UTF-8 tanpa BOM (BOM memicu 502 di openagentic.id).
param(
  [string]$BaseUrl = "https://openagentic.id/api/v1",
  [string]$ApiKey,
  [string]$ModelList,   # comma-separated, e.g. "a,b,c"
  [int]$N = 8,
  [int]$MaxTokens = 8,
  [int]$TimeoutSec = 60,
  [string]$UserAgent = "opencode/1.18.15"
)

$modelArray = $ModelList -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }

$results = @()
foreach ($m in $modelArray) {
  $codes = New-Object System.Collections.ArrayList
  $lat   = New-Object System.Collections.ArrayList
  $notes = New-Object System.Collections.ArrayList

  for ($i = 1; $i -le $N; $i++) {
    $json = '{"model":"' + $m + '","messages":[{"role":"user","content":"Reply with exactly: OK"}],"max_tokens":' + $MaxTokens + ',"stream":false}'
    $bytes = [Text.Encoding]::UTF8.GetBytes($json)
    $bodyFile = Join-Path $env:TEMP "bench-body-$([guid]::NewGuid().ToString('N')).json"
    [IO.File]::WriteAllBytes($bodyFile, $bytes)

    $sw = [Diagnostics.Stopwatch]::StartNew()
    $rw = curl.exe -s -o "$env:TEMP\bench-resp.json" -w "%{http_code} %{time_total}" --max-time $TimeoutSec `
            -H "Authorization: Bearer $ApiKey" -H "Content-Type: application/json" `
            -H "Accept: application/json" -H "User-Agent: $UserAgent" `
            -X POST --data-binary "@$bodyFile" "$BaseUrl/chat/completions" 2>$null
    $sw.Stop()
    Remove-Item $bodyFile -ErrorAction SilentlyContinue

    $parts = "$rw" -split '\s+'
    $code  = [int]$parts[0]
    [void]$codes.Add($code)
    [void]$lat.Add([math]::Round([double]$parts[1], 2))

    if ($code -ne 200) {
      $t = Get-Content "$env:TEMP\bench-resp.json" -Raw -ErrorAction SilentlyContinue
      if ($t) {
        $c = $null
        try { $c = ($t | ConvertFrom-Json).error.code } catch { }
        if ($c) { [void]$notes.Add("$code/$c") } else { [void]$notes.Add("$code") }
      } else { [void]$notes.Add("$code") }
    }
    Start-Sleep -Milliseconds 250
  }

  $ok      = ($codes | Where-Object { $_ -eq 200 }).Count
  $s       = $lat | Sort-Object
  $p50     = if ($s.Count) { $s[[math]::Floor(($s.Count - 1) / 2)] } else { 0 }
  $max     = ($lat | Measure-Object -Maximum).Maximum
  $errSum  = ($notes | Group-Object | ForEach-Object { "$($_.Name)x$($_.Count)" }) -join " "

  $row = [pscustomobject]@{
    model = $m
    ok    = "$ok/$N"
    pct   = [math]::Round(100 * $ok / $N)
    p50   = $p50
    max   = $max
    err   = $errSum
  }
  $results += $row
  Write-Output ("{0,-26} {1,5} ({2,3}%)  p50={3,5}s max={4,5}s  {5}" -f $m, $row.ok, $row.pct, $p50, $max, $errSum)
}

Write-Output ""
Write-Output "=== JSON ==="
$results | ConvertTo-Json -Depth 4
