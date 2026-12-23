# SI-BLUD RS Jiwa Tampan

Sistem Informasi Pengadaan Barang/Jasa dan Pengelolaan Anggaran Rencana Bisnis dan Anggaran (RBA) berbasis Pola Pengelolaan Keuangan Badan Layanan Umum Daerah (PPK-BLUD) pada Rumah Sakit Jiwa Tampan Provinsi Riau.

## Organisasi & Peran

**Bidang / Bagian**:
Unit struktural tingkat induk di rumah sakit (misalnya Pelayanan Medik, Keperawatan, Penunjang & Diklit, atau Tata Usaha) yang menaungi satu atau lebih **Unit Kerja**.
_Avoid_: Divisi induk, departemen

**Unit Kerja**:
Instalasi, ruang layanan, atau sub-bagian operasional di bawah sebuah **Bidang / Bagian** (misalnya IGD, Farmasi, Laboratorium) tempat pegawai bertugas dan kebutuhan belanja muncul.
_Avoid_: Sub-divisi, ruangan

**Unit Pengusul**:
Peran operasional pengguna yang mewakili sebuah **Unit Kerja** atau **Bidang / Bagian** dalam mengajukan dan merevisi **Usulan Belanja**.
_Avoid_: Divisi pemohon, akun unit

## Status Usulan Belanja

**Menunggu Telaah**:
Status **Usulan Belanja** yang telah dikirim oleh **Unit Pengusul** dan sedang menunggu verifikasi kelayakan standar serta harga oleh Bagian Perencanaan.
_Avoid_: Pending perencanaan, diajukan

**Disetujui (ACC Final)**:
Status akhir **Usulan Belanja** yang telah diverifikasi serta disahkan kuantitas dan nilainya oleh Bagian Perencanaan sehingga memotong **Pagu DPA-BLUD**.
_Avoid_: Disetujui perencanaan, ACC saja

**Perlu Revisi**:
Status **Usulan Belanja** yang dikembalikan oleh Bagian Perencanaan disertai catatan evaluasi agar diperbaiki dan dapat diajukan ulang oleh **Unit Pengusul**.
_Avoid_: Ditolak perencanaan, dikembalikan

## Dokumen & Keuangan BLUD

**Usulan Belanja**:
Pengajuan resmi kebutuhan barang atau jasa dari **Unit Pengusul** pada satu tahun anggaran tertentu, baik berasal dari **Katalog SSH** maupun pengajuan barang baru.
_Avoid_: Request, permintaan barang, PR

**Nota Dinas**:
Dokumen surat pengantar bernomor resmi yang dicetak dari sebuah **Usulan Belanja** sebagai bukti administrasi pengajuan kedinasan.
_Avoid_: Memo, surat jalan

**Katalog SSH**:
Daftar Standar Satuan Harga barang dan jasa acuan rumah sakit yang memuat spesifikasi baku, satuan, dan batas harga tertinggi untuk penelaahan **Usulan Belanja**.
_Avoid_: Daftar harga umum, master produk

**RBA Murni**:
Versi awal Rencana Bisnis dan Anggaran untuk satu tahun anggaran sebelum adanya perubahan atau pergeseran pagu di tengah tahun.
_Avoid_: RBA awal, anggaran dasar

**RBA Pergeseran**:
Versi perubahan Rencana Bisnis dan Anggaran yang mencatat penyesuaian alokasi antar pos rekening belanja atau sumber dana setelah **RBA Murni**.
_Avoid_: RBA revisi, perubahan anggaran

**Pagu DPA-BLUD**:
Batas maksimum anggaran belanja pada dokumen Pelaksanaan Anggaran BLUD per pos rekening belanja dalam satu tahun anggaran yang tidak boleh dilampaui.
_Avoid_: Kuota belanja, plafon umum

**Pendapatan BLUD**:
Seluruh penerimaan kas fungsional rumah sakit pada tahun anggaran berjalan, mencakup Jasa Layanan, Hibah, Hasil Kerja Sama, APBD, dan Lain-lain Pendapatan BLUD yang Sah.
_Avoid_: Omzet, pemasukan umum

**SiLPA**:
Sisa Lebih Pembiayaan Anggaran dari tahun anggaran sebelumnya yang dapat digunakan sebagai sumber pembiayaan belanja pada tahun anggaran berjalan.
_Avoid_: Saldo kas sisa, sisa uang

**Surplus / Defisit Operasional**:
Selisih antara total realisasi **Pendapatan BLUD** dan total realisasi belanja yang telah **Disetujui (ACC Final)** pada tahun anggaran berjalan.
_Avoid_: Laba rugi, profit

**Tutup Buku**:
Penguncian tahun anggaran sehingga tidak ada lagi penambahan, perubahan, maupun penghapusan **Usulan Belanja**, **RBA Pergeseran**, atau transaksi **Pendapatan BLUD** pada tahun tersebut.
_Avoid_: Arsip tahun, freeze data
