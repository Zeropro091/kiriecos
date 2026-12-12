# 🌐 Laporan Cloudflare Tunnel — `dgtlz.my.id`

> **Proyek:** DGTLZ (rebrand) — routing domain `dgtlz.my.id` via Cloudflare Tunnel
> **Tanggal eksekusi:** 12 November 2026 (01:04 – 01:45 waktu server, UTC−08:00)
> **Lingkup:** tunnel `lensa` (`f5fca03f…`), tunnel `kiri` (`7da7469b…`), tunnel `dgtlz` (`477726f5…`)
> **Status akhir:** `dgtlz.my.id` ✅ live · `www.dgtlz.my.id` ✅ live · `api.dgtlz.my.id` ⏳ menunggu 1 record DNS
> **Dieksekusi oleh:** [jayamteam.com](https://jayamteam.com)

---

## 1. Ringkasan Eksekusi

| # | Item | Hasil | Status |
|---|---|---|---|
| 1 | Verifikasi tunnel Cloudflare yang berjalan (proses, service, pm2) | 3 tunnel aktif: `kiri`, `lensa`, `dgtlz` | ✅ |
| 2 | Validasi ingress config `~\.cloudflared\config.yml` (tunnel `lensa`) | 7 rule valid, termasuk 3 hostname DGTLZ | ✅ |
| 3 | Identifikasi penyebab respons **200/404 bergantian** | 2 connector `lensa` dengan config berbeda (1 proses basi) | ✅ |
| 4 | Hentikan connector basi (`cc8b7530`, PID 13268) | Connector lama hilang, sisa 1 connector bersih | ✅ |
| 5 | Uji konsistensi `dgtlz.my.id` & `www` | **10/10 request = HTTP 200** | ✅ |
| 6 | Uji origin API `:4100` | `GET /api/health` → **200** | ✅ |
| 7 | Record DNS `api.dgtlz.my.id` | **Belum ada** — perlu dibuat dari dashboard | ⏳ |

---

## 2. Topologi Tunnel

Semua tunnel berada di akun Cloudflare `d3d011a5a7b2beb4e1faf09e23965dab`.

| Tunnel | ID | Dijalankan oleh | Config | Ingress utama |
|---|---|---|---|---|
| `lensa` | `f5fca03f-1c0b-46bf-b0b8-7448e57275ca` | pm2 `cloudflare-tunnel` (PID 19364) | `C:\Users\JayamAirways\.cloudflared\config.yml` | lensainsignia.com → :3003 · kiriproject.id / www → :4000 · **dgtlz.my.id / www / api → :3000 / :4100** |
| `kiri` | `7da7469b-0574-4d90-8e94-f85dd356f58b` | pm2 `kiri-tunnel` (PID 52268) | `C:\kiri\cloudflared\config.yml` | kiriproject.id / www → :4000 · kiri.lensainsignia.com → :4000 |
| `dgtlz` | `477726f5-2da9-473b-b90d-ff35abbe2386` | pm2 `dgtlz-tunnel` (PID 43460) + proses orphan (PID 42484) | `C:\dgtlzrebrand\cloudflared\config.yml` | dgtlz.my.id / www / api → :3000 / :4100 (kini redundan) |

**Arah akhir yang disepakati:** DNS zone `dgtlz.my.id` → CNAME ke
`f5fca03f-1c0b-46bf-b0b8-7448e57275ca.cfargotunnel.com` (proxied), sehingga dilayani tunnel `lensa`.

```mermaid
flowchart LR
    U[Pengunjung] --> CF[Cloudflare Edge<br/>SIN]
    CF -->|CNAME cfargotunnel| T[lensa f5fca03f]
    T -->|dgtlz.my.id & www| A[localhost:3000<br/>Vite / DGTLZ app]
    T -->|api.dgtlz.my.id| B[localhost:4100<br/>DGTLZ API]
    T -->|kiriproject.id| C[localhost:4000<br/>KIRI app]
```

---

## 3. Kronologi & Temuan

### 3.1 Kondisi awal
- Cloudflared **v2026.6.0** terpasang sebagai service Windows `Cloudflared agent` (Automatic, Running) **dan** beberapa instance pm2 — total 5–6 proses `cloudflared.exe`.
- `dgtlz.my.id` **belum punya record apex**, `www` punya record tetapi menghasilkan **HTTP 530 / error 1016 (Origin DNS error)**, `api` belum ada.
- `C:\Users\JayamAirways\.cloudflared\cert.pem` ternyata berisi **Argo Tunnel token** (bukan cert.pem biasa), dengan scope **hanya zone `lensainsignia.com`** (`zoneID 73c29a5d…`) — sehingga `cloudflared tunnel route dns` **tidak bisa** menulis DNS ke zone `my.id`. Perintah tersebut justru menambahkan suffix zone: `dgtlz.my.id.lensainsignia.com`.

### 3.2 Penemuan utama — respons 200/404 bergantian
Setelah record apex & `www` dibuat, hasil uji tidak konsisten:

```
apex 200 | www 200
apex 200 | www 404
apex 404 | www 200
```

Penyebab: tunnel `lensa` memiliki **dua connector** yang hidup bersamaan:

| Connector | Dibuat | Proses | Config saat load |
|---|---|---|---|
| `cc8b7530-1bb2-…` | 2026-10-06 10:51Z | PID 13268 (cmd elevated) | **lama — belum ada rule dgtlz** → catch-all `http_status:404` |
| `bd37a6cb-0037-…` | 2026-11-12 09:09Z | PID 19364 (pm2) | baru — sudah ada rule dgtlz |

Cloudflare membagi request ke kedua connector, sehingga sebagian request jatuh ke catch-all 404.
Config di disk sudah benar (`mtime 09:08:34Z`, connector baru start `09:08:57Z`), tetapi **proses lama tetap memegang config lamanya di memori** — cloudflared tidak memuat ulang config secara hot.

### 3.3 Catatan versi
Seluruh connector melaporkan versi **2026.6.0**, sementara Cloudflare menyarankan **2026.10.7**.

---

## 4. Tindakan Perbaikan

1. **Backup config** sebelum perubahan:
   `C:\Users\JayamAirways\.cloudflared\config.yml.bak-20261112-011833`
2. **Validasi ingress** (tanpa mengubah apa pun):
   ```powershell
   cloudflared tunnel ingress validate
   cloudflared tunnel ingress rule https://api.dgtlz.my.id
   ```
   Hasil: rule #3/#4/#5 cocok ke `:3000`, `:3000`, `:4100`.
3. **Hentikan connector basi** `cc8b7530` (PID 13268). Proses berjalan elevated, sehingga eksekusi dilakukan via PowerShell dengan **UAC**:
   ```powershell
   Start-Process powershell.exe -Verb RunAs `
     -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File <script>"
   ```
   Hasil: `KILLED`.
4. **Verifikasi connector** — tunnel `lensa` kini hanya punya `bd37a6cb` (1 connector, 3 edge: 2×dps01, sin12, sin14).

> Catatan: rule ingress DGTLZ pada config `lensa` sudah ada sejak 01:08 (dibuat sebelum eksekusi); pekerjaan ini memastikan **connector yang melayani traffic benar-benar memakai config tersebut**.

---

## 5. Verifikasi

### 5.1 Uji konsistensi (10 putaran)
```
konsisten 200: 10/10   (dgtlz.my.id + www.dgtlz.my.id)
```

### 5.2 Snapshot akhir (12 Nov 2026 01:43 waktu server)

| Hostname | DNS | HTTP | Waktu |
|---|---|---|---|
| `dgtlz.my.id` | proxied `172.67.161.36`, `104.21.9.176` | **200** | 0.29 s |
| `www.dgtlz.my.id` | proxied `104.21.9.176`, `172.67.161.36` | **200** | 0.23 s |
| `api.dgtlz.my.id` | **tidak ada record** | — | — |
| `kiriproject.id` | proxied | **200** | 0.24 s |
| `kiri.lensainsignia.com` | proxied | **200** | 0.26 s |

Konten `www.dgtlz.my.id`:
```
<title>DGTLZ — Kami Bangun Ecosystem Digital Bisnis Kamu</title>
Server: cloudflare
CF-RAY: …-SIN
```

### 5.3 Origin lokal
| Endpoint | Hasil |
|---|---|
| `http://localhost:3000` | 200 |
| `http://localhost:4100/` | 404 (normal, root API) |
| `http://localhost:4100/api/health` | **200** |
| `http://localhost:4000` | 200 |

---

## 6. Pekerjaan Tersisa (butuh akses dashboard)

Token Cloudflare di mesin ini **tidak punya akses tulis ke zone `dgtlz.my.id`**, jadi record berikut harus dibuat manual:

| Type | Name | Target | Proxy | TTL |
|---|---|---|---|---|
| CNAME | `api` | `f5fca03f-1c0b-46bf-b0b8-7448e57275ca.cfargotunnel.com` | **ON** | Auto |

Setelah dibuat, verifikasi:
```powershell
curl.exe -s -o NUL -w "%{http_code}`n" https://api.dgtlz.my.id/api/health
# harapan: 200
```

> `dgtlz.my.id` dan `www` sudah proxied (A record hasil flattening CNAME) — tidak perlu diubah.

---

## 7. Rekomendasi

1. **Hapus/hentikan tunnel `dgtlz` (`477726f5`)** setelah `api` selesai — DNS sudah diarahkan ke `lensa`, jadi tunnel ini redundan dan memakan ~50 MB RAM (2 connector: PID 43460 + 42484).
2. **Upgrade cloudflared 2026.6.0 → 2026.10.7** untuk semua instance, lalu restart service/pm2 satu per satu.
3. **Hindari menjalankan connector ganda** untuk tunnel yang sama dengan config berbeda. Jika butuh redundansi, jalankan 2 connector dengan **file config identik**.
4. **Simpan `cert.pem` yang benar** (account cert) atau API token dengan scope `Zone.DNS:Edit` + `Account:Cloudflare Tunnel:Read`, agar provisioning DNS bisa otomatis. Token yang ada sekarang hanya mencakup `lensainsignia.com`.
5. Pertimbangkan `protocol: http2` pada tunnel `lensa` bila log masih menunjukkan `Failed to dial a quic connection` / `control stream encountered a failure`.
6. Pantau RAM host — sempat menyentuh 86–92%.

---

## 8. Lampiran

### 8.1 Isi `C:\Users\JayamAirways\.cloudflared\config.yml`
```yaml
tunnel: f5fca03f-1c0b-46bf-b0b8-7448e57275ca
credentials-file: C:\Users\JayamAirways\.cloudflared\f5fca03f-1c0b-46bf-b0b8-7448e57275ca.json

ingress:
  - hostname: lensainsignia.com
    service: http://localhost:3003
  - hostname: kiriproject.id
    service: http://localhost:4000
  - hostname: www.kiriproject.id
    service: http://localhost:4000

  # DGTLZ (ditambahkan 12 Nov 2026)
  - hostname: dgtlz.my.id
    service: http://localhost:3000
  - hostname: www.dgtlz.my.id
    service: http://localhost:3000
  - hostname: api.dgtlz.my.id
    service: http://localhost:4100

  - service: http_status:404
```

### 8.2 Perintah diagnosa yang dipakai
```powershell
# proses & service
Get-Process cloudflared | Select Id,StartTime
Get-Service Cloudflared
Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Select ProcessId,ParentProcessId,CommandLine

# daftar tunnel & connector
cloudflared tunnel list
cloudflared tunnel info f5fca03f-1c0b-46bf-b0b8-7448e57275ca

# validasi ingress
cloudflared tunnel ingress validate
cloudflared tunnel ingress rule https://dgtlz.my.id

# uji endpoint
curl.exe -s -o NUL -w "%{http_code}`n" https://dgtlz.my.id
```

### 8.3 Ringkasan pm2 (akhir sesi)
| id | name | pid | uptime | status |
|---|---|---|---|---|
| 1 | `cloudflare-tunnel` | 19364 | 35m | online |
| 5 | `dgtlz-tunnel` | 43460 | 39m | online |
| 3 | `kiri-tunnel` | 52268 | 23D | online |
| 0 | `lin-app` | 58112 | 10D | online |
| 2 | `lin-backup` | 9188 | 35D | online |
| 4 | `oc-telegram` | 84692 | 10D | online |

---

## 9. Kesimpulan

- `dgtlz.my.id` dan `www.dgtlz.my.id` **sudah live** melalui tunnel `lensa` (`f5fca03f`), konsisten 200.
- Akar masalah 404 intermiten adalah **connector basi** yang masih memegang config lama — sudah dihentikan.
- `api.dgtlz.my.id` tinggal **satu record CNAME** dan langsung aktif (origin `:4100` sudah sehat).
- Tidak ada perubahan pada layanan KIRI (`kiriproject.id` tetap 200) selama proses.

---

<div align="center">

**Disusun, dieksekusi, dan diverifikasi oleh**

### JayamTeam

🌐 **[jayamteam.com](https://jayamteam.com)**

_Kamis, 12 November 2026_

</div>
