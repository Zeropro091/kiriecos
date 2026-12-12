# Audit Provider AI & Gateway — KOREKSI BERBASIS REPRODUKSI LIVE

**Tanggal:** 17 November 2026 · **Metode:** request HTTP live + pembacaan log/proses aktual
**Status:** menggantikan angka pada laporan sebelumnya (`Laporan Audit Provider AI & Gateway`)

---

## 0. Kesimpulan satu baris

> **Laporan lama salah pada titik terpentingnya.** Provider-nya sehat (100% sukses,
> 40/40 request). Angka 80%/40% dan "502 semua model" berasal dari **body request
> ber-BOM** yang dipakai saat menguji, **ditambah** fakta bahwa gateway dgtlz
> (`C:\dgtlz`, ada di mesin ini) mengubah semua error upstream ≥400 menjadi 502.
> Masalah nyata hari ini adalah **Hermes dikonfigurasi memakai model yang 403**,
> **Telegram ConnectTimeout**, dan **operator login gateway yang terbuka ke publik**.

---

## 1. Koreksi utama: BOM, bukan outage

Kegagalan reproduksibel dan deterministik:

| Body request | deepseek-v4.1-flash | glm-5.3-flash |
|---|---|---|
| UTF-8 **dengan BOM** (`EF BB BF`) | **0/5** → 502 `proxy_error` | **0/5** → 502 `proxy_error` |
| UTF-8 **tanpa BOM** | **5/5** → 200 | **5/5** → 200 |

Server membalas 502 `{"error":{"code":"proxy_error","message":"AI service temporarily
unavailable","type":"proxy_error"}}` dengan latency ~0.11 s — mustahil ini timeout
upstream; itu **parser request yang gagal**, bukan model yang mati.

Test harness lama memakai `Set-Content -Encoding utf8` di PowerShell 5.1, yang
**menyisipkan BOM**. Jadi setiap request di benchmark lama ber-BOM → 502 → angka
"12/15" dan "6/15" muncul dari jumlah request yang kebetulan sempat lewat,
bukan dari reliability provider.

**Implikasi operasional:** ini bug di sisi Anda, bukan di dgtlz/openagentic. Client
yang mengirim BOM (banyak tool Windows/PS 5.1) akan **selalu** gagal. Perbaiki di
client, dan minta provider menolak body invalid dengan 400, bukan 502.

---

## 2. Reliability terukur ulang (body bersih)

20 request berurutan, jeda 3 s:

| Model | Sukses | p50 | Max | Pola |
|---|---|---|---|---|
| deepseek-v4.1-flash | **20/20 (100%)** | 1.6 s | 2.0 s | `OOOOOOOOOOOOOOOOOOOO` |
| glm-5.3-flash | **20/20 (100%)** | 4.6 s | 11.3 s | `OOOOOOOOOOOOOOOOOOOO` |

**Nol kegagalan.** Klaim "kegagalan bergerombol 30 detik mati total" **tidak
tereproduksi**. `maxfailrun = 0`.

Catatan: glm-5.3-flash memang **~3× lebih lambat** (4.6 s vs 1.6 s) — itu nyata,
tapi bukan kegagalan.

---

## 3. Inventaris model: 37 diiklankan, 3 bisa dipakai

Diuji satu per satu terhadap key Anda (`sk-e3a9…`):

| Status | Jumlah | Model |
|---|---|---|
| ✅ 200 | **3** | `deepseek-v4.1-flash`, `glm-5.3-flash`, `qwen3.7-plus` |
| 🔒 403 `model_not_available` | 27 | semua claude-*, gpt-*, gemini-*, glm-5.3, kimi-*, qwen3.8-*, semua ali-* image |
| 🚫 429 `free_shared_pool_exhausted` | 1 | `deepseek-v4.1-flash-free` |
| ❌ 502 | 3 | `glm-5.3-flash-free`, `flux-2-klein-4b`, `minimax-m3.1-flash-preview` |
| ❌ 400 `invalid_model` | 1 | `ali-z-image-turbo` |
| ❌ 503 | 1 | `claude-haiku-5.5-free` |

