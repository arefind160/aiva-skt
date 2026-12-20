# Modul Managed Service & Kontrak Layanan SKT

Modul **Managed Service & Kontrak Layanan** mengelola seluruh layanan berdurasi dan berlangganan milik PT. SKT Global Indonesia—mulai dari **IT Maintenance & Support**, **Email Server Bisnis**, **Pembuatan & Maintenance Website**, **Custom Sistem / ERP**, hingga **Cloud, Infrastruktur Server & Keamanan Siber** (mengacu pada portofolio resmi layanan SKT)—lengkap dengan jadwal tagihan berulang otomatis ke Invoice, pemantauan aset/domain/sistem terkelola, jadwal pemeliharaan atau audit rutin, SLA, kuota tiket/visit, serta visibilitas klien dan ekspor PDF resmi.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Rencana ini telah diperbarui untuk mengakomodasi seluruh lini layanan kontrak PT. SKT Global Indonesia (`sktgi.com/services/`) di atas keputusan arsitektur yang sudah Anda konfirmasi sebelumnya.

- **Ragam Kategori Kontrak Layanan SKT (Revisi Baru)**: Satu kontrak kini mendukung tipe layanan yang spesifik dan adaptif—bukan hanya maintenance fisik—yaitu **IT Maintenance & Support**, **Email Server Bisnis**, **Website & Digital Foundation**, **Custom Sistem / ERP Retainer**, **Cloud & Server Infrastruktur**, serta **Jaringan & Keamanan Siber**.
- **Alur Penagihan Berulang (Confirmed)**: Setiap kontrak menghasilkan jadwal tagihan berulang secara otomatis (Bulanan, Triwulan, Semester, atau Tahunan) dengan konversi 1-klik ke form pembuatan Invoice klien serta sinkronisasi status lunas dua arah.
- **Cakupan Operasional Adaptif (Confirmed + Revisi)**: Selain daftar aset dari Basis Data Aset, jadwal kunjungan/pemeliharaan rutin, target SLA, dan kuota tiket/visit, setiap kontrak menyimpan **parameter teknis sesuai lini layanan** (seperti domain & kuota mailbox untuk Email Server, URL & resource hosting/cloud untuk Website & Sistem, atau jadwal backup & patch server).
- **Portal Klien & Ekspor PDF (Confirmed)**: Perusahaan klien dapat memantau seluruh kontrak aktif mereka (IT Maintenance, Email Server, Website, Sistem, maupun Cloud), sisa masa berlaku, kuota layanan, jadwal pemeliharaan rutin, serta mengunduh PDF Ringkasan Kontrak & SLA resmi SKT.
- **Penempatan Menu Utama (Confirmed)**: Menempati menu tersendiri di bawah kelompok **Operasional IT & Layanan**.

---

### 1. Overview & Core Concept

- **What It Does**: Menjadi pusat pengelolaan seluruh kontrak layanan berdurasi dan langganan berkala SKT kepada klien dari aktivasi awal hingga perpanjangan (*renewal*), menyatukan aspek komersial (siklus tagihan, renewal domain/server/kontrak, konversi Invoice) dengan aspek teknis (aset/domain/sistem terkelola, jadwal preventif/backup/audit rutin, SLA, dan kuota support).
- **Target Audience / Persona**:
  - **Admin / Owner & Staff Admin**: Menyusun kontrak layanan dari preset layanan resmi SKT atau item Katalog SKU, memantau kontrak yang akan jatuh tempo perpanjangan, serta mengelola ruang lingkup dan aset/domain klien.
  - **Teknisi / Staf IT & Tim Sistem**: Melihat aset, server, domain email, website, maupun sistem yang tercakup dalam kontrak, menjalankan jadwal pemeliharaan/audit/backup rutin, menerbitkan Maintenance/BAIT, dan menjaga kepatuhan SLA tiket.
  - **Divisi Finance**: Mengelola jadwal tagihan berulang (*recurring billing*), mengonversi tagihan periode jatuh tempo menjadi Invoice resmi, serta memantau status pelunasan per termin.
  - **User Client & Client Finance**: Mengakses ringkasan seluruh layanan berlangganan milik perusahaannya di Portal Klien, memantau kuota support/visit, memeriksa tanggal renewal domain/server/kontrak, dan mengunduh PDF Kontrak & SLA.
