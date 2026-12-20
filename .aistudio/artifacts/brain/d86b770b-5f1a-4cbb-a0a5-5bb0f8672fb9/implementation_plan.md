# Master Data Katalog Produk & Layanan SKU serta Integrasi Alur Dokumen

Rencana ini membangun modul **Master Katalog Produk & Layanan** terpadu berbasis kode **SKU** untuk empat lini bisnis perusahaan (*Jasa Software*, *Jasa Hardware*, *Jasa Service*, dan *Penjualan Hardware Tanpa Pasang*), lengkap dengan integrasi langsung ke **Quotation**, **Invoice**, **pemotongan stok Gudang otomatis**, **Berita Acara (BAIT)**, serta skema data yang siap dimigrasikan ke database server/cloud.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Pilihan berikut sudah dikonfirmasi melalui klarifikasi perencanaan dan menjadi acuan utama implementasi:

- **Struktur Modul Master Data**: Satu modul **Master Katalog Produk & Layanan** terpadu dengan **4 tab kategori utama** (*Jasa Software*, *Jasa Hardware*, *Jasa Service*, dan *Penjualan Hardware Tanpa Pasang*) serta tab ringkasan *Semua Item*.
- **Aturan Penomoran Kode SKU**: Generator otomatis membuat kode berurutan dengan prefix per kategori (`SKT-SW-xxx`, `SKT-HW-xxx`, `SKT-SVC-xxx`, `SKT-SALE-xxx`) dan tetap dapat diubah manual dengan validasi anti-duplikat.
- **Integrasi Alur Operasional**:
  1. Auto-isi **SKU, Nama Produk, Deskripsi, Satuan, dan Harga** saat membuat **Quotation** dan **Invoice** (serta terbawa saat konversi Quotation → Invoice).
  2. **Pemotongan stok Gudang otomatis** (disertai catatan barang keluar ber-referensi nomor Invoice) khusus item **Penjualan Hardware Tanpa Pasang** yang ditautkan ke stok fisik Gudang.
  3. Pencatatan **Jasa SKU** langsung di form **Berita Acara (BAIT)** beserta opsi menariknya ke draf Invoice.
- **Strategi Penyimpanan Data**: Tahap ini menyimpan data di browser (`localStorage`) agar langsung operasional, dengan skema entitas relasional (`catalogItemId`, `sku`, `linkedSparePartId`) dan fungsi adaptor yang siap dimigrasikan ke database server/cloud (**PostgreSQL** atau **Firestore**) tanpa mengubah struktur dokumen transaksi.

> [!NOTE]
> **Rekomendasi Momen Pemotongan Stok Gudang**: Untuk mencegah stok terpotong ganda atau berkurang oleh dokumen konsep, pemotongan stok otomatis untuk *Penjualan Hardware Tanpa Pasang* dijalankan satu kali secara idempoten saat Invoice disimpan dengan status aktif (selain `Draft` dan `Dibatalkan`), lalu mencatat jejak mutasi keluar bernomor Invoice agar audit gudang tetap konsisten.

---

## 1. Overview & Core Concept

- **What It Does**:
  Menyediakan pusat data terpadu untuk seluruh layanan dan barang jual perusahaan. Setiap item memiliki **Kode SKU unik**, kategori bisnis, nama produk standar (untuk kolom nama produk di dokumen resmi), deskripsi default, satuan, estimasi harga modal (HPP), harga jual default, durasi garansi standar, tarif PPN bawaan, serta tautan opsional ke stok fisik Gudang khusus untuk barang hardware yang dijual lepas tanpa jasa instalasi.
- **Target Audience / Persona**:
  - **Admin / Sales**: Mengelola katalog harga & kode SKU secara terpusat, serta menyusun Quotation dan Invoice dengan cepat tanpa ketik ulang.
  - **Tim Gudang**: Memantau ketersediaan hardware lepas dan menerima pencatatan mutasi keluar otomatis setiap kali Invoice penjualan hardware terbit.
  - **Teknisi / Field Engineer**: Memilih SKU Jasa yang dikerjakan di form Berita Acara (BAIT) untuk dokumentasi layanan lapangan.
  - **Finance**: Memastikan keseragaman SKU pada tagihan, visibilitas margin (HPP vs harga jual), dan kesiapan analisis pendapatan per lini jasa/produk.