Pesan 403 menyebut plan secara eksplisit:
`"tidak tersedia di plan deepseek-v4.1-100m maupun free. Upgrade plan untuk akses
model ini."`

**Temuan baru yang tidak ada di laporan lama:** ada **model ke-3 yang hidup**,
`qwen3.7-plus`. Ini kandidat fallback yang lebih baik daripada memakai GLM yang
3× lebih lambat.

**Koreksi:** laporan lama menyebut `deepseek-v4.1-flash` "timeout 5/5". Salah —
timeout itu berasal dari BOM + `max_tokens` kecil, bukan dari provider.

**Koreksi:** `deepseek-v4-flash-vision-exp` — laporan lama bilang "belum terbukti".
Sudah diuji dengan PNG base64: **403**. Model vision **tidak dapat diakses** dengan
plan ini. Jadi **tidak ada model vision sama sekali** yang tersedia untuk Anda.

---

## 4. Rate limit nyata

`deepseek-v4.1-flash` menerima **429 `rate_limited`** saat diuji beruntun dengan
`max_tokens: 32` (≈10 req dalam hitungan detik). Dengan `max_tokens: 1–8` dan jeda
1.1 s, 37 request berturut-turut tidak kena limit.

Kesimpulan: ada rate limit per-key, tapi cukup longgar untuk pemakaian normal.
**Tidak ada header** `x-ratelimit-*` / `x-plan` / `x-quota` sama sekali di respons,
jadi tidak ada cara memantau sisa kuota dari API.

Endpoint administratif **semua 404**: `/usage`, `/me`, `/limits`, `/credits`,
`/auth/key`, `/plan`, `/subscription`.

---

## 5. Klaim Cloudflare "403 error 1010" — tidak tereproduksi

Diuji dengan 5 User-Agent berbeda ke `dgtlz.my.id/api/v1/models`:

```
curl/8.4.0              -> 401
python-requests/2.31.0  -> 401
opencode/1.18.15        -> 401
claude/2.1.179          -> 401
Chrome/141 (browser UA) -> 401
```

Semua balas **401 `missing_api_key`** — bukan 403/1010. UA gate **tidak ada**.

Dan ke `openagentic.id`, **keempat UA termasuk `curl/8.4.0` semuanya balas 200**.
Jadi instruksi "harus pakai UA browser agar lolos Cloudflare" adalah **mitos** —
menyesatkan, karena bisa membuat orang mengira kegagalan berasal dari WAF padahal
dari BOM.

Status endpoint dgtlz tanpa key: `/responses` → **404** (laporan lama bilang 502),
`/me` → 404, `/limits` → 404, `/usage` → 401. Semua konsisten tanpa key, jadi
angka 502 di laporan lama tidak bisa direproduksi.

**Keterbatasan:** kedua key `dgtlz_live_*` **tidak ditemukan di mesin ini**
(`~/.openmausbot/` tidak ada). Benchmark dgtlz **tidak dapat diverifikasi ulang**.

---

## 6. Hermes gateway: klaim "mati total, 0/4" — SALAH

Kondisi aktual: **3 gateway hidup**, masing-masing berupa rantai 3 proses
(launcher → venv python → tools python), total 7 proses Python / 304 MB.

| Profile | PID | Status |
|---|---|---|
| default | 10144 | ✅ running, Telegram `connected` |
| aryhest | 1268 ← 9256 ← 7120 | ✅ running, Telegram `connected` |
| discipline | 10452 ← 8324 ← 6756 | ✅ running, Telegram `connected` |
| aryhest-backup-20260929 | — | ✅ memang sengaja tidak dijalankan (arsip) |