- **Key Value**: Mengakomodasi realitas bisnis multi-layanan SKT (infrastruktur IT, email server, website, sistem custom/ERP, dan cloud) dalam satu sistem terpadu tanpa perlu mencatat kontrak langganan di modul terpisah atau spreadsheet eksternal.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Pembuatan Kontrak Berbasis Kategori & Preset Layanan SKT**:
     - Admin/Staff memilih klien, cabang, nomor kontrak resmi SKT, serta **Kategori Layanan SKT** (*IT Maintenance & Support*, *Email Server Bisnis*, *Website & Enterprise Web*, *Custom Sistem / ERP*, *Cloud & Server Infrastruktur*, atau *Jaringan & Keamanan Siber*).
     - Tersedia tombol **Template Layanan Cepat** (mis. *Paket Email Server Bisnis*, *Retainer Website & Hosting*, *Maintenance Sistem / ERP*, *IT Infrastructure Managed Service*) serta integrasi tarik item langsung dari **Master Katalog SKU**.
     - Form secara dinamis menampilkan blok **Spesifikasi Teknis Layanan** sesuai kategori yang dipilih (mis. *Domain Utama, Jumlah Akun Mailbox, Kapasitas Storage, Mail Server Host* untuk Email Server; *URL Aplikasi, Hosting/Cloud Provider, Lingkungan Server, Masa Garansi/Maintenance* untuk Website & Sistem; serta pilihan *Aset Terkelola* dari Basis Data Aset untuk semua kategori).
  2. **Otomasi Jadwal Tagihan & Pemeliharaan/Review Rutin**:
     - Berdasarkan tanggal mulai, durasi kontrak (mis. 3 / 6 / 12 / 24 bulan), siklus tagihan, dan frekuensi pemeliharaan (Bulanan, Triwulan, Semester, Tahunan, atau *Remote/On-Demand*), sistem menyusun **Jadwal Tagihan Berulang** dan **Jadwal Pemeliharaan / Audit Rutin** secara otomatis.
  3. **Eksekusi Harian di Panel Detail Kontrak (4 Tab Terfokus)**:
     - **Tab Ringkasan & Cakupan**: Menampilkan detail kontrak, spesifikasi teknis layanan (domain/server/URL/mailbox atau aset terkelola), syarat & ketentuan, dan tombol cepat **Perpanjang Kontrak**.
     - **Tab Pemeliharaan & Kunjungan Rutin**: Daftar jadwal *On-Site Visit*, *Backup & Patch Check*, atau *Audit Website/Sistem/Mail Server*, lengkap dengan tombol **Selesai** dan **Buat Maintenance / BAIT**.
     - **Tab Jadwal Tagihan & Invoice**: Daftar periode termin tagihan beserta status (`Menunggu Penagihan`, `Invoice Terbit`, `Lunas`) dan tombol **Buat Invoice** untuk mengonversi langsung ke Invoice klien.
     - **Tab Tiket & SLA**: Rekap tiket helpdesk tertaut, indikator kuota tiket & kunjungan terpakai terhadap batas periode, dan tingkat kepatuhan SLA respons/penyelesaian.
  4. **Portal Klien & Ekspor PDF Resmi**:
     - Klien melihat kartu ringkasan tiap layanan kontrak aktif beserta spesifikasi teknis (seperti masa aktif domain/email/website/sistem), sisa kuota support, jadwal kunjungan/maintenance mendatang, serta tombol **Unduh PDF Ringkasan Kontrak**.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Konsol operasional B2B enterprise yang bersih, terstruktur, dan konsisten dengan sistem AIVA SKT (permukaan kartu datar berbatas 1px, tanpa kotak bersarang berlebihan, dan fokus pada kejelasan tabel serta indikator durasi kontrak).
  - *Color Palette & Mood*: Mendukung penuh *Light & Dark Mode* menggunakan palet kanvas netral (`zinc-50` / `zinc-950`), kartu (`white` / `zinc-900`), aksen merek kuning-emas (`brand-500`), serta warna status semantik berlabel teks (*Aktif / Lunas* hijau `emerald`, *Akan Berakhir / Jatuh Tempo Dekat* kuning `amber`, *Berakhir / Melewati Kuota* merah `red`).
  - *Typography & Hierarchy*: Menjaga hierarki judul–tabel–metadata platform dengan penegasan `font-mono tabular-nums` pada nomor kontrak, durasi tanggal, nominal tagihan berulang, jam SLA, dan rasio pemakaian kuota.
  - *Component Styling & Layout*: Tata letak daftar kontrak dan inspektor detail bertab dengan tabel berkerapatan tinggi, pemisah metadata horizontal bergaya tipografis (`·`), filter cepat per **Kategori Layanan** dan **Status Kontrak**, serta kondisi kosong (*empty state*) dengan tombol aksi langsung.

