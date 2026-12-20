# Rencana Implementasi: Arena Misi KPI (Gamifikasi Tugas & Cashback) & Ekspansi Modul HRMS

Rencana ini merancang penambahan **Arena Misi KPI**—permainan produktivitas berbasis tugas otomatis untuk **Staff Admin** dan **Teknisi** di mana penyelesaian Quotation (QTN), Invoice, dan Tiket Helpdesk otomatis memberikan poin yang dapat ditukar menjadi **Cashback Bonus KPI**—sekaligus melengkapi modul **HRMS AIVA SKT** dengan jalur akses khusus **Karyawan Biasa (Non-Operasional)**, **Divisi HR**, dan sub-menu kepegawaian yang belum tersedia.

---

## Ringkasan Keputusan & Konfirmasi Pengguna

> [!IMPORTANT]
> Pilihan pada bagian Game Misi KPI telah disesuaikan dengan jawaban Anda. Untuk cakupan sub-menu HRMS yang dilewati pada pertanyaan sebelumnya, rencana ini menyertakan **paket prioritas rekomendasi** agar seluruh alur—termasuk integrasi bonus KPI ke Slip Gaji—berjalan utuh. Silakan tinjau sebelum menyetujui eksekusi.

- **Sumber Poin Game KPI (Terkonfirmasi)**: Poin diperoleh **hanya secara otomatis** ketika pengguna menyelesaikan aksi nyata pada sistem: membuat **Quotation (QTN)**, menerbitkan **Invoice**, atau menyelesaikan/menangani **Tiket Helpdesk** (misalnya 1 QTN = `+5 Poin`).
- **Pemain yang Berhak Mengumpulkan Poin (Terkonfirmasi)**: Terbatas hanya untuk role **Staff Admin** (contoh: akun Pipit) dan **Teknisi / Staf IT**. Role **Admin / Owner** dan **Divisi Finance** bertindak sebagai pengatur bobot poin, pemantau papan peringkat, serta penyetuju klaim cashback.
- **Mekanisme Cashback Bonus KPI (Terkonfirmasi)**: Penukaran poin menjadi bonus tunai KPI melewati **persetujuan berjenjang Owner/Admin dan Divisi Finance**, sebelum tercatat sebagai realisasi bonus dan pengeluaran kas resmi.
- **Paket HRMS Tahap Ini (Rekomendasi Default)**: Penambahan role **Karyawan Biasa (Non-Operasional)**, role **Human Resource (HR)**, halaman **Profil Pribadi Saya**, **Jadwal Shift & Hari Libur**, **Koreksi Absensi & Lembur**, **Penggajian (Payroll) & Slip Gaji PDF**, **Kontrak Kerja & Dokumen**, serta **Pengumuman HR**.

---

## 1. Gambaran Umum & Konsep Inti

### Apa yang Dibangun
1. **Arena Misi KPI (Gamified Task & Reward System)**:
   - Setiap **Staff Admin** dan **Teknisi** memiliki papan misi aktif, saldo dompet poin KPI, level pangkat (*Rank Tier*), dan *leaderboard* bulanan.
   - Begitu **Staff Admin** (misal Pipit) berhasil menyimpan **Quotation (QTN)** baru, sistem langsung mendeteksi transaksi tersebut, menganugerahkan **+5 Poin** ke dompet poin Pipit, memunculkan notifikasi interaktif (*point toast* + efek suara opsional), dan mencatatnya ke buku besar poin.
   - Demikian pula saat menerbitkan **Invoice** (`+5 Poin` default) atau menyelesaikan **Tiket Helpdesk** (`+3 Poin` saat buat / `+5 Poin` saat status ditutup selesai, bobot dapat diatur oleh Owner).
   - Poin terkumpul dapat diajukan di **Loket Cashback KPI** untuk dicairkan menjadi bonus KPI rupiah (default konversi dapat diatur oleh Owner/Finance, misalnya `1 Poin = Rp 10.000`, sehingga `5 Poin = Rp 50.000`).

