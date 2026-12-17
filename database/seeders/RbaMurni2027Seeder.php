<?php

namespace Database\Seeders;

use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaShift;
use App\Models\RevenueTarget;
use App\Services\BludFinancialService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RbaMurni2027Seeder extends Seeder
{
    /**
     * Run the database seeds for RBA Murni TA 2027.
     */
    public function run(): void
    {
        DB::transaction(function () {
            // 1. Buat Dokumen RBA Murni TA 2027 (Status Aktif)
            $shift = RbaShift::updateOrCreate(
                [
                    'year' => 2027,
                    'shift_name' => 'Murni',
                ],
                [
                    'doc_title' => 'RENCANA BISNIS DAN ANGGARAN MURNI T.A. 2027',
                    'period_month' => 'Januari 2027',
                    'status' => 'Aktif',
                    'notes' => 'RBA Definitif Murni Tahun Anggaran 2027 RS Jiwa Tampan Provinsi Riau disahkan per Januari 2027.',
                    'penerimaan_silpa' => 500000000,
                    'penerimaan_divestasi' => 0,
                    'penerimaan_pinjaman' => 0,
                    'pengeluaran_investasi' => 0,
                    'pengeluaran_pokok_utang' => 0,
                ]
            );

            // =========================================================================
            // 2. TARGET PENDAPATAN BLUD TA 2027 (Single Source: Keuangan RevenueTarget)
            // =========================================================================
            if (! RevenueTarget::where('fiscal_year', 2027)->exists()) {
                $this->call(RevenueTargetSeeder::class);
            }
            app(BludFinancialService::class)->syncRevenueTargetsToRbaShifts(2027);

            RbaExpenseItem::where('rba_shift_id', $shift->id)->delete();

            // =========================================================================
            // 3. PAGU BELANJA BLUD RSJ TAMPAN TA 2027 (Total Rp 32.960.000.000 — Murni BLUD + SiLPA, APBD Rp 0)
            // =========================================================================
            // Pagu nominal realistis per akun daun/transaksi
            $leafBudgetMap = [
                // 1.1.1 Belanja Pegawai BLUD (Total Rp 6.000.000.000)
                '1.1.1.1' => 6000000000, // Belanja Pegawai BLUD

                // 1.1.2.1 Belanja Barang dan jasa BLUD (Total Rp 24.460.000.000)
                '1.1.2.1.1' => 2600000000,    // Belanja bahan habis pakai material kesehatan
                '1.1.2.1.2.1' => 2500000000,  // Belanja obat generik
                '1.1.2.1.2.2' => 1200000000,  // Belanja obat non generik
                '1.1.2.1.3' => 950000000,     // Belanja bahan habis pakai material laboratorium
                '1.1.2.1.4' => 200000000,     // Belanja radiologi
                '1.1.2.1.5' => 150000000,     // Belanja bahan habis pakai material laundry
                '1.1.2.1.6' => 150000000,     // Belanja bahan habis pakai material Sterilisasi
                '1.1.2.1.7' => 250000000,     // Belanja bahan habis pakai psikologi/psikometri
                '1.1.2.1.8' => 350000000,     // Belanja Bahan Bakar Minyak/Gas
                '1.1.2.1.9' => 650000000,     // Belanja SIM RS
                '1.1.2.1.10' => 250000000,    // Belanja cetak RS
                '1.1.2.1.11' => 2200000000,   // Belanja makanan dan minuman pasien
                '1.1.2.1.12' => 900000000,    // Belanja pemeliharaan rutin/berkala rumah sakit
                '1.1.2.1.13' => 550000000,    // Belanja pemeliharaan rutin/berkala alat-alat kesehatan
                '1.1.2.1.14' => 200000000,    // Belanja Bahan Habis Pakai dan Kelengkapan Rehabilitasi Medik
                '1.1.2.1.15' => 3650000000,   // Belanja jasa pelayanan Rumah Sakit
                '1.1.2.1.16' => 1200000000,   // Belanja jasa kantor dan pelayanan rumah sakit
                '1.1.2.1.17.1' => 900000000,  // Jasa Tenaga Dokter dan MOU
                '1.1.2.1.17.2' => 1700000000, // Jasa Tenaga Honor BLUD
                '1.1.2.1.17.3' => 120000000,  // Jasa Dewan Pengawas
                '1.1.2.1.17.4' => 200000000,  // BPJS Ketenagakerjaan Non ASN
                '1.1.2.1.17.5' => 250000000,  // Biaya Gaji 13 dan THR Non ASN
                '1.1.2.1.17.6' => 230000000,  // Biaya Gaji 13 dan THR PPPK Paruh Waktu
                '1.1.2.1.18' => 150000000,    // Belanja jasa pelayanan rujukan
                '1.1.2.1.19' => 40000000,     // Belanja Jasa administrasi bank
                '1.1.2.1.20' => 200000000,    // Belanja Makan dan Minum
                '1.1.2.1.21' => 180000000,    // Belanja Kelengkapan Pasien
                '1.1.2.1.22' => 250000000,    // Belanja Peralatan Kebersihan dan Bahan Pembersih
                '1.1.2.1.23' => 100000000,    // Belanja Baju Pasien
                '1.1.2.1.24' => 140000000,    // Belanja matras/kasur pasien
                '1.1.2.1.25' => 120000000,    // Belanja Jasa Akuntan Publik
                '1.1.2.1.26' => 90000000,     // Belanja Bahan Habis Pakai Material Gigi
                '1.1.2.1.27' => 110000000,    // Belanja Bahan Habis Pakai dan Kelengkapan Rehabilitasi Psikososial
                '1.1.2.1.28' => 180000000,    // Belanja Kelengkapan Pelayanan
                '1.1.2.1.29' => 300000000,    // Belanja pemeliharaan rutin/berkala Peralatan dan Perlengkapan rumah sakit
                '1.1.2.1.30' => 280000000,    // Belanja jasa kesehatan lingkungan RS
                '1.1.2.1.31' => 60000000,     // Belanja Pemulangan Pasien
                '1.1.2.1.32' => 150000000,    // Belanja Jasa Kontribusi & Perjalanan Dinas Pelatihan
                '1.1.2.1.33' => 80000000,     // Belanja Promosi Kesehatan RS
                '1.1.2.1.34' => 160000000,    // Belanja Akreditasi RS
                '1.1.2.1.35' => 220000000,    // Belanja Peralatan & Perlengkapan Pendukung RS
                '1.1.2.1.36' => 300000000,    // Belanja Alat Tulis Kantor (ATK)

                // 1.2.1 Belanja Modal BLUD (Total Rp 2.500.000.000)
                '1.2.1.1' => 0,               // Belanja Tanah
                '1.2.1.2.1' => 1400000000,    // Belanja Alat Kesehatan RS
                '1.2.1.2.2' => 550000000,     // Belanja peralatan dan perlengkapan rumah sakit
                '1.2.1.3.1' => 400000000,     // Belanja Modal Gedung dan Bangunan
                '1.2.1.4' => 100000000,       // Belanja Jalan/ Irigasi Dan jaringan
                '1.2.1.5' => 50000000,        // Belanja Aset tetap lainnya
                '1.2.1.6' => 0,               // Belanja Aset lainnya
            ];

            // Sumber pendanaan non-Jasa Layanan (Opsi 1A: Murni BLUD + SiLPA, APBD = 0)
            // Target: Hasil Kerja Sama Rp 376.350.000, Lain-lain Sah Rp 700.000.000, SiLPA Rp 500.000.000
            $kerjasamaMap = [
                '1.1.2.1.12' => 220000000,
                '1.1.2.1.32' => 150000000,
            ]; // Total Rp 370.000.000
            $lainLainMap = [
                '1.1.2.1.19' => 40000000,
                '1.1.2.1.25' => 120000000,
                '1.1.2.1.33' => 80000000,
                '1.1.2.1.34' => 160000000,
                '1.1.2.1.36' => 300000000,
            ]; // Total Rp 700.000.000
            $silpaMap = [
                '1.2.1.3.1' => 400000000,
                '1.2.1.4' => 100000000,
            ]; // Total Rp 500.000.000

            // Muat master RBA accounts
            $accounts = RbaAccount::where('period_year', 2027)->orderBy('account_code')->get();
            $parentCodes = $accounts->pluck('parent_code')->filter()->unique()->toArray();

            $orderExp = 1;
            foreach ($accounts as $acc) {
                $isHeader = in_array($acc->account_code, $parentCodes);
                $level = substr_count($acc->account_code, '.') + 1;
                $allocatedAmount = $leafBudgetMap[$acc->account_code] ?? 0;

                // Alokasi sumber dana murni BLUD + SiLPA (APBD = 0)
                $kerjasamaPart = $kerjasamaMap[$acc->account_code] ?? 0;
                $lainLainPart = $lainLainMap[$acc->account_code] ?? 0;
                $silpaPart = $silpaMap[$acc->account_code] ?? 0;
                $jasaLayananPart = max(0, $allocatedAmount - $kerjasamaPart - $lainLainPart - $silpaPart);
                $apbdPart = 0;

                RbaExpenseItem::create([
                    'rba_shift_id' => $shift->id,
                    'rba_account_id' => $acc->id,
                    'account_code' => $acc->account_code,
                    'account_name' => $acc->account_name,
                    'parent_code' => $acc->parent_code,
                    'level' => $level,
                    'is_header' => $isHeader,
                    'before_jasa_layanan' => $jasaLayananPart,
                    'before_hasil_kerjasama' => $kerjasamaPart,
                    'before_lain_lain_sah' => $lainLainPart,
                    'before_silpa' => $silpaPart,
                    'before_apbd' => $apbdPart,
                    'before_total' => $allocatedAmount,
                    'after_jasa_layanan' => $jasaLayananPart,
                    'after_hasil_kerjasama' => $kerjasamaPart,
                    'after_lain_lain_sah' => $lainLainPart,
                    'after_silpa' => $silpaPart,
                    'after_apbd' => $apbdPart,
                    'after_total' => $allocatedAmount,
                    'difference' => 0,
                    'keterangan' => null,
                    'order_index' => $orderExp++,
                ]);
            }

            // Hitung Roll-up otomatis untuk Header Belanja
            $this->rollUpExpenseHeaders($shift->id);

            // Sinkronisasi data ke master rba_accounts
            $shiftExpenseItems = RbaExpenseItem::where('rba_shift_id', $shift->id)->get();
            foreach ($shiftExpenseItems as $item) {
                $acc = RbaAccount::where('account_code', $item->account_code)->where('period_year', 2027)->first();
                if ($acc) {
                    $acc->update([
                        'total_budget' => $item->after_total,
                        'budget_after_revision' => $item->after_total,
                        'remaining_budget' => $item->after_total,
                        'spent_budget' => 0,
                    ]);
                }
            }

            $shift->activate();
        });
    }

    /**
     * Hitung akumulasi header bertingkat dari akun daun sampai ke akar (1 BELANJA)
     */
    protected function rollUpExpenseHeaders(int $shiftId): void
    {
        $maxLevel = (int) RbaExpenseItem::where('rba_shift_id', $shiftId)->max('level');

        for ($level = $maxLevel - 1; $level >= 1; $level--) {
            $items = RbaExpenseItem::where('rba_shift_id', $shiftId)->get();
            $headers = $items->where('level', $level)->where('is_header', true);

            foreach ($headers as $header) {
                $children = $items->where('parent_code', $header->account_code);
                $this->updateSingleHeader($header, $children);
            }
        }
    }

    protected function updateSingleHeader($header, $children): void
    {
        if ($children->isEmpty()) {
            return;
        }

        $bJl = $children->sum('before_jasa_layanan');
        $bKs = $children->sum('before_hasil_kerjasama');
        $bLl = $children->sum('before_lain_lain_sah');
        $bSilpa = $children->sum('before_silpa');
        $bApbd = $children->sum('before_apbd');
        $bTot = $bJl + $bKs + $bLl + $bSilpa + $bApbd;

        $aJl = $children->sum('after_jasa_layanan');
        $aKs = $children->sum('after_hasil_kerjasama');
        $aLl = $children->sum('after_lain_lain_sah');
        $aSilpa = $children->sum('after_silpa');
        $aApbd = $children->sum('after_apbd');
        $aTot = $aJl + $aKs + $aLl + $aSilpa + $aApbd;

        $header->update([
            'before_jasa_layanan' => $bJl,
            'before_hasil_kerjasama' => $bKs,
            'before_lain_lain_sah' => $bLl,
            'before_silpa' => $bSilpa,
            'before_apbd' => $bApbd,
            'before_total' => $bTot,
            'after_jasa_layanan' => $aJl,
            'after_hasil_kerjasama' => $aKs,
            'after_lain_lain_sah' => $aLl,
            'after_silpa' => $aSilpa,
            'after_apbd' => $aApbd,
            'after_total' => $aTot,
            'difference' => $aTot - $bTot,
        ]);
    }
}
