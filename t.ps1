$body = '{"username":"123","password":"123123"}'
foreach ($u in @('http://localhost:4101/api/v1/operator/login','http://localhost:3100/api/v1/operator/login')) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri $u -Method POST -ContentType 'application/json' -Body $body -TimeoutSec 15
    Write-Output ("OK " + $u + " " + $r.StatusCode + " " + $r.Content.Substring(0,[Math]::Min(120,$r.Content.Length)))
  } catch {
    Write-Output ("ERR " + $u + " " + $_.Exception.Message)
  }
}
Write-Output "--- operator page ---"
try { $p = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3100/operator' -TimeoutSec 10; Write-Output ("page " + $p.StatusCode) } catch { Write-Output ("page ERR " + $_.Exception.Message) }