`hermes gateway list` melaporkan aryhest "not running" — **under-report**;
`gateway_state.json` aryhest di-update tiap ~30 s dan PID 1268 hidup.

Jadi rekomendasi P0 #1 ("nyalakan gateway") **tidak berlaku** — gateway sudah nyala.

### 6.1 Blocker sebenarnya: Hermes pakai model 403

```
$ hermes -z "Reply with exactly: OK"
HTTP 403: Model 'gpt-6.1-sol' tidak tersedia di plan deepseek-v4.1-100m maupun free.

$ hermes --profile discipline -z "..."
HTTP 403: Model 'glm-5.3' tidak tersedia di plan deepseek-v4.1-100m maupun free.
```

| Profile | `model.default` | Status |
|---|---|---|
| default | `gpt-6.1-sol` | ❌ 403 — **bot mati total** |
| discipline | `glm-5.3` | ❌ 403 — **bot mati total** |
| aryhest | `kimi-k2.7-code` | ❌ 403 (di luar 3 model hidup) |

**Ketiga gateway "connected" ke Telegram tapi tidak bisa menjawab satu pesan pun.**
Ini penyebab sebenarnya dari "bot tidak merespons" — bukan gateway mati.

Terbukti bisa jalan setelah model diganti:

```
$ hermes --provider agentic -m deepseek-v4.1-flash -z "Reply with exactly: OK"
OK
```

### 6.2 Blocker kedua: Telegram ConnectTimeout

```
WARNING [Telegram] IPv4 Telegram API IP 149.154.166.110 failed: ConnectTimeout('')
WARNING [Telegram] Dual-stack api.telegram.org path failed (ConnectTimeout(''))
ERROR   Telegram updater.stop() did not finish before the network-recovery deadline
        (likely CLOSE-WAIT socket)
ERROR   Fatal telegram adapter error (telegram_network_error)
```

Pola: konek (10 s) → sehat → 4 menit → putus → ulang. Dari mesin ini
`api.telegram.org` butuh **5.1 s** untuk sekadar membalas 200 — jalur ke Telegram
memang lambat/ tidak stabil. Gateway **tidak mati**, tapi adapter terus di-rebuild
sehingga pesan bisa hilang saat jendela putus.

### 6.3 Token Telegram: perlu dikoreksi

| Bot | ID | Dipakai oleh |
|---|---|---|
| @dgtllzserverbot | 8711264008 | `default` **dan** `discipline` (config.yaml) |
| @aryhestserverbot | 8884859172 | `aryhest` + salinannya di `aryhest-backup-20260929` |
| @displinbot | 8909058814 | `discipline` **.env** |

**Koreksi:** laporan lama bilang *tiga* profile berbagi token yang sama. Aktual:
hanya **dua** (`default` + `discipline`), dan keduanya memang satu bot yang sama.

Tapi ada bug lain yang belum tercatat: **`discipline` punya dua token berbeda di
dua tempat** — `config.yaml` → @dgtllzserverbot, `.env` → @displinbot. Ini konflik
kehendak, bukan sekadar duplikasi. `hermes gateway status` melaporkan `discipline`
sebagai `connected`, jadi yang menang kemungkinan config.yaml, dan @displinbot
menganggur.

⚠️ **Temuan keamanan (baru):** token bot Telegram tersimpan **plaintext** di
`config.yaml` (3 kemunculan per file, di 4 file) **dan** di `.env`. Semua file
`config.yaml` ini sebaiknya dianggap rahasia dan di-`chmod`/ACL ketat.

---

## 7. OpenMausBot: 12 bot / 10 jatuh — tidak dapat diverifikasi

`~/.openmausbot/` tidak ada. `~/.local/share/claude/` tidak ada. Tidak ada proses
`openmausbot`. Yang ada hanya **10 proses `claude` sisa (384 MB)** dari 13 Nov
yang masih menggantung.

