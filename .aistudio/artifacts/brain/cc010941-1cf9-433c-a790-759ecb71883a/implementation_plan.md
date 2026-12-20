# Rencana Arsitektur Self-Hosted Server Lokal & PostgreSQL Terenkripsi

Rencana ini menyiapkan transisi **AIVA SKT** (termasuk **Portal Dokumen / Cloud File Manager** yang baru selesai dibuat) menuju deployment **server lokal (self-hosted)** berbasis **PostgreSQL terenkripsi** dengan sistem **backup & restore terpadu** yang mudah dijalankan memakai kredensial Administrator.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Saat ini Portal Dokumen sudah berjalan menggunakan enkripsi file **AES-256-GCM** di server dan ekspor backup terverifikasi kata sandi Admin. Sebelum masuk ke tahap implementasi PostgreSQL & paket self-host, mohon konfirmasi pilihan Anda di bawah ini.

- **Keputusan 1 (Sudah Disiapkan)**: Portal Dokumen terenkripsi dengan folder bertingkat, kontrol akses per peran/perusahaan klien, pratinjau aman, tempat sampah (restore), dan ekspor backup terverifikasi kata sandi Administrator sudah aktif.
- **Pilihan 2 — Cara Deployment Lokal**: Direkomendasikan memakai **Docker Compose** (1 paket berisi aplikasi AIVA SKT, PostgreSQL, reverse proxy HTTPS lokal, dan worker backup otomatis) agar instalasi di Linux/Ubuntu maupun Windows Server cukup dengan satu perintah.
- **Pilihan 3 — Penyimpanan File Dokumen Besar**: Direkomendasikan tetap menyimpan isi berkas terenkripsi di **volume penyimpanan disk terpisah (atau MinIO lokal)** sementara metadata, hak akses, dan checksum disimpan di PostgreSQL, sehingga database tetap cepat dan ukuran backup SQL tidak membengkak.
- **Pilihan 4 — Enkripsi Database**: Kombinasi **enkripsi disk/volume server (LUKS / BitLocker)** + **enkripsi kolom aplikasi AES-256-GCM** (sudah aktif untuk kredensial RDM, PII karyawan, dan berkas dokumen) agar data aman baik saat server menyala maupun jika harddisk dicabut.

---

## 1. Overview & Core Concept

- **Apa yang Dibangun**: Fondasi server on-premise/lokal yang sepenuhnya berada di bawah kendali perusahaan (tanpa ketergantungan wajib ke cloud publik), dengan database relasional PostgreSQL untuk seluruh modul ERP, keuangan, akuntansi, HRIS, aset, dan metadata dokumen.
- **Siapa Penggunanya**: Administrator TI perusahaan sebagai pengelola server & backup, tim internal (Staff Admin, Finance, HR, Teknisi, Karyawan), serta Klien eksternal dengan akses terisolasi.
- **Nilai Utama**: Kepemilikan penuh atas data perusahaan, kecepatan jaringan LAN yang tinggi, keamanan berlapis saat disimpan maupun ditransfer, dan prosedur backup/restore yang sederhana bahkan saat pemulihan bencana (disaster recovery).

---

## 2. User Experience & Visual Design

- **Alur Backup Mudah dengan Kredensial Administrator**:
  1. Admin membuka halaman **Cadangan & Pemulihan** atau menu **Backup Terenkripsi** di Portal Dokumen.
  2. Admin memasukkan **kata sandi Administrator** (opsional disertai PIN / passphrase arsip backup terpisah).
  3. Sistem memverifikasi kredensial di server, mengunci konsistensi snapshot PostgreSQL + berkas dokumen terenkripsi, menghitung checksum **SHA-256**, dan menghasilkan satu paket cadangan terenkripsi.
  4. Untuk **pemulihan (restore)**, Admin mengunggah paket cadangan tersebut, memverifikasi kata sandi Admin + passphrase arsip, dan sistem mengembalikan tabel PostgreSQL beserta dokumen secara atomik dengan pratinjau jumlah data terlebih dahulu.
- **Alur Akses Pengguna Sehari-hari**: Tetap identik dengan tampilan Obsidian & Gold dual-theme yang sudah digunakan — termasuk login, PIN Lock 6 digit saat refresh/idle, dan Portal Dokumen terenkripsi.
- **Umpan Balik Interaktif**: Status ruang disk lokal, status kunci enkripsi aktif, waktu backup terakhir, checksum integritas arsip, serta peringatan jelas apabila ada backup terjadwal yang gagal.

---

## 3. Key Product Decisions & Trade-Offs

- **Keputusan A — PostgreSQL + Penyimpanan Objek Terenkripsi (Bukan BLOB File Besar di Tabel SQL)**
  - *Pendekatan*: Tabel PostgreSQL menyimpan seluruh data relasional & metadata dokumen (nama, folder, akses, pemilik, SHA-256), sedangkan isi biner file disimpan sebagai berkas `.enc` terenkripsi di volume lokal (atau MinIO S3-compatible).
  - *Alasan*: Backup database tetap super cepat, query laporan keuangan/akuntansi ringan, dan streaming pratinjau/unduh dokumen tidak membebani memori database.
  - *Alternatif yang Dilewati*: Menyimpan file multi-megabyte di kolom `BYTEA` PostgreSQL memperlambat proses dump dan membuat ukuran WAL/RAM membengkak.
