# E-BLUD RS Jiwa Tampan Provinsi Riau
**Sistem Informasi Pengadaan Barang/Jasa & Pengelolaan Anggaran RBA (Pola Pengelolaan Keuangan BLUD)**

Aplikasi web berbasis **Laravel 13**, **PHP 8.3+**, **Inertia.js v2 (React 18)**, **Tailwind CSS v3**, dan **Vite 8** untuk mendigitalisasi pengajuan usulan belanja unit kerja, telaah Rencana Bisnis dan Anggaran (RBA), serta pengelolaan pendapatan dan pelaporan keuangan BLUD di Rumah Sakit Jiwa Tampan Provinsi Riau.

---

## Arsitektur 5 Peran Pengguna

1. **Super Admin (`super_admin`)**: Manajemen seluruh akun pengguna (termasuk reset password & *impersonate*), pemantauan Audit Log & penghentian sesi aktif secara *real-time*, pengaturan sistem, tutup buku tahun anggaran (*fiscal year lock*), serta monitoring global RBA, Usulan, dan Keuangan.
2. **Admin Master Data (`admin`)**: Konfigurasi Tahun Anggaran aktif, Master Bidang & Unit Kerja, serta manajemen akun pengguna non-Super Admin.
3. **Divisi / Unit Pengusul (`divisi`)**: Pengajuan usulan belanja barang/jasa (dari Katalog SSH maupun usulan barang baru), revisi dan pengajuan ulang berkas yang ditolak, serta cetak Nota Dinas.
4. **Bagian Perencanaan & Pengadaan (`perencanaan`)**: Manajemen Katalog Barang / SSH (*Standar Satuan Harga*), verifikasi kelayakan standar & harga usulan unit, pemetaan kode rekening belanja RBA, penyusunan RBA Murni & Pergeseran, serta cetak dokumen RBA.
5. **Bagian Keuangan (`keuangan`)**: Monitoring pagu & realisasi DPA-BLUD, penetapan Target Pendapatan BLUD (*single source of truth*), pencatatan realisasi kas masuk harian, serta Laporan Realisasi Anggaran, Matriks Pendapatan Bulanan, dan Laporan Surplus/Defisit Operasional.

---

## Panduan Perintah Terminal (Command Guide)

### (a) Setup Local / Demo Environment (Pengembangan & Demo)

```bash
# 1. Install dependensi backend & frontend
composer install
npm install

# 2. Salin environment lokal dan buat App Key
cp .env.example .env
php artisan key:generate

# 3. Jalankan migrasi dan seeder master data awal
php artisan migrate:fresh --seed

# 4. (Opsional) Suntikkan data akun demo & alur transaksi simulasi
php artisan db:seed --class=DemoSeeder

# 5. Jalankan server lokal
npm run dev
php artisan serve
```

> **Catatan Windows PowerShell**: Jalankan perintah per baris atau gunakan titik koma (`;`) sebagai pemisah perintah.  
> **Login Menggunakan NIP/NIK** (Password default seluruh akun demo: `password`):
> - **Super Admin**: `198501012010011000` (`superadmin@rsjtampan.riau.go.id`)
> - **Admin**: `199001012020011014` (`admin@rsj.com`)
> - **Perencanaan**: `199001012020011012` (`perencanaan@rsj.com`)
> - **Keuangan**: `199001012020011013` (`keuangan@rsj.com`)
> - **Divisi / Unit (IGD)**: `199001012020011001` (`igd@rsj.com`)

---

### (b) Setup Server Production Bersih (Fresh Go-Live)

```bash
# 1. Install dependensi mode produksi (tanpa paket dev)
composer install --no-dev --optimize-autoloader
npm install
npm run build

# 2. Salin konfigurasi keamanan produksi dan sesuaikan .env
cp .env.production.example .env

# 3. Generate Application Key & jalankan migrasi
php artisan key:generate --force
php artisan migrate --force

# 4. Suntikkan Master Data Resmi (Tahun Anggaran, Bidang, Unit, RBA, SSH, & Settings)
php artisan db:seed --class=ProductionMasterSeeder --force

# 5. Buat akun Super Admin utama dan Admin Master Data melalui CLI
php artisan app:create-admin --super-admin
php artisan app:create-admin

# 6. Optimasi performa caching Laravel
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

---

### (c) Menjalankan Automated Testing

#### 1. Backend Unit & Feature Test (PHPUnit)
```bash
php artisan test --compact
```

#### 2. End-to-End (E2E) Browser Test (Playwright)
Menguji siklus hidup penuh multi-role pada `e2e/full-lifecycle-audit.spec.js`:
```bash
# Jalankan E2E test headless
npx playwright test

# Tampilkan visualisasi laporan hasil test
npx playwright show-report
```

---

## Catatan Arsitektur untuk Developer

- **Alias Model `Budget`**: `App\Models\Budget` adalah subclass alias dari `App\Models\RbaAccount` yang sama-sama beroperasi pada tabel `rba_accounts` dan digunakan oleh controller Keuangan & Laporan.
- **Single Source of Truth Target Pendapatan**: Target pendapatan tahunan/bulanan dikelola tunggal di modul Keuangan (`/keuangan/revenues`), sedangkan tampilan pendapatan pada RBA Perencanaan bersifat *read-only*.
- **Seeder Khusus Test**: `Database\Seeders\RbaPergeseran3Seeder` hanya digunakan sebagai fixture automated test PHPUnit, bukan bagian dari `ProductionMasterSeeder` maupun `DemoSeeder`.
- **Master Data Guard**: `DemoSeeder` dicegah secara otomatis untuk dieksekusi di environment `production`.

---

*Pemerintah Provinsi Riau - Rumah Sakit Jiwa Tampan &copy; 2026*