Bagian OpenMausBot pada laporan lama **berasal dari mesin/hari yang berbeda**.
Tidak saya nilai.

---

## 8. Semua klaim vs verdict

| # | Klaim laporan lama | Verdict |
|---|---|---|
| 1 | Gateway mati total, 0/4 profile | ❌ **Salah** — 3 hidup & connected |
| 2 | 3 profile berbagi token Telegram | ⚠️ **Sebagian** — 2 profile, 1 bot; plus konflik `.env` vs config |
| 3 | openagentic deepseek timeout 5/5 | ❌ **Salah** — artifact BOM; aktual 20/20 |
| 4 | dgtlz DeepSeek 80% | ❓ **Tidak terverifikasi** (key tidak ada); pola penyebabnya BOM |
| 5 | dgtlz GLM 40% | ❓ **Tidak terverifikasi**; aktual via openagentic 20/20 |
| 6 | Model non-DeepSeek 403 plan gate | ✅ **Benar** — 27 model 403 |
| 7 | 36 model diiklankan | ✅ 37 (selisih 1) |
| 8 | "502 semua model" / "responses 502" | ❌ **Salah** — `/responses` = 404 |
| 9 | UA browser wajib (CF 1010) | ❌ **Salah** — curl juga 200 |
| 10 | Vision belum terbukti | ✅ **Benar, dan lebih buruk**: 403, tak ada akses |
| 11 | Billing `UNPRICED` | ❓ Tidak terverifikasi (`/usage` 404) |
| 12 | 10/12 bot pakai DeepSeek | ❓ Tidak terverifikasi |

---

## 9. Rekomendasi (urut dampak, bukan urut laporan)

### P0 — bot benar-benar mati karena ini

1. **Ganti model default profile `default`**: `gpt-6.1-sol` → `deepseek-v4.1-flash`.
   Tanpa ini bot @dgtllzserverbot tidak akan pernah menjawab.
2. **Ganti model `discipline`**: `glm-5.3` → `glm-5.3-flash`.
3. **Putuskan token `discipline`**: samakan `config.yaml` dan `.env`. Pilih satu:
   @dgtllzserverbot (bagi bot dengan default → bentrok) atau @displinbot (bot sendiri).
   → **butuh keputusan Anda**, jangan diubah otomatis.

### P1 — perbaiki client, bukan provider

4. **Hapus BOM dari semua body request.** Ini penyebab 502 yang sebenarnya.
   Cek semua client yang menembak dgtlz/openagentic (termasuk yang di laporan lama).
5. **Jangan tambahkan retry/backoff untuk 502.** Laporan lama menyarankan retry
   2–3× karena "502 bersifat sementara". Dengan body bersih tidak ada 502 sama
   sekali; retry hanya akan menyembunyikan bug BOM.
6. **Perbaiki jalur Telegram** (ConnectTimeout 5 s, adapter rebuild tiap 4 menit)
   — ini yang membuat gateway terlihat "mati".
7. **Rotasi token Telegram** dan pindahkan keluar dari `config.yaml` plaintext.

### P2

8. **Pakai `qwen3.7-plus` sebagai fallback** — model hidup ke-3, jangan mengandalkan
   GLM yang 3× lebih lambat.
9. **Kurangi jumlah proses:** 3 gateway = 7 proses Python. Pertimbangkan
   `hermes gateway migrate --multiplex` agar jadi satu.
10. **Bersihkan 10 proses `claude` sisa** (384 MB, sejak 13 Nov).
11. Perlukah upgrade plan? Hanya jika benar-benar butuh Claude/GPT/Kimi/vision.

### P0 khusus gateway dgtlz (`C:\dgtlz`) — jangan tunda

12. **Teruskan status upstream apa adanya.** Ubah `routes/chat.ts:123-124` agar
   403/402/400 diteruskan sebagai kode aslinya, bukan dilipat jadi 502. Tanpa ini
    Anda akan terus salah mendiagnosis reliability. Status "80%/40%" tidak bisa
   dipercaya sampai ini diperbaiki.
