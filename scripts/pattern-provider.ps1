# Uji pola kegagalan: apakah 502 bergerombol (block) atau tersebar (independent)?
param(
  [string]$BaseUrl = "https://openagentic.id/api/v1",
  [string]$ApiKey,
  [string]$ModelList = "deepseek-v4.1-flash,glm-5.3-flash",
  [int]$N = 20,
  [int]$GapMs = 3000,
  [string]$UserAgent = "opencode/1.18.15"
)
$models = $ModelList -split ',' | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() }
foreach ($m in $models) {
  $seq = New-Object System.Collections.ArrayList
  $lat = New-Object System.Collections.ArrayList
  for ($i = 1; $i -le $N; $i++) {
    $json  = '{"model":"' + $m + '","messages":[{"role":"user","content":"Reply with exactly: OK"}],"max_tokens":8}'
    $f     = Join-Path $env:TEMP "pat-$([guid]::NewGuid().ToString('N')).json"
    [IO.File]::WriteAllBytes($f, [Text.Encoding]::UTF8.GetBytes($json))
    $rw = curl.exe -s -o NUL -w "%{http_code} %{time_total}" --max-time 60 `
            -H "Authorization: Bearer $ApiKey" -H "Content-Type: application/json" `
            -H "User-Agent: $UserAgent" -X POST --data-binary "@$f" "$BaseUrl/chat/completions"
    Remove-Item $f -ErrorAction SilentlyContinue
    $p = "$rw" -split '\s+'
    [void]$seq.Add([int]$p[0]); [void]$lat.Add([math]::Round([double]$p[1], 2))
    Start-Sleep -Milliseconds $GapMs
  }
  $ok      = ($seq | Where-Object { $_ -eq 200 }).Count
  $runs    = (($seq | ForEach-Object { if ($_ -eq 200) { 'O' } else { 'X' } }) -join '')
  # hitung panjang run kegagalan terpanjang
  $maxRun = 0; $cur = 0
  foreach ($c in $runs.ToCharArray()) { if ($c -eq 'X') { $cur++; if ($cur -gt $maxRun) { $maxRun = $cur } } else { $cur = 0 } }
  Write-Output ("{0,-22} {1,2}/{2} ({3,3}%)  maxfailrun={4}  seq={5}" -f $m, $ok, $N, [math]::Round(100*$ok/$N), $maxRun, $runs)
  Write-Output ("{0,-22} lat: {1}" -f "", ($lat -join ' '))
}
