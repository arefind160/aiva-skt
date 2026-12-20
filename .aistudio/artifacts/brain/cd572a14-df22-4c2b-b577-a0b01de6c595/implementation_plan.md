# Master Data Katalog Produk & Layanan SKU serta Integrasi Alur Dokumen

Rencana ini membangun modul **Master Katalog Produk & Layanan** terpusat berbasis kode **SKU** untuk empat lini bisnis utama PT. SKT Global Indonesia (*Jasa Software*, *Jasa Hardware*, *Jasa Service*, dan *Penjualan Hardware Tanpa Pasang*), lengkap dengan integrasi langsung ke pembuatan **Quotation**, **Invoice**, **Stok Gudang**, dan **Laporan Pekerjaan (BAIT)** serta struktur data yang siap dimigrasikan ke database server/cloud di tahap berikutnya.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Keputusan berikut sudah dikonfirmasi melalui tanya-jawab perencanaan dan menjadi dasar desain implementasi:

- **Penyimpanan Data Saat Ini & Kesiapan Database**: Tetap menggunakan penyimpanan browser lokal (`localStorage`) terlebih dahulu agar alur kerja operasional langsung bisa dipakai tanpa setup server eksternal, namun seluruh struktur entitas katalog, relasi referensi (`catalogItemId`, `sku`), dan lapisan penyimpanannya didesain terstandar agar mudah dimigrasikan ke **Firebase Firestore**, **Cloud SQL (PostgreSQL)**, atau **Backend Express API** nanti.
- **Struktur Modul Master Data**: Satu halaman **Master Katalog Produk & Layanan** terpadu dengan **4 tab kategori utama** (*Jasa Software*, *Jasa Hardware*, *Jasa Service*, dan *Penjualan Hardware Tanpa Pasang*), ditambah tab ringkasan *Semua Item*.
- **Penomoran Kode SKU**: Kode SKU otomatis dibuat dengan prefix per kategori (`SKT-SW-xxx`, `SKT-HW-xxx`, `SKT-SVC-xxx`, `SKT-SALE-xxx`) dan tetap dapat diedit manual oleh admin dengan validasi anti-duplikat.
- **Cakupan Integrasi Alur Kerja**:
  1. Auto-isi **Kode SKU, Nama Produk, Deskripsi, Satuan, dan Harga** saat menyusun **Invoice** dan **Quotation**.
  2. **Pemotongan stok gudang otomatis** (dengan catatan mutasi barang keluar yang terhubung) khusus item **Penjualan Hardware Tanpa Pasang** yang ditautkan ke stok spare part gudang.
  3. Pencatatan **Pemakaian Jasa SKU** langsung di dalam **Laporan Pekerjaan (BAIT)** untuk mendokumentasikan layanan apa saja yang dikerjakan di lapangan sekaligus mempermudah konversi BAIT ke Invoice.

> [!NOTE]
> **Rekomendasi Momen Pemotongan Stok Penjualan Hardware**: Agar stok gudang tidak terpotong ganda atau terpotong pada dokumen yang masih berstatus konsep (*Draft*), pemotongan stok otomatis untuk **Penjualan Hardware Tanpa Pasang** direkomendasikan berjalan satu kali secara idempoten saat Invoice berstatus selain `Draft` dan `Dibatalkan` (yaitu saat terbit/`Terkirim / Menunggu Bayar` atau `Lunas`), serta mencatat log mutasi barang keluar bertanda referensi nomor Invoice agar histori audit gudang tetap utuh.

---

## 1. Overview & Core Concept

- **What It Does**:
  Menyediakan sumber kebenaran tunggal (*Single Source of Truth*) untuk seluruh layanan dan produk jual perusahaan. Setiap item di Master Katalog memiliki **Kode SKU unik**, kategori layanan/produk, nama produk standar (untuk kolom `PRODUCT NAME` di PDF Invoice), deskripsi default, satuan, harga modal (HPP), harga jual standar, estimasi garansi layanan, serta tautan opsional ke item stok gudang fisik.
