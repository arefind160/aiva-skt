# Penyederhanaan Sidebar & Penataan Ulang Navbar Atas

Rencana ini bertujuan meminimalkan kepadatan sidebar kiri agar ruang menu utama lebih lega dan fokus. Seluruh kontrol akun, bahasa, tema tampilan, dan akses cepat absensi dipusatkan secara rapi ke bar atas (navbar) melalui ikon Dark Mode terpisah dan menu dropdown profil berbentuk bulat.

---

## Tinjauan & Keputusan Utama

> [!IMPORTANT]
> Ringkasan keputusan yang sudah dikonfirmasi dan satu pilihan default yang perlu Anda pastikan sebelum implementasi dijalankan.

- **Keputusan Terkonfirmasi — Tata Letak Bahasa & Tema**: Menggunakan **ikon Dark/Light Mode terpisah** di bar atas dekat ikon notifikasi, sementara pengaturan **Bahasa (ID/EN)** dan **Tema Tampilan** tetap tersedia di dalam **dropdown menu profil**.
- **Keputusan Terkonfirmasi — Info Absensi & Tombol Check-Out**: Informasi jam masuk shift aktif dan tombol **Check-Out** dipindahkan ke dalam **dropdown menu profil** sehingga footer sidebar bisa dihapus sepenuhnya.
- **Pilihan Terbuka — Filter Perusahaan Klien** *(dilewati pada pertanyaan sebelumnya)*: Default yang direkomendasikan adalah **memindahkan filter perusahaan klien menjadi dropdown ringkas di bar atas** hanya pada halaman operasional/finance yang relevan (tidak ditampilkan di HRMS maupun Portal Klien). Jika Anda lebih suka menghapus filter global sepenuhnya dari bar atas, beri tahu saat memberi umpan balik.
- **Pilihan Terbuka — Sumber Foto Profil**: Saat ini data pengguna dan karyawan belum memiliki kolom foto profil. Rencana awal akan menampilkan **inisial nama berwarna rapi di dalam lingkaran foto** (dengan opsi unggah foto profil jika kolom foto ingin ditambahkan sekalian).

---

## 1. Ringkasan & Konsep Utama

- **Apa yang Dikerjakan**: Membersihkan blok bagian atas (bawah logo) dan bagian bawah (footer) di sidebar kiri, lalu merapikan kontrol utilitas di sisi kanan bar atas aplikasi.
- **Target Pengguna**: Seluruh pengguna internal (Admin, Finance, HRD, Staff Admin, Teknisi, Karyawan) maupun pengguna Portal Klien.
- **Nilai Utama**: Sidebar langsung menampilkan daftar menu dari atas sampai bawah tanpa elemen berulang, ruang baca halaman terasa lebih lapang, dan kontrol profil/tema/bahasa terasa modern serta mudah dijangkau dari satu tempat.

---

## 2. Pengalaman Pengguna & Desain Visual

### Perubahan Visual Utama (Sebelum → Sesudah)

```text
┌─────────────────────────────┐    ┌──────────────────────────────────────────────────────────┐
│  SIDEBAR (SEBELUM)          │    │  SIDEBAR (SESUDAH)          NAVBAR ATAS (SESUDAH)        │
├─────────────────────────────┤    ├───────────────────┬──────────────────────────────────────┤
│ [Logo] AIVA SKT             │    │ [Logo] AIVA SKT   │ Judul Halaman    [Filter Klien]      │
│ ┌─────────────────────────┐ │    ├───────────────────┤                  [Portal] [☀/🌙] [🔔]│
│ │ Filter Perusahaan Klien │ │ -> │ Menu Utama        │                  [(AB) ▾]            │
│ └─────────────────────────┘ │    │ Menu Modul        │                        │             │
│ ┌─────────────────────────┐ │    │ Menu Modul        │                        ▼             │
│ │ Portal SaaS AIVA SKT  > │ │    │ Menu Modul        │             ┌──────────────────────┐ │
│ └─────────────────────────┘ │    │ ...               │             │ (AB) Nama Pengguna   │ │
│ Menu Modul...               │    │ (Ruang lebih luas │             │      Role Akun       │ │
│ ─────────────────────────── │    │  tanpa footer!)   │             ├──────────────────────┤ │
│ [Nama | Role | Keluar]      │    │                   │             │ Shift: Masuk 08:00   │ │
│ [Shift & Check-Out]         │    │                   │             │ [Check-Out]          │ │
│ [Bahasa: ID | EN]           │    │                   │             ├──────────────────────┤ │
│ [Tema: Gelap / Terang]      │    │                   │             │ Bahasa     [ID | EN] │ │
└─────────────────────────────┘    └───────────────────┴─────────────│ Tema    [Terang/Gel.]│ │
                                                                     ├──────────────────────┤ │
                                                                     │ [↪ Keluar dari Akun] │ │
                                                                     └──────────────────────┘ │
```

