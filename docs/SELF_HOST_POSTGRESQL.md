# Panduan Deployment AIVA SKT

> **Catatan untuk staging dengan PostgreSQL, Nginx, dan Cloudflare Tunnel yang sudah ada:** gunakan `docker-compose.selfhost.yml` versi saat ini. Compose hanya menjalankan app dan backup; tidak membuat PostgreSQL, Caddy, atau `cloudflared`. Atur `DATABASE_URL`, `POSTGRES_*` (untuk backup), `APP_URL`, `INGRESS_NETWORK`, dan `DATABASE_NETWORK` pada `.env`. Pastikan app container dapat menjangkau `postgres_database:5432` melalui `skt-database_default`, dan Nginx container dapat menjangkau alias `aiva-skt-app:3000` melalui `elavoz_staging_default`. Nama network/alias harus dicocokkan dengan `docker network inspect` di server.

> Jika Nginx berjalan langsung di host (bukan container di `elavoz_staging_default`), Compose ini belum memetakan port app ke host. Tambahkan pemetaan loopback yang sesuai atau sambungkan Nginx ke network ingress; jangan mengekspos port app ke publik.

Panduan ini menjelaskan cara menjalankan sistem **AIVA SKT** beserta **Portal Dokumen** di server lokal / on-premise menggunakan **Docker Compose**, **PostgreSQL 16**, **HTTPS internal (Caddy)**, dan **backup otomatis terenkripsi**.

## 1. Prasyarat Server Lokal
- Linux Server (Ubuntu 22.04+ / Debian 12+) atau server internal yang mendukung Docker.
- Docker Engine 24+ dan Docker Compose plugin (`docker compose version`).
- Minimal RAM 4 GB dan ruang penyimpanan SSD sesuai kebutuhan dokumen (disarankan RAID-1 atau NAS untuk folder `./backups`).

## 2. Siapkan File `.env` dan Kunci Enkripsi
Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Buat kunci dan kata sandi acak yang kuat (jangan gunakan nilai contoh):

```bash
# Kunci master AES-256-GCM untuk mengenkripsi data sensitif & file Cloud
openssl rand -base64 48

# Kunci tanda tangan token sesi & 2FA (wajib permanen agar user tidak logout saat restart)
openssl rand -base64 48

# Kata sandi PostgreSQL
openssl rand -base64 24

# Passphrase arsip backup otomatis
openssl rand -base64 32
```

Isi variabel penting di `.env`:
- `VAULT_ENCRYPTION_KEY`: hasil `openssl rand -base64 48`
- `AUTH_TOKEN_SECRET`: hasil `openssl rand -base64 48` (berbeda dari `VAULT_ENCRYPTION_KEY`)
- `ADMIN_PASSCODE`: *(opsional)* kode aktivasi server untuk bootstrap admin pertama
- `POSTGRES_DB`: `aiva_skt`
- `POSTGRES_USER`: `aiva_admin`
- `POSTGRES_PASSWORD`: hasil `openssl rand -base64 24`
- `BACKUP_ENCRYPTION_PASSPHRASE`: hasil `openssl rand -base64 32`
- `BACKUP_RETENTION_DAYS`: `30`
- `SELF_HOST_DOMAIN`: contoh `portal.domainkamu.com` (atau `aiva.local` untuk uji LAN)
- `CADDYFILE`: `Caddyfile` (LAN) atau `Caddyfile.cloudflare` (IP Publik + Cloudflare Origin Cert)
- `TRUST_PROXY`: `2` (untuk Cloudflare + reverse proxy)
- `CLOUDFLARE_TUNNEL_TOKEN`: isi bila memakai Opsi A (Cloudflare Tunnel)
- `PG_SSL`: `false` untuk jaringan Docker internal terisolasi (atau `true` jika PostgreSQL terpisah antar server)

> **Penting:** Simpan salinan `VAULT_ENCRYPTION_KEY`, `AUTH_TOKEN_SECRET`, dan `BACKUP_ENCRYPTION_PASSPHRASE` secara offline (misalnya di password manager offline atau brankas cetak Administrator). Tanpa kunci ini, arsip backup terenkripsi tidak dapat dipulihkan.