- **Interactive Feedback & Motion**: Pergantian kategori layanan menampilkan bagian spesifikasi teknis secara instan tanpa perpindahan halaman; indikator peringatan muncul otomatis saat kontrak mendekati masa berakhir ($\le 30$ hari), ada tagihan berulang yang belum diterbitkan Invoice-nya, atau kuota support/kunjungan periode ini hampir habis.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Satu Modul Kontrak Terpadu dengan Atribut Teknis Adaptif per Lini Layanan**
  - *Chosen Approach*: Menyatukan seluruh layanan kontrak SKT (IT Maintenance, Email Server, Website, Sistem/ERP, Cloud/Server, Jaringan & Security) dalam satu modul **Managed Service & Kontrak**, namun melengkapi setiap kontrak dengan `serviceCategory` dan blok spesifikasi teknis terstruktur yang menyesuaikan kategorinya.
  - *Why*: Memudahkan manajemen dan klien melihat seluruh layanan aktif dalam satu tempat (mis. satu perusahaan klien bisa berlangganan IT Maintenance sekaligus Email Server dan Maintenance Website dalam kontrak terpisah atau tergabung), tanpa harus membuat 4–5 menu terpisah yang memecah data tagihan berulang.
  - *Alternatives Considered*: Memisahkan modul *Hosting/Email/Website Subscription* dari *IT Maintenance Contract*. Opsi ini ditolak karena alur durasi kontrak, jadwal tagihan berulang ke Invoice, kuota support/tiket, dan renewal identik untuk seluruh layanan kontrak tersebut.

- **Decision 2: Dukungan Frekuensi Pemeliharaan Fleksibel (On-Site Visit maupun Remote Check/Audit)**
  - *Chosen Approach*: Setiap kontrak dapat memilih mode pemeliharaan **Kunjungan On-Site**, **Remote Monitoring & Patch**, atau **On-Demand / Support Tiket Saja** (untuk layanan seperti Pembuatan Website atau Email Server yang tidak selalu memerlukan kunjungan fisik bulanan, melainkan cek uptime/SSL/backup berkala).
  - *Why*: Menyesuaikan alur operasional nyata layanan digital/server agar tim teknis tidak dibebani jadwal visit fisik fiktif untuk kontrak berbasis remote/cloud.
  - *Alternatives Considered*: Mewajibkan jadwal kunjungan on-site bulanan pada setiap kontrak. Opsi ini ditolak karena tidak relevan untuk kontrak email server atau pemeliharaan website/sistem jarak jauh.

- **Decision 3: Sinkronisasi Dua Arah Jadwal Tagihan dengan Invoice Klien**
  - *Chosen Approach*: Periode tagihan pada kontrak menghasilkan prefill Invoice 1-klik (`linkedManagedContractId` dan `linkedBillingPeriodId`) dan membaca status pembayaran Invoice terkait secara langsung untuk memperbarui status periode (`Invoice Terbit` $\rightarrow$ `Lunas`).
  - *Why*: Menjamin tim Finance dan Owner selalu melihat angka tagihan berulang yang akurat tanpa risiko Invoice terbit ganda maupun status lunas yang tidak sinkron.
  - *Alternatives Considered*: Pencatatan status bayar manual terpisah di modul kontrak. Opsi ini ditolak karena rawan ketidaksesuaian dengan pembukuan Invoice & AR.