### Alur Pengguna Utama

1. **Membuka Aplikasi**: Pengguna langsung melihat logo `AIVA SKT` di kiri atas diikuti langsung oleh daftar menu sistem tanpa penghalang dropdown filter klien maupun tombol `Portal SaaS AIVA SKT` yang duplikat (akses `Portal SaaS` sudah tersedia di bar atas).
2. **Mengganti Mode Gelap / Terang Cepat**: Pengguna cukup mengklik satu ikon **Bulan / Matahari** di sebelah ikon notifikasi pada bar atas.
3. **Membuka Menu Profil Bulat**: Pengguna mengklik **avatar lingkaran** di pojok kanan atas untuk membuka popover dropdown yang berisi:
   - Ringkasan identitas: avatar bulat, nama lengkap, email, dan peran akun.
   - *(Jika sedang Check-In di luar Portal Klien)*: status shift aktif (`Masuk XX:XX WIB`, mode kerja) dan tombol **Check-Out**.
   - Pengaturan **Bahasa (ID / EN)** dan **Tema Tampilan (Gelap / Terang)**.
   - Pintasan ke **Profil Saya (ESS)** bagi pengguna internal yang memiliki akses.
   - Tombol **Keluar (Sign Out)** di bagian paling bawah dropdown dengan aksen merah halus saat disentuh.
4. **Menutup Dropdown**: Dropdown otomatis tertutup saat pengguna mengklik area di luar menu, menekan tombol `Esc`, atau memilih aksi navigasi/keluar.

### Identitas Visual & Tata Letak

- **Gaya & Kedalaman**: Permukaan datar dengan garis batas tipis (`1px`) yang konsisten dengan palet obsidian–gold (mode gelap) dan putih–zinc (mode terang) yang sudah dipakai saat ini.
- **Ukuran & Kerapian Bar Atas**:
  - Ikon **Dark/Light Mode** dan **Notifikasi** memiliki tinggi dan radius seragam (`36×36 px`, `rounded-xl`).
  - **Avatar Profil** berbentuk lingkaran sempurna (`rounded-full`, `36×36 px`) dengan dukungan gambar `object-cover` serta fallback inisial nama berlatar kontras agar selalu tajam.
  - Seluruh tombol di bar atas mempertahankan aturan satu baris (`whitespace-nowrap shrink-0`) agar tidak pernah terpotong atau turun baris pada layar desktop maupun tablet.
- **Responsif Mobile**: Di layar kecil, filter klien (bila aktif) disembunyikan/diringkas dengan aman, sedangkan ikon Dark Mode, Notifikasi, dan Avatar Dropdown tetap mudah disentuh di sisi kanan bar atas.

---

## 3. Keputusan Produk & Pertimbangan

- **Menghapus Footer Sidebar Sepenuhnya**
  - *Pendekatan*: Memindahkan nama akun, status shift, Check-Out, bahasa, tema, dan tombol Keluar ke dropdown profil bar atas.
  - *Alasan*: Menghilangkan duplikasi kontrol (tombol Bahasa & Portal SaaS sebelumnya tampil dua kali di sidebar dan navbar) serta memberi ruang vertikal tambahan untuk daftar menu modul yang kini makin lengkap.
  - *Alternatif yang Dilewati*: Menyisakan bar tipis berisi tombol Keluar di bawah sidebar — dilewati karena tetap memakan ruang dan tidak sebersih pola dropdown profil.