2. **Ekspansi HRMS & Isolasi Karyawan Biasa**:
   - **Role Baru `Karyawan Biasa (Non-Operasional)`**: Setelah login, karyawan tetap melewati gerbang wajib **Check-In Kehadiran** dan **Check-Out Auto-Logout**, namun di dalam sistem hanya melihat **Portal Karyawan Pribadi (Self-Service)**: biodata diri, absensi pribadi, pengajuan cuti/lembur/koreksi absen, slip gaji pribadi, dan pengumuman HR. Seluruh menu operasional IT, klien, gudang, keuangan, serta data karyawan lain diblokir total.
   - **Role Baru `Human Resource (HR)`**: Mengelola penuh seluruh sub-menu HRMS, verifikasi kehadiran & lembur, perizinan cuti, masa kontrak/probation, pengumuman internal, serta penyiapan data komponen payroll tanpa menyentuh kredensial RDM, stok gudang, atau tiket teknis klien.
   - **Sub-Menu HRMS Baru**: Memisahkan penggajian dari direktori karyawan menjadi modul **Payroll & Slip Gaji PDF**, menambah deteksi otomatis keterlambatan berbasis **Jadwal Shift & Hari Libur**, alur **Koreksi Absensi & Lembur**, pemantauan **Kontrak & Dokumen Karyawan**, serta **Pengumuman HR**.

---

## 2. Alur Pengguna & Desain Visual

### Alur Utama Arena Misi KPI
1. **Memperoleh Poin Otomatis (Zero Effort)**:
   - Staff Admin membuat dan menyimpan QTN baru pada modul Komersial -> sistem memverifikasi pengguna adalah pemain aktif (`staff_admin` / `technician`) dan ID QTN belum pernah diberi poin -> `+5 Poin` masuk seketika ke saldo poin user tersebut disertai notifikasi perolehan poin.
   - Hal yang sama berlaku otomatis saat menerbitkan Invoice baru atau menuntaskan Tiket Helpdesk.
2. **Bermain & Memantau Progres di Menu `Arena Misi KPI`**:
   - **Ringkasan Pemain**: Saldo poin siap tukar, poin terkunci dalam proses klaim, total poin musim/bulan ini, lencana pencapaian (*badge milestone*), dan progress bar menuju target bulanan.
   - **Kartu Misi Aktif**: Menampilkan daftar misi otomatis (Buat QTN `+5 Poin`, Terbitkan Invoice `+5 Poin`, Tuntaskan Tiket Helpdesk `+5 Poin`) lengkap dengan jumlah capaian hari ini & bulan ini.
   - **Papan Peringkat Tim (*Leaderboard*)**: Perbandingan perolehan poin antar Staff Admin dan Teknisi secara adil dan transparan per bulan.
   - **Loket Cashback KPI**: Pemain memilih nominal poin yang hendak dicairkan, melihat kalkulasi estimasi rupiah secara langsung, lalu menekan **Ajukan Cashback KPI**.
3. **Alur Persetujuan Owner & Finance**:
   - Klaim berstatus `Menunggu Owner` -> Owner meninjau dan menyetujui (status menjadi `Disetujui Owner · Menunggu Finance`) -> Divisi Finance mencairkan dana (status menjadi `Dicairkan`, otomatis membuat catatan **Pengeluaran Bonus KPI** di Kas & Ledger Finance dan dapat ditarik ke komponen **Bonus KPI** pada Slip Gaji bulan berjalan).
   - Jika ditolak di tahap mana pun, poin yang sebelumnya dikunci otomatis dikembalikan ke saldo pemain.

### Alur Utama Karyawan Biasa & Divisi HR
1. **Karyawan Biasa (`employee`)**:
   - Login -> Gerbang Check-In Kehadiran (WFO / WFH / On-Site) -> Masuk ke 4 menu pribadi: **Profil & Data Saya**, **Absensi & Kehadiran Saya**, **Cuti, Izin & Lembur**, dan **Slip Gaji & Pengumuman**.
   - Ketika menekan **Check-Out**, shift ditutup dan sistem otomatis keluar (*Auto-Logout*).
2. **Divisi HR (`hr`)**:
   - Masuk ke ringkasan kondisi SDM (hadir hari ini, terlambat, izin/cuti tertunda, kontrak hampir habis) -> mengelola shift, lembur, kontrak, pengumuman, dan menyiapkan rekap absensi untuk periode penggajian bulanan.

