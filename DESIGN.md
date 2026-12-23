# DESIGN.md: SI-BLUD RS Jiwa Tampan

Arah desain resmi untuk antarmuka web SI-BLUD RS Jiwa Tampan Provinsi Riau pada seluruh lima peran (`super_admin`, `admin`, `divisi` / Unit Pengusul, `perencanaan`, dan `keuangan`).

## 1. Identitas & Karakter Visual

- **Nama Sistem:** SI-BLUD RS Jiwa Tampan
- **Logo Resmi:** `/images/logo-vertikal-rsj.png` (dipertahankan tanpa modifikasi warna atau bentuk)
- **Arah Visual:** Bersih, tenang, presisi operasional rumah sakit (mengadopsi komposisi sidebar ramping putih, topbar tenang, canvas datar abu-abu sangat lembut, 4 kartu KPI terstruktur, baris analitik asimetris 2/3 grafik + 1/3 breakdown progress bars, dan tabel data lapang).
- **Tema:** Light Mode only (tidak ada toggle Dark Mode).
- **Dial Anti-Slop:** ENERGY 2 (disiplin operasional), RHYTHM 2 (terstruktur dan konsisten antar halaman), MOTION 1 (transisi fungsional halus saja, hormati `prefers-reduced-motion`).

## 2. Palet Warna

Batas maksimal 2 warna merek inti + 1 aksen semantik di atas netral Slate:

| Peran | Token / Kelas | Hex | Alasan (R-31) |
| --- | --- | --- | --- |
| Primary Brand | `emerald-600` (`--primary`) | `#059669` | Melanjutkan warna identitas hijau RSJ Tampan yang sudah dikenal staf. |
| Primary Hover | `emerald-700` | `#047857` | Kontras hover tegas dan memenuhi WCAG AA untuk teks putih. |
| Primary Soft Tint | `emerald-50` | `#ECFDF5` | Penanda menu aktif dan ikon KPI tanpa menarik perhatian berlebihan. |
| Secondary Brand | `teal-600` | `#0D9488` | Membedakan seri kedua grafik (mis. Target vs Realisasi) tetap serumpun hijau. |
| Secondary Soft Tint | `teal-50` | `#F0FDFA` | Latar ikon atau badge informatif sekunder yang tenang. |
| Canvas Latar | `--background` | `#F7F8FA` | Latar datar membedakan kartu putih tanpa gradien diagonal ramai. |
| Surface Kartu & Navigasi | `--card` | `#FFFFFF` | Kontras tinggi untuk tabel padat angka rupiah dan formulir. |
| Border Struktural | `--border` (`slate-200`) | `#E2E8F0` | Garis 1px tipis menggantikan border-2 tebal yang terasa berat. |
| Teks Utama | `slate-900` | `#0F172A` | Keterbacaan tajam untuk judul, label, dan nominal rupiah. |
| Teks Sekunder | `slate-600` | `#475569` | Deskripsi, subjudul, dan teks tabel sekunder (rasio kontras > 7:1 di atas putih). |
| Teks Muted | `slate-500` | `#64748B` | Header kolom tabel dan metadata waktu (rasio kontras >= 4.6:1 di atas putih). |

### Warna Semantik Status Data

Khusus untuk status transaksi, bukan dekorasi peran sidebar:

- **Disetujui (ACC Final) / Aktif / Surplus:** `emerald-700` teks, `emerald-50` latar, `emerald-200` border.
- **Menunggu Telaah / Peringatan:** `amber-700` teks, `amber-50` latar, `amber-200` border.
- **Perlu Revisi / Defisit / Tutup Buku:** `rose-700` teks, `rose-50` latar, `rose-200` border.
- **Netral / Nonaktif / Read-Only:** `slate-700` teks, `slate-100` latar, `slate-200` border.

Identitas peran (`Super Admin`, `Admin`, `Unit Pengusul`, `Perencanaan`, `Keuangan`) dibedakan lewat teks label peran di sidebar dan dropdown profil, bukan dengan mewarnai sidebar berbeda-beda.

## 3. Tipografi

- **Font Utama:** `DM Sans` (weights `400`, `500`, `600`, `700`), di-bundle lokal melalui `@fontsource/dm-sans` agar tetap termuat di jaringan intranet rumah sakit tanpa akses internet.
- **Angka & Nominal Rupiah:** Wajib menggunakan `tabular-nums` agar kolom angka sejajar vertikal pada tabel dan kartu KPI. Monospace hanya dipakai untuk kode teknis (NIP, kode rekening, nomor nota dinas).
- **Hierarki:**
  - Judul Halaman (`h1`): `text-xl sm:text-2xl font-bold tracking-tight text-slate-900` (bukan `font-black`).
  - Judul Kartu (`h2`/`h3`): `text-sm sm:text-base font-semibold text-slate-900`.
  - Nilai KPI: `text-2xl font-bold tracking-tight tabular-nums text-slate-900`.
  - Label / Body: `text-sm` atau `text-xs font-medium` dengan line-height lega.
  - Header Tabel: `text-[11px] font-semibold uppercase tracking-wide text-slate-500`.