- **Keputusan B — Enkripsi Berlapis Berbasis Kunci Server (`VAULT_ENCRYPTION_KEY`)**
  - *Pendekatan*: Kredensial RDM, PII karyawan, dan setiap berkas dokumen dienkripsi memakai AES-256-GCM sebelum ditulis ke PostgreSQL/disk, dilengkapi TLS/HTTPS lokal (Caddy/Nginx) dan enkripsi disk OS.
  - *Alasan*: Meski file backup atau dump SQL jatuh ke pihak luar, isi rahasia tetap tidak dapat dibaca tanpa kunci enkripsi master.
  - *Catatan Kritis*: Kunci master **wajib** disimpan terpisah (mis. di password manager offline / brankas fisik), karena tanpanya data terenkripsi tidak dapat dipulihkan.
- **Keputusan C — Mode Backup Otomatis + Manual Satu Klik**
  - *Pendekatan*: Jadwal otomatis harian (dengan retensi mis. 7 harian, 4 mingguan, 6 bulanan ke disk eksternal/NAS terpisah) ditambah tombol manual berverifikasi kata sandi Admin di antarmuka web.
  - *Alasan*: Memastikan pemulihan tetap aman meski lupa melakukan backup manual.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   JARINGAN LOKAL / HTTPS INTERNAL                    │
│        Reverse Proxy (TLS Internal / Sertifikat Lokal Caddy)         │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────┐
│                 Aplikasi Web & API Server AIVA SKT                   │
│  ┌─────────────────────┐  ┌──────────────────┐  ┌─────────────────┐  │
│  │  RBAC, Sesi Cookie  │  │  Mesin Enkripsi  │  │  Backup /       │  │
│  │  & PIN Lock 6 Digit │  │  AES-256-GCM     │  │  Restore Admin  │  │
│  └──────────┬──────────┘  └────────┬─────────┘  └────────┬────────┘  │
└─────────────┼──────────────────────┼─────────────────────┼───────────┘
              │                      │                     │
      ┌───────▼───────┐      ┌───────▼───────┐     ┌───────▼───────┐
      │  PostgreSQL   │      │  Volume File  │     │  Arsip Backup │
      │  (Data ERP,   │      │  Terenkripsi  │     │  Terenkripsi  │
      │  Akuntansi,   │      │  (.enc /      │     │  (NAS / Disk  │
      │  HRIS, Meta   │      │  MinIO Lokal) │     │  Eksternal)   │
      │  Dokumen)     │      └───────────────┘     └───────────────┘
      └───────────────┘
```

- **Entitas Data Utama di PostgreSQL**:
  - `users`, `sessions`, dan `audit_logs` (append-only dengan indeks waktu dan aktor).
  - `companies`, `vault_entries` (kolom rahasia terenkripsi), `operations_records`, `finance_records` / tabel akuntansi bertransaksi atomik (jurnal ganda, invoice AR, AP, buku besar), dan `hris_records` (PII terenkripsi).
  - `cloud_folders` (relasi induk-anak bertingkat) dan `cloud_files` (ukuran, MIME, SHA-256, tingkat akses, `company_id`, status sampah).
  - `backup_history` (riwayat backup otomatis/manual, ukuran, checksum, dan hasil verifikasi).
- **Mekanisme Keamanan Utama**:
  - **Perlindungan kata sandi & query**: seluruh query PostgreSQL menggunakan parameter terikat, kata sandi pengguna & Admin di-hash kuat dengan pembatasan percobaan gagal, dan sesi dilindungi cookie aman plus PIN Lock.
  - **Kerahasiaan saat istirahat & transit**: komunikasi jaringan lokal dipaksa melalui HTTPS, sedangkan kredensial, PII, file dokumen, dan paket backup selalu terenkripsi AES-256-GCM dengan kunci yang hanya berada di environment server (bukan di kode maupun browser).
  - **Isolasi file & verifikasi akses**: unggahan file memvalidasi isi asli (magic bytes), membatasi ekstensi aman, mengurung lokasi file di direktori penyimpanan terpisah, dan mencatat setiap unduhan/ekspor backup di Audit Log.
- **Tahapan Implementasi Berikutnya (Setelah Disetujui)**:
  1. **Tahap A**: Menyiapkan skema relasional PostgreSQL beserta skrip migrasi otomatis dari data JSON/Firestore dan indeks pencarian cepat.
  2. **Tahap B**: Menghubungkan endpoint API aplikasi (termasuk Portal Dokumen) ke PostgreSQL dengan transaksi atomik dan dukungan koneksi terenkripsi (SSL/TLS).
  3. **Tahap C**: Menambahkan paket **backup & restore terpadu** (database + file dokumen terenkripsi + verifikasi kredensial Administrator & jadwal retensi otomatis ke NAS/disk eksternal).
  4. **Tahap D**: Menyediakan konfigurasi **Docker Compose** self-hosted lokal lengkap dengan panduan instalasi, rotasi kunci enkripsi, dan uji pemulihan bencana.