### Identitas Visual & Tata Letak
- **Postur Estetika**: Memadukan kejelasan **Enterprise SaaS Dashboard** dengan antarmuka **Quest Arena** yang tegas dan berwibawa—tetap berpegang pada palet resmi **AIVA SKT — PT. SKT Global Indonesia**: permukaan gelap **Obsidian (`#09090B`)** dan netral bersih (`#FFFFFF` / `#F8FAFC` pada mode terang) dengan aksen tunggal **Emas (`#E8C21B`)** untuk poin, kemajuan level, dan tombol aksi utama.
- **Tipografi & Keterbacaan**: Mempertahankan pasangan font proyek saat ini dengan **`tabular-nums` / font monospace** pada seluruh angka poin, durasi shift, nominal cashback rupiah, serta tabel penggajian agar kolom sejajar presisi.
- **Disiplin Antarmuka**:
  - Metadata status (jenis misi, tanggal transaksi, status klaim) menggunakan teks bersih dengan pemisah `·` atau label status berwarna yang selalu disertai teks eksplisit—tanpa penumpukan kapsul (*badge sandwich*) berlebihan.
  - Tidak ada kartu bertumpuk di dalam kartu (*nested bordered cards*); pemisahan panel memakai batas garis halus `1px` dan ruang kosong yang lega.
  - Kontrol interaktif menggunakan label bahasa Indonesia sehari-hari yang jelas (*Ajukan Cashback*, *Setujui Klaim*, *Cairkan Dana*, *Simpan Jadwal Shift*).
  - Umpan balik audio ringan via *Web Audio API* saat poin bertambah atau cashback disetujui dilengkapi tombol **Bisu / Suara** agar tidak mengganggu suasana kantor.

---

## 3. Keputusan Produk & Pertimbangan Utama

- **Pemisahan Poin Aktif vs Poin Terkunci**:
  - *Pendekatan*: Saldo pemain memisahkan **Poin Tersedia**, **Poin Dalam Proses Klaim**, dan **Poin Sudah Dicairkan**.
  - *Alasan*: Mencegah satu saldo poin diajukan berulang kali sebelum Finance menyelesaikan transfer cashback.
- **Pencegahan Manipulasi / Poin Ganda (*Idempotency*)**:
  - *Pendekatan*: Setiap transaksi sumber (ID Quotation, ID Invoice, ID Tiket) hanya berhak mencetak poin **satu kali seumur hidup** per aturan misi. Mengedit ulang QTN yang sama tidak menambah poin lagi. Untuk Tiket Helpdesk, poin diberikan saat tiket berpindah ke status selesai/ditutup (atau saat pembuatan sesuai konfigurasi tunggal yang tidak berulang saat tiket dibuka-tutup kembali).
  - *Alasan*: Menjaga integritas bonus KPI perusahaan agar benar-benar mencerminkan produktivitas riil, bukan pengulangan edit data.
- **Pemisahan Modul Penggajian dari Direktori Karyawan**:
  - *Pendekatan*: Kolom gaji pokok & tunjangan tetap bisa dikonfigurasi di profil pegawai oleh HR/Finance/Owner, namun perhitungan bulanan (kehadiran, keterlambatan, lembur, cashback KPI, potongan) serta cetak **Slip Gaji PDF** dipindah ke sub-menu khusus **Penggajian & Slip Gaji**.
  - *Alasan*: Karyawan biasa dapat mengunduh Slip Gaji pribadinya dengan aman tanpa pernah membuka tabel direktori seluruh pegawai.
- **Persistensi Data**:
  - *Pendekatan*: Menyimpan konfigurasi role baru (`employee`, `hr`) di penyimpanan autentikasi backend, sedangkan data game KPI (aturan poin, buku besar poin, klaim cashback) dan entitas HRMS baru (shift, lembur, koreksi absen, periode payroll, kontrak/dokumen, pengumuman) menyatu ke penyimpanan utama aplikasi + pencatatan *Audit Log* server untuk setiap perubahan sensitif (persetujuan cashback, ubah bobot poin, rilis payroll).
  - *Alasan*: Konsisten dengan arsitektur aplikasi berjalan tanpa memecah sinkronisasi antara data QTN/Invoice/Tiket, Finance Ledger, dan HRIS.

---

## 4. Arsitektur Teknis & Strategi Data

### Diagram Arsitektur & Aliran Modul

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     Lapisan Akses & Autentikasi (RBAC)                  │
│  Admin/Owner │ Finance │ Staff Admin │ Teknisi │   HR    │  Karyawan    │
└───────┬──────┴────┬────┴──────┬──────┴────┬────┴────┬────┴──────┬───────┘
        │           │           │           │         │           │
        │           │           ▼           ▼         │           │
        │           │    ┌─────────────────────┐      │           │
        │           │    │ Aksi Operasional    │      │           │
        │           │    │ QTN / Invoice / Tkt │      │           │
        │           │    └──────────┬──────────┘      │           │
        │           │               │                 │           │
        │           │               ▼ (Auto-Award     │           │
        │           │               │  Idempoten)     │           │
        ▼           ▼               ▼                 │           │
┌───────────────────────────────────────────┐         │           │
│         Arena Misi KPI & Cashback         │         │           │
│ • Konfigurasi Misi & Nilai Rp/Poin (Owner)│         │           │
│ • Buku Besar Poin & Leaderboard           │         │           │
│ • Klaim Cashback ─▶ Approve Owner         │         │           │
│                   └─▶ Pencairan Finance ──┼──┐      │           │
└───────────────────────────────────────────┘  │      │           │
                                               ▼      ▼           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Ekosistem HRMS & Payroll Terpadu                     │