## 4. Elevasi, Radius, & Spasi

- **Elevasi:**
  - Kartu default: `shadow-none` atau `shadow-[0_1px_2px_rgba(15,23,42,0.04)]` dengan `border border-slate-200/90`.
  - Popover, Dropdown, Dialog, Modal: `shadow-lg` + `border border-slate-200` agar lapisan mengambang jelas.
  - Hindari `backdrop-blur` berlebihan (cukup backdrop overlay modal).
- **Radius:**
  - Kartu & Kontainer Tabel: `rounded-xl` (`12px`).
  - Tombol, Input, Select, Item Navigasi: `rounded-lg` (`8px`).
  - Badge Status Data & Avatar Lingkaran: `rounded-full` (khusus penanda status ringkas, bukan tombol atau input).
- **Spasi:**
  - Sidebar desktop: `w-64` (`256px`), sticky topbar: `h-16` (`64px`).
  - Skala root responsif layar: `16px` (`<= 1439px`), `17px` (`>= 1440px`), `18px` (`>= 1680px`), dan dikunci `16px` pada `@media print`.
  - Padding halaman: `max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6`.
  - Jarak antar seksi utama: `space-y-6`.

## 5. Standar Grafik (Recharts v3)

- **Palet Seri:** Seri utama `#059669` (Emerald), seri pembanding `#0D9488` (Teal) atau `#94A3B8` (Slate putus-putus), seri peringatan/belanja jika perlu `#0F766E` / `#64748B` / `#E11D48` (khusus defisit/ditolak).
- **Grid:** Garis horizontal tipis `#E2E8F0` (`vertical={false}`, `strokeDasharray="3 3"`), tanpa sumbu garis tebal.
- **Area Fill:** Opasitas sangat lembut (`0.12` ke `0.01`).
- **Tooltip:** Komponen bersama `ChartTooltip` berlatar gelap `#0F172A`, teks putih, angka `tabular-nums`, radius `8px`.
- **Anti-Clutter:** Hindari Pie/Donut warna-warni acak; gunakan `ProgressListCard` (bar horizontal tipis) untuk proporsi kategori, bidang, dan top serapan pagu agar lebih mudah dibaca.

## 6. Ikonografi, Komponen affectUI, & Notifikasi

- **Ikon:** 100% `lucide-react` dengan `strokeWidth={1.75}` konsisten. Dilarang memakai emoji dekoratif (`👋`, `🗑️`, `⚠️`, `💬`, `✉️`), SVG Heroicons inline duplikat, atau ikon `Sparkles`/`Zap` sebagai hiasan.
- **affectUI Tokens:** Selaraskan variabel CSS `--aui-*` di `resources/css/app.css` ke `#059669`, `#FFFFFF`, `#0F172A`, `#64748B`, radius `8px`, dan `DM Sans`. Gunakan `ThinkingLoader` pada aksi pemrosesan nyata (simpan RBA/pergeseran, verifikasi telaah, muat ulang filter dashboard/laporan, tutup buku).
- **Alert & Toast:** `SweetAlert2` dan `react-hot-toast` dipertahankan demi kompatibilitas alur dan E2E test, namun tema CSS keduanya diselaraskan ke DM Sans, border `1px solid #E2E8F0`, dan tombol Emerald/Rose.

## 7. Keputusan & Alasan (R-31)

- **Mengapa 1 `AppShell` terpadu:** Menghilangkan ~2.000 baris duplikasi dari 5 layout peran agar navigasi, topbar, dan responsivitas konsisten di seluruh sistem.
- **Mengapa tanpa Dark Mode:** Rumah sakit memproses tabel padat angka dan dokumen cetak resmi yang menuntut keterbacaan siang hari seragam tanpa risiko kontras rusak.
- **Mengapa DM Sans lokal:** Karakter geometris rapi dan mudah dibaca pada ukuran tabel kecil, sekaligus tetap berfungsi pada jaringan intranet RS tanpa internet eksternal.
- **Mengapa `ProgressListCard` menggantikan Pie Chart acak:** Bar horizontal menampilkan label panjang nama bidang/rekening dan persentase tepat tanpa tumpang tindih.
- **Mengapa `8 halaman cetak (Print*.jsx)` dikecualikan:** Tata letak cetak resmi A4/F4 mengikuti format administrasi surat dinas RSJ Tampan dan tidak boleh berubah saat redesign UI aplikasi.
- **Mengapa topbar berisi Year Switcher, Notifikasi Nyata, dan Quick Jump `Ctrl+K`:** Mengganti lonceng statis palsu dan sapaan berulang dengan kontrol nyata yang langsung mempercepat kerja antar tahun anggaran dan antar modul.