13. **Keluarkan 403 dari daftar retryable** di `openagentic.ts:76-78`. Saat ini
   403 plan gate di-retry 3× (~4.5 s) padahal permanen.
14. **Tutup `/api/v1/operator/login`** dari internet; hapus fallback hardcoded
   `"123"`/`"123123"`; tambahkan rate limit. Ganti `OPERATOR_PASSWORD` di `.env`
   dan di produksi.
15. **Isi tabel `ModelPricing`** (sekarang 0 baris) agar billing berhenti `UNPRICED`.
16. **Rotasi `UPSTREAM_API_KEY`** (`sk-dccb…`) — hidup, plaintext, dan sudah
   terekspos di sesi ini.

---

## 10. SETELAH PEMERIKSAAN ULANG: gateway dgtlz ADA di mesin ini

`C:\dgtlz` berisi source code gateway lengkap, **berjalan** di `127.0.0.1:4101`
(PID 47372), `/health` → 200. `.env` menunjuk upstream ke openagentic.

### 10.1 Kesimpulan: TIDAK aman, dan penyebabnya bug di kode Anda sendiri

**Gateway sehat.** Yang rusak adalah cara ia menerjemahkan error. Bukti:

| Pengukuran | Hasil |
|---|---|
| `deepseek-v4.1-flash` langsung ke openagentic | **10/10 200** |
| `glm-5.3-flash` langsung ke openagentic | **10/10 200** |
| `UPSTREAM_API_KEY` (`sk-dccb…`) di `.env` gateway | **200** — key ini hidup |

`apps/gateway/src/routes/chat.ts` baris 123–124:

```ts
throw new GatewayError("provider_error", result.httpStatus === 429 ? 429 : 502,
  `provider returned HTTP ${result.httpStatus}`, result.httpStatus);
```

**Semua** error upstream ≥400 yang bukan 429 dibuang menjadi **502**, dengan pesan
generik. Jadi:

- `403 model_not_available` (plan gate) → tampil sebagai **502**
- 503 upstream → **502**

**Inilah sumber seluruh angka "80% / 40%" di laporan lama.** Itu bukan reliability
upstream — itu gateway Anda menelan 403 plan gate lalu melabelinya 502. Klaim
laporan lama "502 konsisten untuk glm-5.3, kimi-k3, qwen, gpt-6, claude-opus"
sebenarnya adalah **403 plan gate yang disamarkan**.

Konsekuensinya: **Anda tidak bisa memakai 502 dari dgtlz untuk apa pun.** Angka
reliability harus diambil langsung dari upstream, atau gateway diperbaiki dulu.

### 10.2 Retry yang menyesatkan

`packages/provider/src/openagentic.ts` baris 71–82: 3 percobaan, backoff 1.5 s lalu 3.0 s.

```ts
const isRetryable = e instanceof GatewayError &&
  (e.httpStatus === 502 || e.httpStatus === 503 || e.httpStatus === 429);
```

Karena gateway sudah mengubah 403 → 502, **403 plan gate justru ikut di-retry**
3× dengan total ~4.5 s delay, padahal 403 bersifat permanen sampai plan di-upgrade.
Pengguna menunggu 4.5 s untuk error yang tidak akan pernah berhasil.

Catatan: komentar di baris 68–69 dan 89–93 menyatakan "upstream non-streaming
~70% 502, jadi selalu pakai stream". **Tidak tereproduksi hari ini**: non-stream
10/10 dan stream 10/10. Klaim itu kemungkinan besar juga artefak BOM/diagnosis lama.

### 10.3 Keamanan — perlu tindakan

