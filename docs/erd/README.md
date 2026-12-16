# Dokumentasi Desain ERD Terintegrasi E-BLUD RS Jiwa Tampan Provinsi Riau (v2.0)

Dokumen ini merupakan referensi resmi struktur basis data **E-BLUD RS Jiwa Tampan** setelah konsolidasi skema (`database/migrations/`). Seluruh modul — **Super Admin & Audit Log, Admin Master Data, Divisi/Unit Pengusul, Perencanaan & RBA/SSH, serta Keuangan & Pendapatan BLUD** — terintegrasi dalam satu ERD terpadu (**15 tabel domain** + tabel infrastruktur Laravel: `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`).

---

## 1. Daftar Berkas Aset ERD (v2.0)

| Nama Berkas | Format | Deskripsi & Kegunaan |
| :--- | :---: | :--- |
| [`ERD_SIBLUD_RSJTampan_v2.0.png`](./ERD_SIBLUD_RSJTampan_v2.0.png) | **PNG (High-Res 4K)** | Gambar visual resolusi tinggi (2x DPI) untuk presentasi dan tinjauan arsitektur. |
| [`ERD_SIBLUD_RSJTampan_v2.0.pdf`](./ERD_SIBLUD_RSJTampan_v2.0.pdf) | **PDF (Vector A2)** | Dokumen cetak skala A2 landscape. |
| [`ERD_SIBLUD_RSJTampan_v2.0.dbml`](./ERD_SIBLUD_RSJTampan_v2.0.dbml) | **DBML** | Kode sumber skema untuk [dbdiagram.io](https://dbdiagram.io). |
| [`ERD_SIBLUD_RSJTampan_v2.0.mmd`](./ERD_SIBLUD_RSJTampan_v2.0.mmd) | **Mermaid** | Kode sumber Mermaid ERD lengkap. |
| [`render-erd.html`](./render-erd.html) & [`export-assets.js`](./export-assets.js) | **HTML5 / Playwright** | Viewer lokal & skrip generator otomatis PNG/PDF (`node docs/erd/export-assets.js`). |

---

## 2. Struktur Data Dictionary (15 Tabel Domain)

*(Kolom `created_at` dan `updated_at` bawaan Laravel tidak dicantumkan untuk ringkasnya ringkasan, kecuali `activity_logs.created_at` yang menjadi kolom audit utama.)*

### 2.1 Cluster Master Organisasi & Pengguna

#### A. Tabel `divisions` (`0000_01_01_000000_create_divisions_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `division_code` | `varchar(255)` | **UK**, NOT NULL | Kode unik bidang |
| `name` | `varchar(255)` | NOT NULL | Nama bidang/bagian |
| `group` | `varchar(255)` | NOT NULL | `'Pelayanan_Keperawatan'` atau `'Umum_Kepegawaian'` |

#### B. Tabel `units` (`0000_01_01_000001_create_units_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `division_id` | `bigint unsigned` | **FK**, NOT NULL | `divisions.id` (`CASCADE DELETE`) |
| `unit_code` | `varchar(255)` | **UK**, NOT NULL | Kode unik unit |
| `name` | `varchar(255)` | NOT NULL | Nama unit/instalasi |
| `description` | `text` | NULLABLE | Deskripsi unit |

#### C. Tabel `users` (`0001_01_01_000000_create_users_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `name` | `varchar(255)` | NOT NULL | Nama lengkap pegawai |
| `nip` | `varchar(30)` | **UK**, NULLABLE | NIP pegawai (login PNS) |
| `nik` | `varchar(20)` | **UK**, NULLABLE | NIK pegawai (login non-PNS) |
| `email` | `varchar(255)` | **UK**, NOT NULL | Email sistem |
| `email_verified_at` | `timestamp` | NULLABLE | Waktu verifikasi email |
| `password` | `varchar(255)` | NOT NULL | Hash password |
| `division_id` | `bigint unsigned` | **FK**, NULLABLE | `divisions.id` (`SET NULL`) |
| `unit_id` | `bigint unsigned` | **FK**, NULLABLE | `units.id` (`SET NULL`) |
| `role` | `enum` | NOT NULL | `'super_admin'`, `'admin'`, `'perencanaan'`, `'keuangan'`, `'divisi'` |
| `position` | `varchar(255)` | NULLABLE | Jabatan pegawai |
| `phone` | `varchar(30)` | NULLABLE | Nomor telepon |
| `is_active` | `boolean` | NOT NULL | Status aktif (`true`) |
| `remember_token` | `varchar(100)` | NULLABLE | Token remember-me |
| `avatar` | `varchar(255)` | NULLABLE | Path foto profil |

#### D. Tabel `fiscal_years` (`2026_09_01_000001_create_fiscal_years_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `year` | `int` | **UK**, NOT NULL | Tahun anggaran (cth: `2027`) |
| `name` | `varchar(255)` | NOT NULL | Label tahun anggaran |
| `is_active` | `boolean` | NOT NULL | Status aktif |
| `is_default` | `boolean` | NOT NULL | Default terpilih saat login |
| `is_locked` | `boolean` | NOT NULL | Status tutup buku (kunci mutasi transaksi) |
| `description` | `varchar(255)` | NULLABLE | Catatan tahun anggaran |

---

### 2.2 Cluster Modul Perencanaan & RBA

#### E. Tabel `rba_accounts` (`2026_09_01_000002_create_rba_accounts_table.php`)
*(Diakses juga melalui alias model `App\Models\Budget`.)*
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `account_code` | `varchar(255)` | **UNQ(period_year)** | Kode rekening belanja |
| `parent_code` | `varchar(255)` | **IDX**, NULLABLE | Kode induk hierarki |
| `account_name` | `varchar(255)` | NOT NULL | Nama rekening belanja |
| `kategori_belanja` | `varchar(50)` | **IDX**, NOT NULL | `'Operasi'` atau `'Modal'` |
| `sumber_dana` | `varchar(255)` | NOT NULL | `'BLUD'` atau `'APBD'` |
| `period_year` | `int` | **IDX**, NOT NULL | Tahun anggaran buku kas |
| `total_budget` | `decimal(18,2)` | NOT NULL | Total pagu belanja aktif |
| `budget_after_revision` | `decimal(18,2)` | NULLABLE | Pagu hasil pergeseran |
| `remaining_budget` | `decimal(18,2)` | NOT NULL | Sisa pagu belanja |
| `spent_budget` | `decimal(18,2)` | NOT NULL | Realisasi belanja disetujui |

#### F. Tabel `rba_shifts` (`2026_09_01_000007_create_rba_shifts_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `year` | `int` | **IDX(year,status)** | Tahun anggaran RBA |
| `shift_name` | `varchar(255)` | NOT NULL | Nama versi (`Murni`, `Pergeseran 1`, dll.) |
| `doc_title` | `varchar(255)` | NULLABLE | Judul dokumen cetak |
| `period_month` | `varchar(255)` | NOT NULL | Bulan penetapan |
| `penerimaan_silpa`, `penerimaan_divestasi`, `penerimaan_pinjaman`, `pengeluaran_investasi`, `pengeluaran_pokok_utang` | `decimal(18,2)` | NOT NULL | Komponen pembiayaan RBA |
| `status` | `enum` | **IDX(year,status)** | `'Draft'`, `'Aktif'`, `'Arsip'` |
| `notes` | `text` | NULLABLE | Catatan telaah |

#### G. Tabel `rba_expense_items` (`2026_09_01_000008_create_rba_expense_items_table.php`)
Menyimpan matriks pagu sebelum (`before_*`) dan sesudah (`after_*`) pergeseran serta `difference` dan `order_index` untuk setiap `rba_shift_id` (FK `CASCADE DELETE`) dan `rba_account_id` (FK `SET NULL`).

#### H. Tabel `rba_revenue_items` (`2026_09_01_000009_create_rba_revenue_items_table.php`)
Menyimpan snapshot hierarki pos pendapatan pada tiap `rba_shift_id` (FK `CASCADE DELETE`): `item_code`, `item_name`, `before_amount`, `after_amount`, `difference`, `order_index`.

---

### 2.3 Cluster Katalog Acuan SSH

#### I. Tabel `items` (`2026_09_01_000003_create_items_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `rba_account_id` | `bigint unsigned` | **FK**, NULLABLE | `rba_accounts.id` (`SET NULL`) |
| `item_code` | `varchar(255)` | **UK**, NOT NULL | Format `ITM-0001` |
| `name` | `varchar(255)` | NOT NULL | Nama barang |
| `specification` | `text` | NULLABLE | Spesifikasi standar |
| `unit_type` | `varchar(255)` | NOT NULL | Satuan barang |
| `source` | `varchar(255)` | NOT NULL | `'STANDAR'` atau `'USULAN_UNIT'` |
| `origin_unit_id` | `bigint unsigned` | **FK**, NULLABLE | Unit pengusul barang baru (`units.id`, `SET NULL`) |
| `price_origin_unit_id` | `bigint unsigned` | **FK**, NULLABLE | Unit pengusul pembaruan harga (`units.id`, `SET NULL`) |
| `standard_price` | `decimal(18,2)` | NOT NULL | Harga satuan acuan resmi (SSH) |
| `pending_price` | `decimal(18,2)` | NULLABLE | Usulan harga baru menunggu telaah Perencanaan |
| `price_status` | `varchar(30)` | NOT NULL | `'NONE'`, `'PENDING'`, `'APPROVED'`, `'REJECTED'` |

---

### 2.4 Cluster Pengajuan & Verifikasi

#### J. Tabel `requisitions` (`2026_09_01_000004_create_requisitions_table.php`)
| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :---: | :--- |
| `id` | `bigint unsigned` | **PK** | Kunci utama |
| `requisition_number` | `varchar(255)` | **UK**, NOT NULL | Nomor registrasi otomatis |
| `nomor_surat_unit` | `varchar(255)` | NULLABLE | Nomor Nota Dinas unit |
| `division_id` | `bigint unsigned` | **FK**, NOT NULL | `divisions.id` |
| `unit_id` | `bigint unsigned` | **FK**, NULLABLE | `units.id` (`SET NULL`) |
| `user_id` | `bigint unsigned` | **FK**, NOT NULL | Pegawai pengusul (`users.id`) |
| `rba_account_id` | `bigint unsigned` | **FK**, NULLABLE | `rba_accounts.id` (`SET NULL`) |
| `jenis_belanja`, `sumber_dana` | `varchar` | NOT NULL | `'Operasi'`/`'Modal'`, `'BLUD'` |
| `program`, `kegiatan`, `sub_kegiatan`, `tolok_ukur_output`, `target_output`, `tolok_ukur_outcome`, `target_outcome`, `urgency_reason` | `varchar` / `text` | NULLABLE | Atribut RKA & justifikasi |
| `fiscal_year` | `int` | NOT NULL | Tahun input kalender saat usulan dibuat |
| `budget_year` | `int` | **IDX**, NOT NULL | Tahun Anggaran target RBA yang dibebankan |
| `status` | `enum` | **IDX**, NOT NULL | `'Pending_Perencanaan'`, `'Disetujui'`, `'Ditolak'` |
| `submission_date` | `date` | NOT NULL | Tanggal pengajuan |
| `total_estimated`, `total_operasional`, `total_modal`, `total_approved` | `decimal(18,2)` | NOT NULL | Ringkasan nilai usulan & disetujui |
| `notes_perencanaan` | `text` | NULLABLE | Catatan telaah Perencanaan |
| `verified_by_perencanaan_id` | `bigint unsigned` | **FK**, NULLABLE | Verifikator Perencanaan (`users.id`, `SET NULL`) |
| `verified_perencanaan_at` | `timestamp` | NULLABLE | Waktu verifikasi Perencanaan |

#### K. Tabel `requisition_details` (`2026_09_01_000005_create_requisition_details_table.php`)
Menyimpan rincian barang tiap usulan (`requisition_id` FK `CASCADE DELETE`, `item_id` FK `SET NULL`), volume (`quantity_requested`, `quantity_approved`), harga (`unit_price`, `original_unit_price`, `subtotal`), serta status validasi item & harga (`is_new_item`, `item_validation_status`, `is_price_updated`, `price_validation_status`, `exceeds_ssh`).

---

### 2.5 Cluster Keuangan & Pendapatan BLUD

#### L. Tabel `revenue_targets` (`2026_11_01_000002_create_revenue_targets_table.php`)
- **Single Source of Truth** Target Pendapatan BLUD per tahun anggaran (`UNIQUE(fiscal_year, source_name)`).
- Kolom utama: `fiscal_year`, `source_name`, `category`, `period_type` (`yearly` | `monthly` | `weekly`), `target_yearly`, `target_jan`..`target_dec` (`decimal(18,2)`), `weekly_breakdown` (`json`), `notes`.

#### M. Tabel `revenues` (`2026_09_01_000006_create_revenues_table.php`)
- Mencatat realisasi kas masuk harian BLUD: `revenue_number` (`UK`), `source`, `amount` (`decimal(18,2)`), `date`, `description`. Index komposit `(date, source)`.

---

### 2.6 Cluster Audit Log & Pengaturan Sistem

#### N. Tabel `activity_logs` (`2026_10_01_000002_create_activity_logs_table.php`)
- Mencatat seluruh aktivitas sistem & troubleshooting: `user_id` (`FK SET NULL`), `impersonator_id` (`FK SET NULL`), `action`, `module`, `description`, `ip_address`, `user_agent`, `payload_before` (`json`), `payload_after` (`json`), `created_at`. Index komposit `(module, created_at)` dan `(user_id, created_at)`.

#### O. Tabel `system_settings` (`2026_10_01_000003_create_system_settings_table.php`)
- Menyimpan konfigurasi global & pejabat penandatangan dokumen cetak: `key_name` (`UK`), `value`, `label`, `group_name`, `type`, `updated_by` (`FK users.id SET NULL`).