│  • Profil Saya (ESS)     • Shift & Libur (Deteksi Telat Otomatis)       │
│  • Absensi & Koreksi     • Lembur (Overtime) & Cuti                     │
│  • Kontrak & Dokumen     • Pengumuman HR                                │
│  • Penggajian Bulanan ◀── (Menarik Hadir + Lembur + Cashback KPI)       │
│    └─▶ Cetak Slip Gaji PDF (PT. SKT Global Indonesia)                   │
└─────────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             Finance Ledger & Audit Log Keamanan Server                  │
│  (Otomatis mencatat Kas Keluar Bonus KPI & seluruh jejak persetujuan)   │
└─────────────────────────────────────────────────────────────────────────┘
```

### Struktur Entitas Data & State Utama
- **Entitas Game KPI**:
  - *Aturan Misi KPI*: Kode aturan (`create_quotation`, `create_invoice`, `resolve_ticket`), nama misi, jumlah poin (default `5`), status aktif/nonaktif, role yang berhak (`staff_admin`, `technician`).
  - *Konfigurasi Cashback KPI*: Nilai Rupiah per 1 poin (default misal `Rp 10.000`), batas minimum poin per penukaran, dan status program aktif.
  - *Buku Besar Poin (`KpiPointTransaction`)*: ID transaksi, ID user pemain, nama pemain, kode misi, ID dokumen sumber (mis. ID QTN) untuk mencegah pemberian poin ganda, nomor dokumen referensi (`QTN-...`, `INV-...`, `TKT-...`), jumlah poin (`+` perolehan atau `-` penukaran), dan stempel waktu.
  - *Pengajuan Cashback KPI (`KpiCashbackClaim`)*: Nomor klaim, ID user pemain, jumlah poin ditukar, nilai kurs per poin saat pengajuan, total rupiah cashback, status (`Menunggu Owner`, `Disetujui Owner`, `Dicairkan Finance`, `Ditolak`), jejak reviewer Owner & Finance beserta catatan, dan ID entri kas Finance terkait.
- **Entitas HRMS Baru**:
  - *Pengaturan Shift & Kalender Libur*: Jam masuk/pulang default, batas menit toleransi telat, daftar tanggal merah/cuti bersama.
  - *Pengajuan Lembur & Koreksi Absensi*: User pengaju, tanggal, jam mulai–selesai/koreksi, alasan, status persetujuan HR/Owner.
  - *Dokumen & Masa Kontrak Pegawai*: Jenis kontrak/berkas, tanggal mulai–berakhir, catatan pengingat evaluasi.
  - *Run Penggajian & Slip Gaji (`PayrollPeriod` & `PayrollSlip`)*: Periode bulan (`YYYY-MM`), daftar slip per pegawai berisi gaji pokok, tunjangan, upah lembur, **Bonus Cashback KPI**, potongan absen/BPJS/pajak, gaji bersih (*take-home pay*), serta status rilis agar karyawan bisa mengunduh PDF.
  - *Pengumuman HR*: Judul, isi pengumuman, kategori kebijakan, tanggal terbit, dan target audiens.

### Pemetaan Interaksi & Keamanan
- **Hak Akses & Validasi Sisi Server**:
  - Role `employee` dan `hr` divalidasi di sisi server maupun perutean tampilan sehingga tidak bisa mengakses titik akhir pengguna/audit admin maupun mengubah status persetujuan yang bukan wewenangnya.
  - Seluruh akun `employee` ditautkan secara ketat ke `authUserId` profil karyawannya; filter data pribadi dilakukan berdasarkan identitas sesi aktif di memori/token, bukan parameter bebas dari klien.
  - Aksi persetujuan Cashback KPI (Owner lalu Finance) dan rilis Payroll mencatat jejak audit terpusat ke log server dengan validasi peran peninjau pada setiap tahap.
- **Pembaruan State Real-Time di Antarmuka**:
  - Menyimpan QTN/Invoice baru atau mengubah status Tiket ke `Selesai`/`Ditutup` langsung memicu evaluasi aturan misi -> menambah entri buku besar poin -> memperbarui badge poin di bilah samping/header dan menampilkan banner konfirmasi perolehan poin secara instan tanpa muat ulang halaman.
  - Pengajuan cashback oleh pemain langsung mengunci poin tersedia dan memunculkan antrean persetujuan pada tampilan **Owner** dan **Divisi Finance**.