- **Menyediakan Ikon Dark Mode Terpisah sekaligus di Dalam Dropdown**
  - *Pendekatan*: Tombol cepat Bulan/Matahari ada langsung di sebelah lonceng notifikasi, dan opsi tema tetap ada bersama pengaturan bahasa di dropdown profil.
  - *Alasan*: Pengguna bisa berpindah mode tampilan dalam 1 klik, sekaligus menemukan seluruh preferensi tampilan & bahasa dalam satu wadah akun yang mudah ditebak.
- **Filter Perusahaan Klien Dipindah ke Bar Atas Secara Kontekstual** *(default)*
  - *Pendekatan*: Ditampilkan ringkas di bar atas hanya pada ruang kerja Operasional & Finance (bukan di HRMS atau Portal Klien).
  - *Alasan*: Menghapus elemen dari bawah logo sidebar tanpa menghilangkan kemampuan tim untuk menyaring data per perusahaan klien.
- **Dukungan Foto Profil Bulat dengan Fallback Inisial**
  - *Pendekatan*: Menggunakan foto profil apabila tersedia, dan otomatis menampilkan inisial 1–2 huruf dari nama pengguna apabila foto belum ada.
  - *Alasan*: Tampilan avatar bulat langsung terlihat rapi dan profesional bagi semua akun tanpa gambar kosong atau rusak.

---

## 4. Arsitektur & Strategi Teknis

### Diagram Alur Komponen

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Application Shell                            │
│  state: activePage · theme · language · activeCompanyId · activeShift│
└──────────────────────────┬───────────────────────────┬───────────────┘
                           │                           │
            ┌──────────────▼──────────────┐  ┌─────────▼────────────────┐
            │     Streamlined Sidebar     │  │        Top Navbar        │
            ├─────────────────────────────┤  ├──────────────────────────┤
            │ • Logo AIVA SKT             │  │ • Judul / Breadcrumb     │
            │ • Daftar Menu Navigasi      │  │ • [Filter Klien]*        │
            │   (sesuai Portal & RBAC)    │  │ • [Portal / Switcher]    │
            │                             │  │ • [Tombol Tema ☀/🌙]     │
            │ (tanpa kartu bawah logo,    │  │ • [Lonceng Notifikasi]   │
            │  tanpa Portal SaaS duplikat,│  │ • [Avatar Profil (•) ▾]  │
            │  tanpa footer utilitas)     │  └─────────┬────────────────┘
            └─────────────────────────────┘            │
                                          ┌────────────▼────────────────┐
                                          │    Profile Dropdown Menu    │
                                          ├─────────────────────────────┤
                                          │ • Avatar + Nama + Role      │
                                          │ • Info Shift & Check-Out*   │
                                          │ • Pintasan Profil Saya*     │
                                          │ • Bahasa (ID | EN)          │
                                          │ • Tema (Terang / Gelap)     │
                                          │ • Tombol Keluar (Sign Out)  │
                                          └─────────────────────────────┘
                                           * tampil sesuai peran & konteks
```

### Pemetaan State & Interaksi

- **Filter Perusahaan Klien**: Tetap terhubung ke state global `activeCompanyId` yang sudah ada sehingga seluruh modul Operasional & Finance langsung ikut tersaring saat nilai berubah.
- **Toggle Tema (Gelap / Terang)**: Terhubung langsung ke handler `theme` global (tersimpan di preferensi lokal browser), digunakan bersama oleh ikon Bulan/Matahari di navbar maupun baris tema di dalam dropdown profil.
- **Pengaturan Bahasa (ID / EN)**: Menggunakan komponen pemilih bahasa yang sudah ada di dalam dropdown profil, menggantikan tombol bahasa yang sebelumnya tampil terpisah di sidebar bawah dan navbar luar.
- **Dropdown Profil**: Mengelola state buka/tutup lokal dengan penutup otomatis saat klik di luar, tekan tombol `Escape`, atau ketika aksi `Check-Out` / `Keluar` / navigasi `Profil Saya` dipicu.
- **Absensi & Logout**: Tombol `Check-Out` memanggil alur konfirmasi shift keluar yang sudah ada; tombol `Keluar` memanggil proses logout sesi web tanpa menghapus status Check-In aktif sesuai perilaku sistem saat ini.