- **Key Value**:
  Menyeragamkan penulisan kode SKU & nama produk di seluruh dokumen PDF perusahaan (*Quotation*, *Invoice*, *BAIT*), mempercepat pembuatan penawaran/tagihan, menghilangkan selisih stok pada penjualan hardware lepas, serta menata struktur relasional sebelum migrasi database penuh.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Kelola Master Katalog Produk & Layanan (4 Tab Kategori)**:
   - Pengguna membuka menu **Master Katalog SKU** pada kelompok navigasi operasional/komersial.
   - Bagian atas menampilkan strip ringkasan 4 metrik (*Total SKU Aktif*, *Jasa Software & Hardware*, *Jasa Service*, *Hardware Tanpa Pasang*).
   - Di bawahnya terdapat **segmented tab bar** (`Semua` | `Jasa Software` | `Jasa Hardware` | `Jasa Service` | `Hardware Tanpa Pasang`), kolom pencarian instan (berdasarkan Kode SKU, Nama Produk, atau Spesifikasi), filter status aktif/nonaktif, dan satu tombol aksi utama **Tambah Item SKU**.
   - Pada form **Tambah / Edit SKU**:
     - Memilih kategori otomatis mengisi usulan kode SKU berikutnya (mis. `SKT-SW-001` untuk Software, `SKT-HW-001` untuk Jasa Hardware, `SKT-SVC-001` untuk Service, `SKT-SALE-001` untuk Hardware Tanpa Pasang), yang bebas diedit manual dengan pemeriksaan keunikan kode.
     - Mengisi nama standar produk, deskripsi default, satuan (`Paket`, `Unit`, `Jam`, `Bulan`, `Lisensi`, `Titik`), harga modal (HPP), harga jual default, PPN default, dan garansi (bulan).
     - Khusus kategori **Penjualan Hardware Tanpa Pasang**, tersedia pemilih **Tautkan ke Stok Gudang** serta tombol bantu **"Buat SKU dari Stok Gudang"** untuk mengimpor item yang sudah ada di Gudang beserta stok dan harga jual saran otomatis.

2. **Auto-Isi SKU di Form Quotation & Invoice**:
   - Pada bagian rincian item di form **Quotation** dan **Invoice**, setiap baris atau panel tambah item menyediakan pemilih cepat **Pilih dari Master Katalog SKU** yang dikelompokkan berdasarkan 4 kategori.
   - Saat SKU dipilih, sistem langsung mengisi `Kode SKU`, `Tipe Item` (*Jasa / Layanan*, *Spare Part / Hardware*, atau *Lisensi*), `Nama Produk`, `Deskripsi`, `Satuan`, dan `Harga Satuan`, namun tetap fleksibel jika admin ingin menyesuaikan harga khusus klien.
   - Saat **Quotation → Invoice** dikonversi, `catalogItemId`, `itemCode` (SKU), dan `productName` otomatis terbawa ke baris Invoice.

3. **Pemotongan Stok Gudang Otomatis (Penjualan Hardware Tanpa Pasang)**:
   - Jika baris Invoice menautkan SKU kategori *Penjualan Hardware Tanpa Pasang* yang terhubung ke item Gudang (`linkedSparePartId`), tampilan Invoice memperlihatkan indikator sisa stok gudang secara langsung di samping baris item.
   - Saat Invoice disimpan dengan status aktif (bukan `Draft` / `Dibatalkan`), sistem memotong kuantitas stok di Master Gudang sesuai jumlah terjual dan menambahkan log barang keluar bertanda referensi nomor Invoice agar tidak terpotong ulang ketika Invoice dibuka/diedit kembali.