- **Target Audience / Persona**:
  - **Admin / Staff Admin & Sales**: Mengelola daftar SKU, harga jual, serta menyusun Quotation dan Invoice lebih cepat dan seragam tanpa mengetik ulang kode atau nama layanan secara manual.
  - **Tim Gudang & Logistik**: Memastikan setiap penjualan hardware lepas (tanpa jasa pasang) tercatat rapi mutasi stok keluarnya tanpa harus input ulang manual di modul gudang.
  - **Teknisi / Field Engineer**: Memilih SKU Jasa yang dikerjakan saat membuat Berita Acara / Laporan Pekerjaan (BAIT).
  - **Finance**: Menjaga konsistensi kode SKU, nilai HPP vs harga jual, dan kesiapan pelaporan pendapatan per kategori layanan.
- **Key Value**:
  Menghilangkan inkonsistensi penulisan kode/nama item pada dokumen PDF (`SKT CONFIRMATION`, `SKT BUSINESS`, `SKT SERVICES`), mempercepat penyusunan penawaran & tagihan, mencegah selisih stok gudang, serta menata skema data relasional sebelum integrasi database penuh.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Kelola Master Katalog Produk & Layanan**:
   - Pengguna membuka menu **Master Katalog SKU** di kelompok navigasi operasional/komersial.
   - Bagian atas menampilkan ringkasan 4 kategori (*Jasa Software*, *Jasa Hardware*, *Jasa Service*, *Hardware Tanpa Pasang*) dalam strip metrik ringkas berangka tabular.
   - Di bawahnya terdapat **segmented tab bar** (`Semua` | `Jasa Software` | `Jasa Hardware` | `Jasa Service` | `Hardware Tanpa Pasang`), kolom pencarian instan (cari berdasarkan Kode SKU, Nama Produk, atau Spesifikasi), filter status aktif/nonaktif, dan satu tombol aksi utama **Tambah Item SKU**.
   - Saat menekan **Tambah Item SKU** atau **Edit**, pengguna mengisi kategori, kode SKU (otomatis terisi sesuai prefix kategori aktif seperti `SKT-SW-001` dan dapat diubah manual), nama produk standar, satuan (`Paket`, `Unit`, `Jam`, `Bulan`, `Lisensi`), harga modal (HPP), harga jual default, deskripsi default, serta opsi penautan ke item **Stok Gudang** apabila kategori yang dipilih adalah *Penjualan Hardware Tanpa Pasang*.

2. **Pemilihan SKU di Form Quotation & Invoice**:
   - Pada setiap baris item di form **Buat / Edit Quotation** maupun **Buat / Edit Invoice**, pengguna melihat pemilih cepat **Ambil dari Master SKU**.
   - Ketika satu SKU dipilih (melalui dropdown pencarian SKU/Nama), sistem otomatis mengisi `Kode SKU`, `Tipe Item` (Jasa / Hardware / Lisensi), `Nama Produk`, `Deskripsi`, `Satuan`, dan `Harga Satuan`, sekaligus tetap mengizinkan penyesuaian harga atau catatan khusus untuk klien tersebut jika dibutuhkan.
   - Pada Quotation yang menggunakan SKU, konversi dari **Quotation → Invoice** otomatis mempertahankan `Kode SKU`, `Nama Produk`, dan referensi `catalogItemId` secara utuh.

3. **Pemotongan Stok Otomatis pada Penjualan Hardware Tanpa Pasang**:
   - Jika baris Invoice berasal dari SKU berkategori *Penjualan Hardware Tanpa Pasang* yang terhubung ke item Gudang (`linkedSparePartId`), form Invoice menampilkan status ketersediaan stok gudang secara langsung di samping baris item.
   - Saat Invoice diterbitkan (bukan `Draft` / `Dibatalkan`), sistem otomatis mengurangi stok di Gudang sesuai kuantitas, membuat entri riwayat barang keluar bertipe penjualan langsung dengan referensi nomor Invoice, dan menandai item Invoice tersebut sudah sinkron stok agar tidak terjadi pemotongan berulang saat Invoice diedit di kemudian hari.

4. **Pencatatan Pemakaian Jasa SKU di BAIT & Konversi ke Invoice**:
   - Di form **Buat / Edit Laporan Pekerjaan (BAIT)**, terdapat bagian **Jasa & Layanan Terpakai (SKU)** yang berdampingan dengan bagian *Spare Part Terpakai*.
   - Teknisi/Admin memilih satu atau lebih SKU jasa (*Jasa Software*, *Jasa Hardware*, *Jasa Service*), mengisi kuantitas/durasi serta catatan pengerjaan.
   - Daftar jasa SKU tersebut tampil rapi di panel detail BAIT dan PDF **BAIT (SKT SERVICES)**, dan saat tombol **Buat Invoice dari BAIT** ditekan, seluruh jasa SKU maupun spare part otomatis masuk ke baris Invoice beserta kode SKU dan harga standarnya.

