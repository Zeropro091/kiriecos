$ErrorActionPreference = 'Stop'
$dir = 'C:\kiri\backups'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$f = Join-Path $dir ('kiri-' + (Get-Date -Format 'yyyyMMdd-HHmm') + '.dump')
docker exec dgtlz-postgres-1 pg_dump -U dgtlz -d kiri -Fc -f /tmp/k.dump
docker cp dgtlz-postgres-1:/tmp/k.dump $f | Out-Null
docker exec dgtlz-postgres-1 rm -f /tmp/k.dump
Get-ChildItem $dir -Filter *.dump | Sort-Object LastWriteTime -Descending | Select-Object -Skip 7 | Remove-Item -Force
$len = (Get-Item $f).Length
Write-Output "BACKUP_OK $f $len bytes"
