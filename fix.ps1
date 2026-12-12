$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$p = 'C:\dgtlz\apps\web\src\app\operator\console\crm.tsx'
$s = [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8)
$old = '      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },'
$new = '      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },'
if ($s -notmatch [regex]::Escape($old)) { throw 'HEADER_LINE_NOT_FOUND' }
[IO.File]::WriteAllText($p, $s.Replace($old, $new), $utf8)
Write-Output 'CRM_HEADER_FIXED'