### Visual Identity & Theme

- **Aesthetic Direction**: Utilitarian enterprise SaaS yang bersih, padat informasi, dan konsisten dengan sistem AIVA SKT yang sudah ada.
- **Color Palette & Mood**: Mengikuti disiplin warna **60-30-10** dengan dukungan penuh tema Terang (`#FFFFFF` / `#F8FAFC`) dan Gelap (`#09090B` / `#18181B`), permukaan berbingkai garis tipis 1px (`border-zinc-200 dark:border-zinc-800`), serta aksen emas khas PT. SKT (`#E8C21B` / token `brand-500`) khusus pada tombol aksi utama dan indikator tab aktif.
- **Typography & Hierarchy**: Menggunakan hierarki sans-serif sistem yang tajam dengan angka **tabular numerals** (`tabular-nums`) serta gaya monospace untuk seluruh **Kode SKU**, nominal harga modal, harga jual, dan jumlah stok gudang agar kolom tabel sejajar vertikal sempurna.
- **Component Styling & Layout**:
  - Kedalaman satu tingkat (*single-elevation*), tanpa kartu bersarang di dalam kartu maupun garis aksen tebal di sisi kiri.
  - Metadata status atau kategori di dalam tabel ditampilkan sebagai teks bersih berpemisah titik tengah (`·`) tanpa kapsul/pill dekoratif berlebihan, sementara tab kategori dan kontrol filter menggunakan tombol segmen interaktif berpadding proporsional.
  - Tabel katalog berkerapatan tinggi (`38px–44px` per baris) dengan perataan teks kiri dan angka kanan, lengkap dengan tampilan kosong (*empty state*) informatif serta tombol aksi langsung saat suatu kategori belum memiliki data.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Katalog Layanan Terpisah dari Master Stok Gudang, Namun Saling Terhubung**:
  - *Chosen Approach*: Membuat entitas **Master Katalog Produk & Layanan** tersendiri untuk menampung 4 kategori bisnis (3 kategori jasa + 1 kategori penjualan hardware), lalu menambahkan tautan relasional opsional (`linkedSparePartId`) ke Master Gudang khusus untuk item *Penjualan Hardware Tanpa Pasang*.
  - *Why*: Jasa software, jasa instalasi hardware, dan jasa service tidak memiliki stok fisik di rak gudang, sedangkan hardware yang dijual lepas tetap membutuhkan kontrol stok fisik, harga beli supplier, dan garansi pabrikan di Gudang.
  - *Alternatives Considered*: Menggabungkan jasa ke tabel Gudang Spare Part ditolak karena akan mengotori laporan stok opname dan peringatan stok minimum gudang.

- **Decision 2 — Prefiks Kode SKU Otomatis + Dapat Diedit Manual**:
  - *Chosen Approach*: Generator otomatis menghasilkan kode berurutan berdasarkan kategori:
    - Jasa Software → `SKT-SW-001`
    - Jasa Hardware → `SKT-HW-001`
    - Jasa Service → `SKT-SVC-001`
    - Penjualan Hardware Tanpa Pasang → `SKT-SALE-001`
    Admin dapat menimpa kode secara bebas selama belum dipakai item lain.
  - *Why*: Menjaga kerapihan identifikasi kategori pada tabel Invoice PDF dan memudahkan tim membaca jenis pendapatan hanya dari kode SKU, tanpa membatasi jika perusahaan punya kode SKU vendor khusus.
  - *Alternatives Considered*: Kode acak otomatis atau input manual murni ditolak karena berisiko tidak seragam dan memperlambat input awal.

- **Decision 3 — Snapshot Nilai Item di Dokumen + Referensi ID Katalog**:
  - *Chosen Approach*: Saat SKU dipilih ke dalam Quotation, Invoice, atau BAIT, sistem menyimpan referensi `catalogItemId` sekaligus menyalin nilai `itemCode`, `productName`, dan `unitPrice` saat itu ke dokumen transaksi.
  - *Why*: Jika harga jual SKU di Master Katalog naik bulan depan, Invoice dan Quotation historis yang sudah dikirim ke klien tidak akan ikut berubah angkanya secara tidak sengaja.