## 3. Jalankan Stack Self-Hosted
```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

Periksa status layanan:
```bash
docker compose -f docker-compose.selfhost.yml ps
```

Port PostgreSQL (`5432`) sengaja **tidak dibuka ke jaringan luar** — hanya dapat diakses oleh container aplikasi dan container backup di dalam jaringan internal Docker.

## 4. Deploy ke Publik dengan Subdomain Cloudflare (Windows Server → VM Ubuntu → Docker)

### Opsi A: Cloudflare Tunnel *(Paling Aman — Tanpa Buka Port Router)*
1. Buka **Cloudflare Zero Trust → Networks → Tunnels → Create a tunnel**.
2. Pilih tipe **Cloudflared**, beri nama (misal `aiva-vm-ubuntu`), lalu salin token pada perintah install (**bagian setelah `--token`**).
3. Di menu **Public Hostname** tunnel tersebut, arahkan subdomain kamu:
   - Subdomain: `portal` (contoh hasil: `portal.domainkamu.com`)
   - Service Type: `HTTP`
   - URL: `app:3000`
4. Di VM Ubuntu, buat folder `certs` kosong agar mount volume rapi dan tempel token ke `.env`:
   ```bash
   mkdir -p certs backups
   # Edit .env -> set SELF_HOST_DOMAIN=portal.domainkamu.com & CLOUDFLARE_TUNNEL_TOKEN=...
   ```
5. Jalankan stack dengan profil `tunnel`:
   ```bash
   docker compose -f docker-compose.selfhost.yml --profile tunnel up -d --build
   ```
6. **Tidak perlu port forward 80/443** di router atau Windows Server. IP publik asli server tetap tersembunyi di balik Cloudflare.

### Opsi B: IP Publik + Port Forward 443 + Cloudflare Origin Certificate
1. Di dashboard **Cloudflare → DNS**, buat `A` record untuk subdomain (misal `portal`) ke IP publik kamu dengan status **Proxied (awan oranye aktif)**.
2. Di **SSL/TLS → Origin Server**, buat **Origin Certificate** lalu simpan di VM Ubuntu:
   - `./certs/origin.pem`
   - `./certs/origin.key` (`chmod 600 certs/origin.key`)
3. Atur SSL/TLS mode Cloudflare menjadi **Full (Strict)**.
4. Di `.env`, ubah:
   ```env
   SELF_HOST_DOMAIN=portal.domainkamu.com
   CADDYFILE=Caddyfile.cloudflare
   TRUST_PROXY=2
   ```
5. Forward port `443` dari router/Windows Server ke VM Ubuntu, batasi firewall agar **hanya menerima trafik dari daftar IP resmi Cloudflare**, lalu jalankan:
   ```bash
   docker compose -f docker-compose.selfhost.yml up -d --build
   ```

### Pengaturan Tambahan Wajib di Cloudflare
- Aktifkan **Bot Fight Mode**.
- Tambahkan **Rate Limiting Rule** khusus untuk `/api/auth/login` dan `/api/auth/login/2fa`.
- Wajib aktifkan **2FA Authenticator** pada seluruh akun Admin, Staff Admin, dan Finance dari menu **Keamanan Akun** di dalam aplikasi.

## 5. Migrasi Data dari JSON Lokal ke PostgreSQL
Jika Anda memindahkan data lama dari direktori `./data/`:
1. **Cara melalui UI (Direkomendasikan):** Login sebagai **Administrator**, buka menu **Backup & Restore → Konsol Self-Hosted & PostgreSQL**, masukkan kata sandi Administrator, lalu klik **Migrasi JSON ke PostgreSQL**.
2. **Cara melalui CLI:**
   ```bash
   docker compose -f docker-compose.selfhost.yml exec app \
     node dist-server/migrate-to-postgres.mjs
   ```

Migrasi bersifat idempoten (`ON CONFLICT DO UPDATE`) dan berjalan dalam satu transaksi sehingga aman diulang bila perlu.

## 6. Backup & Pemulihan (Restore)
### A. Backup Terenkripsi Satu Klik (Kredensial Admin)
1. Buka **Backup & Restore → Konsol Self-Hosted & PostgreSQL**.
2. Masukkan **kata sandi Administrator**.
3. (Opsional tapi disarankan untuk pindah server) Isi **Passphrase Arsip Portabel** minimal 8 karakter agar arsip `.aivafull.json` tetap bisa dipulihkan di server baru walau `VAULT_ENCRYPTION_KEY` berbeda.
4. Klik **Unduh Backup Penuh (.aivafull.json)** dan simpan ke media eksternal/NAS.

### B. Backup Otomatis Harian (PostgreSQL + File Cloud)
Container `backup` otomatis berjalan setiap hari pukul **02:00 UTC** dan menyimpan hasil ke folder `./backups/`:
- `aiva_pg_<timestamp>.dump.enc` (+ `.sha256`)
- `aiva_files_<timestamp>.tar.gz.enc` (+ `.sha256`)

Menjalankan backup manual segera:
```bash
docker compose -f docker-compose.selfhost.yml exec backup /scripts/pg-encrypted-backup.sh
```

### C. Verifikasi & Dekripsi Backup Otomatis (Uji Restore)
Disarankan melakukan uji restore minimal sebulan sekali ke database uji:

```bash
# 1. Verifikasi checksum SHA-256
sha256sum -c ./backups/aiva_pg_TIMESTAMP.dump.enc.sha256

# 2. Dekripsi & pulihkan ke database PostgreSQL tujuan
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in ./backups/aiva_pg_TIMESTAMP.dump.enc \
  | docker compose -f docker-compose.selfhost.yml exec -T postgres \
    pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner
```

Untuk mendekripsi arsip file Cloud:
```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in ./backups/aiva_files_TIMESTAMP.tar.gz.enc \
  | tar -xzf - -C /path/tujuan/data
```

## 7. Rekomendasi Hardening Server Lokal
- Aktifkan enkripsi disk penuh (**LUKS**) pada VM Ubuntu dan penyimpanan backup.
- Sinkronkan folder `./backups` ke NAS terpisah atau penyimpanan offline (aturan **3-2-1**: 3 salinan, 2 media berbeda, 1 di luar lokasi).
- Batasi akses SSH hanya dengan kunci publik dan aktifkan firewall (`ufw default deny incoming`; izinkan hanya SSH dari LAN kantor, dan port 443 hanya jika memakai Opsi B).
- Rutin perbarui image container dan sistem operasi server (`docker compose -f docker-compose.selfhost.yml pull && docker compose -f docker-compose.selfhost.yml up -d --build`).