4. **Pemilihan Jasa SKU di Berita Acara (BAIT) & Tarik ke Invoice**:
   - Form **Buat / Edit Berita Acara (BAIT)** menambahkan bagian **Jasa & Layanan Terpakai (SKU)** di dekat bagian *Spare Part Terpakai*, memfilter pilihan dari kategori *Jasa Software*, *Jasa Hardware*, dan *Jasa Service*.
   - Daftar jasa SKU tampil pada detail BAIT dan cetakan PDF **Berita Acara (SKT SERVICES)**, serta dapat langsung ditarik ke draf Invoice melalui aksi **Buat Invoice dari BAIT** bersama daftar spare part terpakai.

### Visual Identity & Theme

- **Aesthetic Direction**: Enterprise SaaS utilitarian yang bersih, terstruktur, dan menyatu dengan sistem AIVA SKT yang sudah berjalan.
- **Color Palette & Mood**: Disiplin distribusi **60-30-10** yang mendukung mode Terang (`#FFFFFF` / `#F8FAFC`) dan mode Gelap (`#09090B` / `#18181B`), permukaan berbingkai 1px halus (`1px solid`), warna status semantik hanya untuk kondisi stok/aktif (hijau untuk stok aman/aktif, amber untuk stok menipis, merah untuk stok habis/nonaktif), serta aksen emas merek (`#E8C21B` / `brand-500`) pada tombol CTA utama dan indikator tab aktif.
- **Typography & Hierarchy**: Hierarki sans-serif yang konsisten untuk judul dan keterbacaan tabel 12px–14px, dipadukan ketat dengan font **monospace bertabular** (`font-mono tabular-nums`) untuk seluruh **Kode SKU**, nominal HPP, harga jual, margin, dan jumlah stok agar kolom angka sejajar vertikal.
- **Component Styling & Layout**:
  - Kedalaman satu tingkat (*single-elevation*), tanpa kartu bersarang di dalam kartu maupun garis aksen tebal di sisi kiri.
  - Tabel berkerapatan tinggi (`38px–44px` per baris) dengan perataan teks kiri dan angka kanan, metadata kategori/status sebagai teks bersih berpemisah titik tengah (`·`) tanpa kapsul pill dekoratif, serta tombol segmen tab satu baris (`whitespace-nowrap shrink-0`).
  - Melengkapi 4 state tampilan wajib: *Populated* (tabel katalog padat), *Empty State* (panduan singkat + tombol tambah SKU pertama di kategori terkait), *Filtered/Search State* (pencarian instan + reset filter), dan umpan balik validasi/simpan seketika.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Katalog Produk & Layanan Terpisah dari Master Gudang, Terhubung Lewat Tautan**:
  - *Chosen Approach*: Membuat entitas **Master Katalog SKU** tersendiri untuk keempat kategori usaha, lalu menghubungkan kategori *Penjualan Hardware Tanpa Pasang* secara opsional ke item fisik di **Master Gudang** (`linkedSparePartId`).
  - *Why*: Jasa software, jasa instalasi hardware, dan jasa perbaikan tidak memiliki stok fisik di rak gudang, sementara penjualan hardware lepas tetap memerlukan kontrol stok fisik, harga modal supplier, dan audit stok opname.
  - *Alternatives Considered*: Menyatukan jasa ke dalam tabel Gudang Spare Part ditolak karena akan mengacaukan penghitungan stok opname fisik dan peringatan restock gudang.

- **Decision 2 — Prefix SKU Otomatis per Kategori + Edit Manual**:
  - *Chosen Approach*: Menghasilkan prefix baku (`SKT-SW-xxx`, `SKT-HW-xxx`, `SKT-SVC-xxx`, `SKT-SALE-xxx`) yang otomatis menaikkan nomor urut, sambil tetap mengizinkan penyesuaian manual dengan validasi anti-duplikat.
  - *Why*: Tim administrasi dan finance langsung mengenali jenis layanan hanya dari awalan kode SKU di Invoice/Quotation PDF, namun tetap fleksibel jika ada SKU standar pabrikan atau kode kontrak tertentu.
  - *Alternatives Considered*: Input manual murni atau kode acak penuh ditolak karena rentan tidak konsisten dan memperlambat pencatatan awal.