- **Decision 4 — Arsitektur Penyimpanan Bertahap Menuju Database Terpusat**:
  - *Chosen Approach*: Tahap ini tetap menyimpan Master Katalog dan transaksi terkait di `localStorage` dengan skema terstruktur + fungsi adaptor penyimpanan terpusat, sambil menyiapkan blueprint tabel/koleksi database untuk fase integrasi penuh ke **Cloud SQL (PostgreSQL)** atau **Firebase Firestore** bersama modul Auth/Audit di backend.
  - *Why*: Mematuhi pilihan pengguna agar pengembangan katalog dan integrasi dokumen selesai cepat tanpa ketergantungan provisioning database sekarang, sekaligus menghindari perombakan ulang struktur data saat integrasi database dijalankan nanti.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                          AIVA SKT Storage Layer                           │
│   localStorage (VaultData v1)  <──[Adapter Siap Migrasi DB Server/Cloud]──┤
│   • productCatalog[]  (Master SKU: SW / HW / SVC / SALE)                  │
│   • spareParts[]      (Stok Fisik Gudang, ditautkan ke SALE SKU)          │
│   • clientQuotations[], clientInvoices[], serviceReports[], partOutLogs[] │
└───────────────────┬───────────────────────────────┬───────────────────────┘
                    │                               │
                    ▼                               ▼
┌───────────────────────────────────┐ ┌─────────────────────────────────────┐
│   Modul Master Katalog SKU        │ │   Integrasi Alur & Dokumen          │
│   • Tab: Semua | SW | HW |        │ │   • Pemilih SKU di Quotation & Inv  │
│     Service | Hardware Jual       │ │   • Sinkronisasi Stok Gudang        │
│   • Generator Prefix SKU Unik     │ │     (Penjualan Hardware Tanpa Pasang│
│   • Tautan opsional ke Gudang     │ │      → Log Barang Keluar Invoice)   │
│   • Form Tambah / Edit & Import   │ │   • Pemakaian Jasa SKU di BAIT      │
│     cepat dari item Gudang        │ │     & Konversi BAIT → Invoice       │
└───────────────────────────────────┘ └─────────────────┬───────────────────┘
                                                        │
                                                        ▼
                                      ┌─────────────────────────────────────┐
                                      │   Output PDF Resmi PT. SKT          │
                                      │   • Invoice (SKT CONFIRMATION)      │
                                      │   • Quotation (SKT BUSINESS)        │
                                      │   • BAIT (SKT SERVICES)             │
                                      └─────────────────────────────────────┘