- **Decision 4: Pemisahan Tegas dari Kontrak Vendor Eksternal**
  - *Chosen Approach*: Kontrak *Vendor IT* tetap dikelola di menu Helpdesk sebagai kontrak pihak ketiga (biaya keluar), sementara **Managed Service & Kontrak Layanan** mengelola kontrak layanan SKT kepada klien (pendapatan berulang & layanan keluar).
  - *Why*: Mencegah tercampurnya data SLA vendor dengan kewajiban kontrak SKT terhadap klien.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                   AIVA SKT Storage & Normalization Engine                  │
│   [managedServiceContracts] ◄──► [clientInvoices] [helpdeskTickets]        │
│   ◄──► [productCatalog] [entries / Basis Data Aset] [serviceReports]       │
└──────────────┬─────────────────────────┬────────────────────────┬──────────┘
               │                         │                        │
               ▼                         ▼                        ▼
┌───────────────────────────┐ ┌────────────────────┐ ┌───────────────────────┐
│  Operasional IT Workspace │ │ Finance & Billing  │ │     Portal Klien      │
│  (Managed Service Modul)  │ │                    │ │  (Client & Finance)   │
│                           │ │ - Prefill Invoice  │ │                       │
│ - Filter Lini Layanan SKT │ │   dari Termin      │ │ - Layanan Terkontrak  │
│ - Form Kontrak + Preset   │ │ - Tarik Item SKU   │ │ - Spec Teknis         │
│ - Tab Spec & Aset/Domain  │ │ - Sinkron Lunas    │ │   (Domain/Server/Aset)│
│ - Tab Jadwal Rutin & BAIT │ └─────────┬──────────┘ │ - Kuota & Jadwal      │
│ - Tab Tagihan Berulang    │           │            │ - Ekspor PDF Kontrak  │
│ - Tab Tiket & SLA         │           │            └───────────┬───────────┘
└──────────────┬────────────┘           │                        │
               │                        ▼                        │
               │             ┌────────────────────┐              │
               └────────────►│  SKT PDF Generator │◄─────────────┘
                             │ (Kop Resmi SKT &   │
                             │  Ringkasan Kontrak)│
                             └────────────────────┘