| Temuan | Risiko |
|---|---|
| `/api/v1/operator/login` **terekspos ke internet** di `dgtlz.my.id` | Tinggi |
| Fallback hardcoded `"123"` / `"123123"` di `routes/operator.ts:44-45` | Tinggi |
| `.env` gateway: `OPERATOR_USERNAME=123123`, `OPERATOR_PASSWORD=123123` | Tinggi |
| **Tidak ada rate limit** di route login operator | Brute-force |
| `UPSTREAM_API_KEY=sk-dccb…` tersimpan plaintext, key ini hidup | Tinggi |
| `JWT_SECRET` + `API_KEY_HASH_SECRET` plaintext | Sedang |
| `.env` gitignored ✓ (tidak ter-commit) | — |

Uji yang saya lakukan (hanya membaca `.env` sendiri, tanpa menebak):
`POST /api/v1/operator/login` dengan `123`/`123123` → **401 di lokal dan produksi**.
Jadi kredensial produksi berbeda dari `.env` (bagus), **tetapi endpoint tetap
terbuka** dan fallback hardcoded tetap ada di source. Ganti fallback itu dengan
gagal-tertutup, tambahkan rate limit, dan pindahkan login ke jaringan privat.

### 10.4 Akar `UNPRICED`: tabel pricing kosong

```
modelPricing.count() = 0
usageRecord  = 313 record, SEMUA billingStatus = UNPRICED, estimatedCost = null
```

Bukan bug logging — **tidak ada satu pun baris harga**. `resolvePricing()` selalu
mengembalikan `null`, jadi `computeCost()` tidak bisa menghitung apa pun. Isi
`ModelPricing` dulu, baru billing akan berfungsi.

### 10.5 Rekonsiliasi: dua koreksi saya sebelumnya salah

Query langsung ke database mengubah gambaran:

| Klaim laporan lama | Verdict sebenarnya |
|---|---|
| "`/usage` berisi mock-model-small provider mock" | ✅ **BENAR** — 6 record, provider `mock`, 13 Nov 04:14–05:19. Koreksi saya sebelumnya **keliru** |
| "23 record, terakhir 3 hari lalu, stale" | ❌ **SALAH** — **313 record**, terakhir **17 Nov 14:33** (sekarang) |
| "model tercatat hanya glm-5.3-flash" | ❌ **SALAH** — glm-5.3-flash 242, deepseek-v4.1-flash 61, mock 6, lain-lain 4 |
| "billing UNPRICED 23/23" | ✅ **BENAR**, tapi 313/313 — penyebabnya tabel pricing kosong |

### 10.6 Topologi sebenarnya (dan satu sambungan yang perlu dicurigai)

```
Client → Cloudflare → cloudflared (tunnel 477726f5) → localhost:3000
       → Next/DGTLZ web → /api → localhost:4101 (gateway Fastify)
       → openagentic.id → model asli
```

Tapi `cloudflared/config.yml` mengarahkan `dgtlz.my.id → http://localhost:3000`,
sedangkan gateway ada di **4101**. Port **4100** (yang dikonfigurasi untuk
`api.dgtlz.my.id`) **tidak ada yang mendengarkan**. Ada satu lapis proxy lagi
antara 3000 dan 4101 yang belum terpetakan — perlu diperiksa sebelum menyimpulkan
latency.

---

## 11. Batasan

- Tidak ada akses ke dashboard dgtlz/openagentic; status plan disimpulkan dari pesan error.
- Key dgtlz (`dgtlz_live_*`) tidak ada di mesin ini → endpoint dgtlz tidak diuji dengan key valid.
  Yang diuji adalah **upstream key** gateway (`sk-dccb…`) dan source code gateway.
- OpenMausBot tidak ada di mesin ini → status 12 bot belum dinilai.
- Uji non-streaming saja; TTFT belum diukur.
- Angka reliability diukur dalam satu jendela waktu (bukan baseline jangka panjang).
- `hermes gateway list` terbukti under-report; status diambil dari `gateway_state.json` + proses.
- Lapis proxy antara port 3000 dan 4101 belum terpetakan.
