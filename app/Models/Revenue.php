<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Revenue extends Model
{
    use HasFactory;

    protected $fillable = [
        'revenue_number',
        'source',
        'amount',
        'date',
        'description',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'amount' => 'decimal:2',
        ];
    }

    /**
     * Canonical official BLUD revenue groups & 21 pos names shared by Keuangan and Perencanaan.
     *
     * @return array<string, list<string>>
     */
    public static function officialGroupedSources(): array
    {
        return [
            '1. JASA LAYANAN' => [
                'Pendapatan Pelayanan Gawat Darurat',
                'Pendapatan Pelayanan Intensif/UPIP',
                'Pendapatan Pelayanan Rawat Jalan',
                'Pendapatan Pelayanan Rawat Inap',
                'Pendapatan Pelayanan Rawat Inap-Napza',
                'Pendapatan Pelayanan Rehabilitasi Psikososial',
                'Pendapatan Pelayanan Psikologi & Psikometri',
                'Pendapatan Pelayanan Konseling Keperawatan Jiwa',
                'Pendapatan Pelayanan Forensik Psikiatri',
                'Pendapatan Pelayanan Laboratorium',
                'Pendapatan Pelayanan Radiologi',
                'Pendapatan Pelayanan Gizi',
                'Pendapatan Pelayanan Farmasi',
                'Pendapatan Pelayanan Rekam Medik',
                'Pendapatan Pelayanan Ambulance/Kereta Jenazah',
            ],
            '2. HASIL KERJA SAMA' => [
                'Hasil Kerjasama Diklat',
                'Pendapatan Hasil Kerja Sama Fasilitas ( Parkir )',
                'Hasil Kerjasama Penggunaan Fasilitas RSJ Tampan',
            ],
            '3. LAIN-LAIN PENDAPATAN BADAN LAYANAN UMUM DAERAH YANG SAH' => [
                'Jasa Giro',
                'Pendapatan Bunga',
                'Pendapatan Lain-Lain BLUD',
            ],
        ];
    }

    /**
     * Map transaction revenue source or legacy name into official RBA revenue pos name.
     */
    public static function normalizeSourceToPosName(?string $source): string
    {
        if (empty($source)) {
            return '';
        }

        return match ($source) {
            'Instalasi Gawat Darurat (IGD)', 'Pendapatan Pelayanan Gawat Darurat (IGD)' => 'Pendapatan Pelayanan Gawat Darurat',
            'Instalasi Farmasi & Apotek', 'Pendapatan Pelayanan Farmasi & Apotek' => 'Pendapatan Pelayanan Farmasi',
            'Poliklinik Jiwa Terpadu', 'Pendapatan Pelayanan Rawat Jalan (Poliklinik)' => 'Pendapatan Pelayanan Rawat Jalan',
            'Instalasi Laboratorium' => 'Pendapatan Pelayanan Laboratorium',
            'Instalasi Rawat Inap Jiwa', 'Pendapatan Pelayanan Rawat Inap Psikiatri' => 'Pendapatan Pelayanan Rawat Inap',
            'Instalasi Radiologi' => 'Pendapatan Pelayanan Radiologi',
            'Pelayanan Visum & Mediko-Legal', 'Pendapatan Pelayanan Forensik Psikiatri (Visum)' => 'Pendapatan Pelayanan Forensik Psikiatri',
            'Pendapatan Jasa Giro & Non-Operasional', 'Jasa Giro BLUD', 'Jasa Giro Operasional BLUD' => 'Jasa Giro',
            'Pendapatan Pelayanan Psikologi' => 'Pendapatan Pelayanan Psikologi & Psikometri',
            'Hasil Kerjasama Diklat & Praktik Mahasiswa' => 'Hasil Kerjasama Diklat',
            'Hasil Kerjasama Parkir', 'Pendapatan Pengelolaan Parkir Rumah Sakit' => 'Pendapatan Hasil Kerja Sama Fasilitas ( Parkir )',
            'Hasil Kerjasama Sewa Lahan & Kantin RS' => 'Hasil Kerjasama Penggunaan Fasilitas RSJ Tampan',
            'Pendapatan Bunga Deposito BLUD' => 'Pendapatan Bunga',
            'Lain-lain Pendapatan BLUD yang Sah' => 'Pendapatan Lain-Lain BLUD',
            default => $source,
        };
    }

    /**
     * Resolve official BLUD funding/revenue category for a given revenue source.
     */
    public static function resolveCategory(?string $source): string
    {
        $normalized = static::normalizeSourceToPosName($source);

        if (str_contains($normalized, 'Pelayanan') || str_contains($normalized, 'Instalasi')) {
            return 'Jasa Layanan';
        }
        if (str_contains($normalized, 'Kerjasama') || str_contains($normalized, 'Parkir') || str_contains($normalized, 'Fasilitas')) {
            return 'Hasil Kerja Sama';
        }
        if (str_contains($normalized, 'APBD')) {
            return 'APBD';
        }
        if (str_contains($normalized, 'Giro') || str_contains($normalized, 'Bunga') || str_contains($normalized, 'Lain')) {
            return 'Lain-lain BLUD Sah';
        }

        return 'Jasa Layanan';
    }
}