```

- **Data Model & State**:
  - **Kategori Layanan (`ManagedServiceCategory`)**: `'IT Maintenance & Support'` | `'Email Server Bisnis'` | `'Website & Enterprise Web'` | `'Custom Sistem & ERP'` | `'Cloud & Infrastruktur Server'` | `'Jaringan & Keamanan Siber'`.
  - **Entitas Kontrak (`ManagedServiceContract`)**:
    - *Identitas & Klien*: `contractNumber`, `title`, `serviceCategory`, `serviceMode` (`'On-Site & Remote'` | `'Remote Monitoring & Support'` | `'Maintenance & Retainer'`), `companyId`, `branchId`, `clientPic`, `clientPhone`, `assignedLead`.
    - *Durasi & Pembaruan*: `startDate`, `endDate`, `status` (`'Draft'` | `'Aktif'` | `'Akan Berakhir'` | `'Berakhir'` | `'Diperpanjang'`), `reminderDaysBeforeExpiry`.
    - *Spesifikasi Teknis Adaptif (`technicalSpecs`)*: Struktur fleksibel sesuai kategori layanan—memuat `domainOrUrl`, `serverOrHostingInfo`, `emailAccountQuota`, `storageQuota`, `sslOrDomainExpiry`, `applicationModules`, `backupSchedule`, dan `managedAssetIds` (relasi ke Basis Data Aset termasuk Aset Hardware, Jaringan & VPN, Sesi Remote, maupun Lisensi Software).
    - *SLA & Kuota*: `slaResponseHours`, `slaResolutionHours`, `supportWindow`, `monthlyTicketQuota`, `monthlyVisitQuota`, `overageNote`.
    - *Komersial & Tagihan Berulang*: `billingCycle` (`'Bulanan'` | `'Triwulan'` | `'Semester'` | `'Tahunan'` | `'Termin Project + Retainer'`), `recurringFee`, `taxPercent`, `catalogLineItems` (item jasa/lisensi dari Master Katalog SKU), `billingSchedules[]`, `visitSchedules[]`, dan `termsAndConditions`.
  - **Jadwal Tagihan (`ManagedServiceBillingPeriod`)**: `id`, `periodIndex`, `periodLabel`, `billingDate`, `dueDate`, `amount`, `status` (`'Menunggu Penagihan'` | `'Invoice Terbit'` | `'Lunas'`), `invoiceId`, `invoiceNumber`.
  - **Jadwal Pemeliharaan / Audit (`ManagedServiceVisitSchedule`)**: `id`, `visitNumber`, `scheduledDate`, `visitType` (`'Preventive Maintenance On-Site'` | `'Cek Server, Backup & SSL'` | `'Audit & Update Website/Sistem'` | `'Audit Email Server & Keamanan'`), `deliveryMode` (`'On-Site'` | `'Remote'`), `assignedTechnician`, `status` (`'Terjadwal'` | `'Selesai'` | `'Dijadwalkan Ulang'`), `linkedMaintenanceId`, `linkedReportId`, `notes`.

- **Interactive Component & State Mapping**:
  - **Preset Layanan & Pemetaan SKU**: Memilih kategori atau preset layanan resmi SKT otomatis mengisi template judul, SLA standar, mode pemeliharaan, dan memunculkan kolom spesifikasi teknis yang relevan (mis. kolom Domain & Kuota Mailbox saat memilih *Email Server Bisnis*).
  - **Generator Jadwal Otomatis**: Kalkulasi ulang otomatis daftar periode tagihan (`billingSchedules`) dan jadwal pemeliharaan (`visitSchedules`) saat tanggal mulai, akhir kontrak, siklus tagihan, atau frekuensi maintenance diubah di editor kontrak, tetap mempertahankan catatan periode yang sudah lunas/selesai saat kontrak diedit.
  - **Konversi Lintas Modul**:
    - *Periode Tagihan $\rightarrow$ Invoice*: Menyalurkan detail item layanan SKU, periode termin, pajak, dan ID periode kontrak ke editor Invoice, serta mengunci status sinkronisasi saat Invoice tersimpan atau dilunasi.
    - *Jadwal Pemeliharaan $\rightarrow$ Maintenance / BAIT*: Membuka form pencatatan Maintenance atau BAIT dengan perusahaan, cabang, aset kontrak, dan deskripsi checklist layanan sudah terisi, lalu menyimpan tautan ID laporan kembali ke jadwal kunjungan.
    - *Perpanjangan Kontrak (Renewal)*: Menduplikasi ruang lingkup aset/domain, SLA, dan item layanan ke kontrak periode berikutnya, sekaligus menandai kontrak lama sebagai `Diperpanjang` agar histori tagihan dan SLA periode sebelumnya tetap utuh.

- **Key Sequences & Integrations**:
  1. **Integrasi Basis Data Aset**: Kontrak dapat mengaitkan entri bertipe *Aset Hardware*, *Jaringan & VPN*, *Lisensi Software*, maupun *Sesi Remote* (misal untuk server email/cloud atau VM aplikasi klien) sehingga teknisi dapat langsung menelusuri detail teknis infrastruktur klien.
  2. **Integrasi Tiket Helpdesk & Kuota**: Form tiket internal maupun Portal Klien menampilkan pilihan kontrak Managed Service aktif milik klien yang dipilih, menghitung otomatis pemakaian kuota tiket per bulan/periode dan menampilkan status SLA secara akurat.
  3. **Ekspor PDF Kontrak & SLA**: Menggunakan kop surat resmi PT. SKT Global Indonesia untuk mencetak dokumen Ringkasan Kontrak Managed Service yang mencakup identitas klien, rincian paket/kategori layanan, spesifikasi teknis (aset/domain/server/URL), target SLA, kuota, dan jadwal tagihan/pemeliharaan.