```

### Data Model & State

1. **Entitas Baru: `ProductCatalogItem` (`productCatalog[]`)**
   - `id`: ID internal permanen (sebagai primary key / foreign key saat migrasi database).
   - `sku`: Kode SKU unik (contoh: `SKT-SW-001`, `SKT-HW-001`, `SKT-SVC-001`, `SKT-SALE-001`).
   - `category`: `'Jasa Software' | 'Jasa Hardware' | 'Jasa Service' | 'Penjualan Hardware Tanpa Pasang'`.
   - `name`: Nama produk/jasa standar (tampil pada kolom `PRODUCT NAME` di Invoice).
   - `defaultDescription`: Deskripsi/spesifikasi bawaan untuk baris dokumen.
   - `unit`: Satuan baku (`Paket`, `Unit`, `Jam`, `Bulan`, `Lisensi`, `Titik`).
   - `costPrice`: Harga modal / estimasi HPP untuk kalkulasi margin internal.
   - `sellingPrice`: Harga jual default (IDR).
   - `defaultTaxPercent`: Preferensi PPN bawaan (misalnya `0` atau `11`).
   - `warrantyMonths`: Durasi garansi layanan/produk standar dalam bulan.
   - `linkedSparePartId`: Referensi opsional (`string | null`) ke item Gudang fisik—aktif khusus kategori *Penjualan Hardware Tanpa Pasang*.
   - `isActive`: Penanda apakah SKU masih aktif ditawarkan di pemilih dokumen.
   - `notes`, `createdAt`, `updatedAt`.

2. **Perluasan Relasi pada Entitas Transaksi Eksisting**
   - **`QuotationLineItem`**: Menambah field opsional `catalogItemId`, `itemCode` (SKU), dan `productName` agar item penawaran menyimpan kode SKU sejak tahap penawaran dan terbawa mulus saat dikonversi menjadi Invoice.
   - **`ClientInvoiceLineItem`**: Menambah field opsional `catalogItemId` serta penanda `stockDeductedForPartId` / tracking sinkronisasi pada level Invoice (`stockSyncedAt` / log mutasi keluar ber-`invoiceId`) guna mencegah pemotongan stok ganda.
   - **`ServiceReport`**: Menambah array `serviceCatalogItems` (`catalogItemId`, `sku`, `serviceName`, `category`, `qty`, `unit`, `unitPrice`, `notes`) untuk mencatat layanan SKU yang dikerjakan di BAIT.

### Interactive Component & State Mapping

- **Tampilan Master Katalog SKU**:
  - Tab kategori memfilter tabel secara instan dan mengubah tombol cepat *Tambah Item* agar default memilih kategori yang sedang dibuka.
  - Generator SKU otomatis menghitung nomor urut berikutnya berdasarkan prefix kategori dan memvalidasi duplikasi case-insensitive sebelum menyimpan.
  - Khusus tab *Penjualan Hardware Tanpa Pasang*, tersedia tombol bantuan **"Buat SKU dari Stok Gudang"** untuk mengimpor item spare part yang sudah ada di Gudang sekaligus menautkan `linkedSparePartId` dalam satu klik.
- **Form Quotation & Form Invoice**:
  - Tiap baris item memiliki pemilih cepat SKU dengan pengelompokan 4 kategori. Memilih SKU langsung memperbarui state baris (`itemCode`, `productName`, `description`, `itemType`, `unit`, `unitPrice`, `catalogItemId`).
  - Pada form Invoice, ketika status bukan `Draft`/`Dibatalkan` dan ada item dengan `linkedSparePartId`, handler penyimpanan memeriksa selisih terhadap log mutasi keluar Invoice tersebut; jika belum pernah dipotong, sistem otomatis mengurangi `stockQty` pada `spareParts[]` dan menambahkan entri ke riwayat keluar gudang (`replacementLogs[]` dengan referensi nomor Invoice).
- **Form BAIT & Aksi Konversi Invoice**:
  - Handler tambah jasa SKU di form BAIT mengizinkan teknisi memilih SKU dari kategori *Jasa Software*, *Jasa Hardware*, atau *Jasa Service*.
  - Aksi **Konversi ke Invoice** dari BAIT menggabungkan daftar jasa SKU dan daftar spare part terpakai (termasuk SKU/kode part dan harga jual) ke dalam draf `InvoicePrefillDraft`.

### Database Migration Roadmap *(Tahap Integrasi Database Sistem Nanti)*

Saat sistem siap beralih dari penyimpanan lokal browser ke database persisten terpusat (baik **Cloud SQL PostgreSQL** maupun **Firebase Firestore**):

```text
  [Fase Sekarang: Local Adapter]          [Fase Berikutnya: DB Server / Cloud]
  ──────────────────────────────          ────────────────────────────────────
  VaultData di localStorage               Tabel / Koleksi Terpisah per Domain:
  • productCatalog[]              ───►    1. product_catalog (UNIQUE INDEX sku)
  • spareParts[]                  ───►    2. spare_parts (PK id, stock_qty)
  • clientInvoices[] & items      ───►    3. client_invoices + invoice_items
  • serviceReports[]              ───►    4. service_reports + report_services
  • partOutLogs[]                 ───►    5. inventory_movements (ledger stok)
```

- **Keamanan & Konsistensi Transaksi**:
  1. Kode SKU memiliki indeks unik (*Unique Constraint*) di level database agar tidak bentrok ketika banyak admin bekerja bersamaan.
  2. Pemotongan stok untuk *Penjualan Hardware Tanpa Pasang* saat aktivasi Invoice dieksekusi di dalam transaksi atomik server/database (*database transaction*) agar stok tidak pernah minus akibat dua Invoice bersamaan.
  3. Seluruh data operasional akan dibatasi per hak akses pengguna (*RBAC*: Admin/Finance mengelola harga & HPP katalog, Teknisi hanya melihat daftar SKU jasa tanpa perlu melihat HPP, Client hanya melihat dokumen resmi).