- **Decision 3 — Snapshot Harga & Nama pada Dokumen Transaksi**:
  - *Chosen Approach*: Saat SKU dipilih ke Quotation, Invoice, atau BAIT, sistem menyimpan referensi `catalogItemId` sekaligus menyalin nilai `sku`, `productName`, `unit`, dan `unitPrice` ke item dokumen.
  - *Why*: Perubahan harga jual pada Master Katalog di masa depan tidak mengubah nilai tagihan atau penawaran historis yang sudah terbit ke klien.
  - *Alternatives Considered*: Membaca harga secara dinamis terus-menerus dari Master Katalog ditolak karena berisiko merusak akurasi histori pembukuan.

- **Decision 4 — Penyimpanan Lokal dengan Struktur Siap Migrasi Database**:
  - *Chosen Approach*: Menyimpan koleksi katalog dan relasinya di `localStorage` pada tahap ini, dengan penamaan kunci relasional (`id`, `sku`, `catalogItemId`, `linkedSparePartId`) dan fungsi adaptor penyimpanan yang selaras dengan tabel relasional.
  - *Why*: Memungkinkan fitur langsung digunakan tanpa hambatan provisioning database saat ini, namun tetap siap dipindahkan ke **Cloud SQL (PostgreSQL)** atau **Firestore** saat integrasi database dijalankan.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         AIVA SKT Local Data Store                         │
│   localStorage (VaultData)  <──[Adaptor Terstruktur Siap Migrasi DB]──┤   │
│   • productCatalog[]  (Master SKU: SW / HW / SVC / SALE)                  │
│   • spareParts[]      (Stok Fisik Gudang, ditautkan ke SALE SKU)          │
│   • clientQuotations[], clientInvoices[], serviceReports[], partOutLogs[] │
└───────────────────┬───────────────────────────────┬───────────────────────┘
                    │                               │
                    ▼                               ▼
┌───────────────────────────────────┐ ┌─────────────────────────────────────┐
│   Modul Master Katalog SKU        │ │   Integrasi Transaksi & Operasional │
│   • 4 Tab Kategori + Tab Semua    │ │   • Pemilih SKU di Quotation & Inv  │
│   • Generator Prefix SKU Unik     │ │   • Auto-Potong Stok Gudang saat    │
│   • Form CRUD + Import Cepat dari │ │     Invoice Aktif (SALE SKU)        │
│     Stok Gudang                   │ │   • Pemilih Jasa SKU di BAIT        │
└───────────────────────────────────┘ │   • Konversi Quotation/BAIT → Inv   │
                                      └─────────────────┬───────────────────┘
                                                        │
                                                        ▼
                                      ┌─────────────────────────────────────┐
                                      │   Dokumen Resmi PDF                 │
                                      │   • Quotation & Invoice (SKU+Nama)  │
                                      │   • Berita Acara / BAIT (Jasa SKU)  │
                                      └─────────────────────────────────────┘
```

### Data Model & State

1. **Entitas Baru — Item Katalog Produk & Layanan (`productCatalog[]`)**:
   - `id`: Pengenal unik permanen (calon primary key saat migrasi DB).
   - `sku`: Kode SKU unik terindeks (mis. `SKT-SW-001`, `SKT-HW-001`, `SKT-SVC-001`, `SKT-SALE-001`).
   - `category`: `'Jasa Software' | 'Jasa Hardware' | 'Jasa Service' | 'Penjualan Hardware Tanpa Pasang'`.
   - `name`: Nama standar produk/jasa untuk dokumen penawaran dan tagihan.
   - `defaultDescription`: Uraian standar layanan atau spesifikasi perangkat.
   - `unit`: Satuan baku (`Paket`, `Unit`, `Jam`, `Bulan`, `Lisensi`, `Titik`).
   - `costPrice`: Harga modal / estimasi HPP internal (IDR).
   - `sellingPrice`: Harga jual default (IDR).
   - `defaultTaxPercent`: Tarif PPN bawaan item (misal `11` atau `0`).
   - `warrantyMonths`: Garansi standar layanan/produk dalam bulan.
   - `linkedSparePartId`: Referensi opsional ke item Gudang fisik—aktif khusus kategori *Penjualan Hardware Tanpa Pasang*.
   - `isActive`: Penanda aktif/arsip di pemilih dokumen.
   - `notes`, `createdAt`, `updatedAt`.

2. **Perluasan Entitas Transaksi Terkait**:
   - **Baris Penawaran (`QuotationLineItem`)**: Menambah `catalogItemId`, `itemCode` (SKU), dan `productName` agar kode SKU muncul sejak penawaran dan terbawa saat konversi menjadi Invoice.
   - **Baris Tagihan (`ClientInvoiceLineItem`)**: Menambah `catalogItemId` serta penanda sinkronisasi stok per Invoice (`syncedStockPartIds` / pencatatan log barang keluar ber-`invoiceId`) untuk menjamin pemotongan stok gudang berjalan tepat satu kali.
   - **Berita Acara (`ServiceReport`)**: Menambah daftar `serviceCatalogItems` (`catalogItemId`, `sku`, `serviceName`, `category`, `qty`, `unit`, `unitPrice`, `notes`) untuk mendokumentasikan jasa SKU yang dikerjakan dan menyertakannya saat konversi BAIT → Invoice.

### Interactive Component & State Mapping

- **Master Katalog SKU**:
  - Mengubah tab kategori langsung memfilter daftar tabel dan menetapkan kategori bawaan saat pengguna mengklik tombol *Tambah Item SKU*.
  - Mengubah pilihan kategori di modal/form memicu penghitung nomor SKU berikutnya berdasarkan prefix kategori terkait, kecuali pengguna sudah mengisi kode manual; validasi menolak penyimpanan jika kode SKU sudah terdaftar (case-insensitive).
  - Pada tab *Penjualan Hardware Tanpa Pasang*, aksi **Buat SKU dari Stok Gudang** membuka pemilih item Gudang yang belum memiliki SKU jual untuk dibuatkan entri katalog secara instan lengkap dengan tautan `linkedSparePartId`.
- **Form Quotation & Form Invoice**:
  - Pemilih SKU pada baris item mengelompokkan item aktif ke dalam 4 kategori; memilih satu SKU memperbarui state baris (`catalogItemId`, `itemCode`, `productName`, `description`, `itemType`, `unit`, `unitPrice`) sekaligus menampilkan sisa stok bila item bertaut ke Gudang.
  - Saat Invoice disimpan dengan status aktif (bukan `Draft` / `Dibatalkan`), fungsi sinkronisasi stok memeriksa apakah item bertautan Gudang pada Invoice tersebut sudah pernah dicatat keluar; jika belum, stok pada `spareParts[]` berkurang sejumlah `qty` dan log keluar baru tercatat dengan referensi nomor Invoice.
- **Form BAIT & Konversi ke Invoice**:
  - Pemilih Jasa SKU pada BAIT memfilter katalog aktif dari kategori *Jasa Software*, *Jasa Hardware*, dan *Jasa Service* dan menambahkannya ke daftar layanan dikerjakan.
  - Aksi **Buat Invoice dari BAIT** menggabungkan daftar Jasa SKU dan daftar Spare Part terpakai ke dalam draf Invoice dengan kode SKU dan harga default masing-masing.

### Database Migration Readiness *(Tahap Integrasi Database Berikutnya)*

Saat penyimpanan dipindahkan dari browser ke database terpusat (**Cloud SQL PostgreSQL** atau **Firebase Firestore**), struktur entitas di atas langsung dipetakan menjadi 5 tabel/koleksi utama tanpa mengubah alur UI:
1. `product_catalog` dengan indeks unik pada kolom `sku`.
2. `spare_parts` dengan tautan relasional dari `product_catalog.linked_spare_part_id`.
3. `client_quotations` & `client_invoices` (beserta baris item yang menyimpan `catalog_item_id` dan snapshot `sku`).
4. `service_reports` (beserta daftar jasa SKU terpakai).
5. `inventory_movements` sebagai buku besar keluar/masuk stok yang mengeksekusi pemotongan stok penjualan hardware di dalam transaksi atomik server serta menerapkan kontrol akses berbasis peran (**RBAC**: Admin/Finance melihat HPP & harga jual, Teknisi melihat katalog jasa tanpa detail HPP).
