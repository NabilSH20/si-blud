<?php

namespace App\Services;

use App\Models\RbaRevenueItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\RevenueTarget;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BludFinancialService
{
    /**
     * Build the canonical hierarchy skeleton for the 21 official BLUD revenue pos.
     *
     * @return list<array{code:string,name:string,parent:?string,level:int,is_header:bool}>
     */
    public static function canonicalRevenueHierarchy(): array
    {
        $groups = Revenue::officialGroupedSources();
        $rows = [
            ['code' => '0', 'name' => 'PENDAPATAN', 'parent' => null, 'level' => 1, 'is_header' => true],
            ['code' => '1', 'name' => 'JASA LAYANAN', 'parent' => '0', 'level' => 1, 'is_header' => true],
        ];

        $letters = range('a', 'z');
        foreach ($groups['1. JASA LAYANAN'] ?? [] as $idx => $name) {
            $rows[] = [
                'code' => $letters[$idx] ?? (string) ($idx + 1),
                'name' => $name,
                'parent' => '1',
                'level' => 2,
                'is_header' => false,
            ];
        }

        $rows[] = ['code' => '2', 'name' => 'HIBAH', 'parent' => '0', 'level' => 1, 'is_header' => true];
        $rows[] = ['code' => '3', 'name' => 'HASIL KERJA SAMA', 'parent' => '0', 'level' => 1, 'is_header' => true];
        foreach ($groups['2. HASIL KERJA SAMA'] ?? [] as $idx => $name) {
            $rows[] = [
                'code' => $letters[$idx] ?? (string) ($idx + 1),
                'name' => $name,
                'parent' => '3',
                'level' => 2,
                'is_header' => false,
            ];
        }

        $rows[] = ['code' => '4', 'name' => 'ANGGARAN PENDAPATAN BELANJA DAERAH (APBD)', 'parent' => '0', 'level' => 1, 'is_header' => true];
        $rows[] = ['code' => '5', 'name' => 'LAIN-LAIN PENDAPATAN BADAN LAYANAN UMUM DAERAH YANG SAH', 'parent' => '0', 'level' => 1, 'is_header' => true];
        foreach ($groups['3. LAIN-LAIN PENDAPATAN BADAN LAYANAN UMUM DAERAH YANG SAH'] ?? [] as $idx => $name) {
            $rows[] = [
                'code' => $letters[$idx] ?? (string) ($idx + 1),
                'name' => $name,
                'parent' => '5',
                'level' => 2,
                'is_header' => false,
            ];
        }

        return $rows;
    }

    /**
     * Synchronize Keuangan's RevenueTarget records into RbaRevenueItem rows for all shifts in a year.
     */
    public function syncRevenueTargetsToRbaShifts(int $year): void
    {
        $targetsByPos = $this->getNormalizedTargetsMap($year);
        $shifts = RbaShift::where('year', $year)->get();

        if ($shifts->isEmpty()) {
            return;
        }

        DB::transaction(function () use ($shifts, $targetsByPos) {
            foreach ($shifts as $shift) {
                $existingByName = RbaRevenueItem::where('rba_shift_id', $shift->id)
                    ->where('is_header', false)
                    ->get()
                    ->mapWithKeys(fn ($r) => [Revenue::normalizeSourceToPosName($r->item_name) => (float) $r->before_amount]);

                $isMurni = ($shift->shift_name === 'Murni');

                RbaRevenueItem::where('rba_shift_id', $shift->id)->delete();

                $order = 1;
                $catTotals = [];
                foreach (['1', '2', '3', '4', '5'] as $c) {
                    $catTotals[$c] = ['before' => 0.0, 'after' => 0.0];
                }

                $hierarchy = self::canonicalRevenueHierarchy();

                // First pass computes category & root totals cleanly
                foreach ($hierarchy as $node) {
                    if ($node['is_header']) {
                        continue;
                    }
                    $after = (float) ($targetsByPos[$node['name']] ?? 0.0);
                    $before = $isMurni ? $after : (float) ($existingByName[$node['name']] ?? $after);
                    $parent = $node['parent'];
                    if (isset($catTotals[$parent])) {
                        $catTotals[$parent]['before'] += $before;
                        $catTotals[$parent]['after'] += $after;
                    }
                }

                $rootBefore = array_sum(array_column($catTotals, 'before'));
                $rootAfter = array_sum(array_column($catTotals, 'after'));

                foreach ($hierarchy as $node) {
                    if ($node['code'] === '0') {
                        $before = $rootBefore;
                        $after = $rootAfter;
                    } elseif ($node['is_header']) {
                        $before = $catTotals[$node['code']]['before'] ?? 0.0;
                        $after = $catTotals[$node['code']]['after'] ?? 0.0;
                    } else {
                        $after = (float) ($targetsByPos[$node['name']] ?? 0.0);
                        $before = $isMurni ? $after : (float) ($existingByName[$node['name']] ?? $after);
                    }

                    RbaRevenueItem::create([
                        'rba_shift_id' => $shift->id,
                        'item_code' => $node['code'],
                        'item_name' => $node['name'],
                        'parent_code' => $node['parent'],
                        'level' => $node['level'],
                        'is_header' => $node['is_header'],
                        'before_amount' => $before,
                        'after_amount' => $after,
                        'difference' => $after - $before,
                        'order_index' => $order++,
                    ]);
                }
            }
        });
    }

    /**
     * Check whether Keuangan has explicitly configured targets for a fiscal year.
     */
    public function hasKeuanganTargets(int $year): bool
    {
        return RevenueTarget::where('fiscal_year', $year)->exists();
    }

    /**
     * Get normalized Keuangan RevenueTarget amounts indexed by canonical pos name.
     *
     * @return array<string, float>
     */
    public function getNormalizedTargetsMap(int $year): array
    {
        $map = [];
        $rows = RevenueTarget::where('fiscal_year', $year)->get();

        foreach ($rows as $row) {
            $pos = Revenue::normalizeSourceToPosName($row->source_name);
            $map[$pos] = ($map[$pos] ?? 0.0) + (float) $row->target_yearly;
        }

        return $map;
    }

    /**
     * Resolve revenue items hierarchy for display & print in Perencanaan (read-only mirror of Keuangan targets + cash realization).
     */
    public function getDisplayRevenueItems(int $year, ?RbaShift $shift = null): Collection
    {
        $hasTargets = $this->hasKeuanganTargets($year);
        $realizedByPos = $this->getRealizedByPosMap($year);

        if ($hasTargets) {
            $targetsByPos = $this->getNormalizedTargetsMap($year);
            $existingByName = $shift
                ? $shift->revenueItems()->where('is_header', false)->get()
                    ->mapWithKeys(fn ($r) => [Revenue::normalizeSourceToPosName($r->item_name) => $r])
                : collect();
            $isMurni = (! $shift || $shift->shift_name === 'Murni');

            $items = collect();
            $catTotals = [];
            foreach (['1', '2', '3', '4', '5'] as $c) {
                $catTotals[$c] = ['before' => 0.0, 'after' => 0.0, 'realized' => 0.0];
            }

            $hierarchy = self::canonicalRevenueHierarchy();

            foreach ($hierarchy as $node) {
                if ($node['is_header']) {
                    continue;
                }
                $after = (float) ($targetsByPos[$node['name']] ?? 0.0);
                $existing = $existingByName->get($node['name']);
                $before = $isMurni ? $after : ($existing ? (float) $existing->before_amount : $after);
                $realized = (float) ($realizedByPos[$node['name']] ?? 0.0);
                $parent = $node['parent'];

                if (isset($catTotals[$parent])) {
                    $catTotals[$parent]['before'] += $before;
                    $catTotals[$parent]['after'] += $after;
                    $catTotals[$parent]['realized'] += $realized;
                }
            }

            $rootBefore = array_sum(array_column($catTotals, 'before'));
            $rootAfter = array_sum(array_column($catTotals, 'after'));
            $rootRealized = array_sum(array_column($catTotals, 'realized'));

            foreach ($hierarchy as $idx => $node) {
                if ($node['code'] === '0') {
                    $before = $rootBefore;
                    $after = $rootAfter;
                    $realized = $rootRealized;
                } elseif ($node['is_header']) {
                    $before = $catTotals[$node['code']]['before'] ?? 0.0;
                    $after = $catTotals[$node['code']]['after'] ?? 0.0;
                    $realized = $catTotals[$node['code']]['realized'] ?? 0.0;
                } else {
                    $after = (float) ($targetsByPos[$node['name']] ?? 0.0);
                    $existing = $existingByName->get($node['name']);
                    $before = $isMurni ? $after : ($existing ? (float) $existing->before_amount : $after);
                    $realized = (float) ($realizedByPos[$node['name']] ?? 0.0);
                }

                $items->push((object) [
                    'id' => $existingByName->get($node['name'])?->id ?? ($idx + 1),
                    'rba_shift_id' => $shift?->id,
                    'item_code' => $node['code'],
                    'item_name' => $node['name'],
                    'parent_code' => $node['parent'],
                    'level' => $node['level'],
                    'is_header' => $node['is_header'],
                    'before_amount' => $before,
                    'after_amount' => $after,
                    'difference' => $after - $before,
                    'realized_amount' => $realized,
                    'achievement_rate' => $after > 0 ? round(($realized / $after) * 100, 2) : 0,
                    'order_index' => $idx + 1,
                ]);
            }

            return $items;
        }

        // Fallback to RbaShift items only when Keuangan has not defined any RevenueTarget for this year
        $revenueItems = $shift ? $shift->revenueItems()->get() : collect();
        if ($revenueItems->isEmpty()) {
            return collect();
        }

        $revenueItems = $revenueItems->map(function ($item) use ($realizedByPos) {
            $norm = Revenue::normalizeSourceToPosName($item->item_name);
            $item->realized_amount = ! $item->is_header
                ? (float) ($realizedByPos[$norm] ?? $realizedByPos[$item->item_name] ?? 0)
                : 0.0;

            return $item;
        });

        foreach (['1', '2', '3', '4', '5'] as $catCode) {
            $catHeader = $revenueItems->firstWhere('item_code', $catCode);
            if ($catHeader) {
                $catHeader->realized_amount = (float) $revenueItems->where('parent_code', $catCode)->sum('realized_amount');
            }
        }

        $rootRevenue = $revenueItems->firstWhere('item_code', '0');
        if ($rootRevenue) {
            $rootRevenue->realized_amount = (float) $revenueItems->whereIn('item_code', ['1', '2', '3', '4', '5'])->sum('realized_amount');
        }

        return $revenueItems->map(function ($item) {
            $target = (float) $item->after_amount;
            $realized = (float) ($item->realized_amount ?? 0);
            $item->achievement_rate = $target > 0 ? round(($realized / $target) * 100, 2) : 0;

            return $item;
        });
    }

    /**
     * Get realized cash receipts grouped by normalized official pos name for a year.
     *
     * @return array<string, float>
     */
    public function getRealizedByPosMap(int $year): array
    {
        $revenuesOfYear = Revenue::whereYear('date', $year)->get();
        $map = [];

        foreach ($revenuesOfYear as $rev) {
            $normalized = Revenue::normalizeSourceToPosName($rev->source);
            $map[$normalized] = ($map[$normalized] ?? 0.0) + (float) $rev->amount;
        }

        return $map;
    }

    /**
     * Get unified Target Revenue totals by official category (Keuangan RevenueTarget first, fallback RbaShift).
     *
     * @return array{jasa_layanan:float,hibah:float,hasil_kerjasama:float,apbd:float,lain_lain_sah:float,total:float,source:string}
     */
    public function getTargetRevenueCategoryTotals(int $year, ?RbaShift $shift = null): array
    {
        if ($this->hasKeuanganTargets($year)) {
            $targets = RevenueTarget::where('fiscal_year', $year)->get();
            $totals = [
                'jasa_layanan' => 0.0,
                'hibah' => 0.0,
                'hasil_kerjasama' => 0.0,
                'apbd' => 0.0,
                'lain_lain_sah' => 0.0,
            ];

            foreach ($targets as $target) {
                $cat = Revenue::resolveCategory($target->source_name);
                $amt = (float) $target->target_yearly;
                match ($cat) {
                    'Jasa Layanan' => $totals['jasa_layanan'] += $amt,
                    'Hibah' => $totals['hibah'] += $amt,
                    'Hasil Kerja Sama' => $totals['hasil_kerjasama'] += $amt,
                    'APBD' => $totals['apbd'] += $amt,
                    'Lain-lain BLUD Sah' => $totals['lain_lain_sah'] += $amt,
                    default => $totals['jasa_layanan'] += $amt,
                };
            }

            $totals['total'] = array_sum($totals);
            $totals['source'] = 'keuangan_targets';

            return $totals;
        }

        $revItems = $shift ? $shift->revenueItems()->get() : collect();
        $cat1 = $revItems->firstWhere('item_code', '1');
        $cat2 = $revItems->firstWhere('item_code', '2');
        $cat3 = $revItems->firstWhere('item_code', '3');
        $cat4 = $revItems->firstWhere('item_code', '4');
        $cat5 = $revItems->firstWhere('item_code', '5');
        $root = $revItems->firstWhere('item_code', '0');

        $jasa = $cat1 ? (float) $cat1->after_amount : 0.0;
        $hibah = $cat2 ? (float) $cat2->after_amount : 0.0;
        $kerjasama = $cat3 ? (float) $cat3->after_amount : 0.0;
        $apbd = $cat4 ? (float) $cat4->after_amount : 0.0;
        $lain = $cat5 ? (float) $cat5->after_amount : 0.0;

        $sumCats = $jasa + $hibah + $kerjasama + $apbd + $lain;
        $total = $sumCats > 0 ? $sumCats : ($root ? (float) $root->after_amount : (float) $revItems->where('is_header', false)->sum('after_amount'));

        return [
            'jasa_layanan' => $jasa,
            'hibah' => $hibah,
            'hasil_kerjasama' => $kerjasama,
            'apbd' => $apbd,
            'lain_lain_sah' => $lain,
            'total' => $total,
            'source' => 'rba_shift_fallback',
        ];
    }

    /**
     * Get canonical realized cash revenue, approved requisition spending, and net surplus/deficit for a year.
     *
     * @return array{total_revenue:float,total_expense:float,surplus_deficit:float,is_surplus:bool}
     */
    public function getRealizationSummary(int $year): array
    {
        $totalRevenue = (float) Revenue::whereYear('date', $year)->sum('amount');

        $totalExpense = (float) RequisitionDetail::whereHas('requisition', function ($q) use ($year) {
            $q->where('status', Requisition::STATUS_DISETUJUI)
                ->where(function ($sq) use ($year) {
                    $sq->where('budget_year', $year)
                        ->orWhere(function ($ssq) use ($year) {
                            $ssq->whereNull('budget_year')->where('fiscal_year', $year);
                        });
                });
        })->sum('subtotal');

        $surplusDeficit = $totalRevenue - $totalExpense;

        return [
            'total_revenue' => $totalRevenue,
            'total_expense' => $totalExpense,
            'surplus_deficit' => $surplusDeficit,
            'is_surplus' => $surplusDeficit >= 0,
        ];
    }

    /**
     * Get real-time BLUD cash availability (collected revenues + active SiLPA - approved spending).
     *
     * @return array{
     *     fiscal_year:int,
     *     collected_revenue:float,
     *     silpa_awal:float,
     *     total_cash_inflow:float,
     *     spent_approved:float,
     *     available_blud_cash:float,
     *     is_cash_sufficient:bool
     * }
     */
    public function getAvailableBludCashSummary(int $year): array
    {
        $realization = $this->getRealizationSummary($year);
        $activeShift = RbaShift::where('year', $year)
            ->where('status', 'Aktif')
            ->first();

        $collectedRevenue = (float) $realization['total_revenue'];
        $silpaAwal = $activeShift ? (float) $activeShift->penerimaan_silpa : 0.0;
        $totalCashInflow = $collectedRevenue + $silpaAwal;
        $spentApproved = (float) $realization['total_expense'];
        $availableBludCash = $totalCashInflow - $spentApproved;

        return [
            'fiscal_year' => $year,
            'collected_revenue' => $collectedRevenue,
            'silpa_awal' => $silpaAwal,
            'total_cash_inflow' => $totalCashInflow,
            'spent_approved' => $spentApproved,
            'available_blud_cash' => $availableBludCash,
            'is_cash_sufficient' => $availableBludCash >= 0,
        ];
    }

    /**
     * Compute per-funding-source and overall net funding ceilings for an RBA shift.
     *
     * @return array{
     *     sources:array<string,array{ceiling:float,allocated:float,remaining:float}>,
     *     total_revenue:float,
     *     total_penerimaan:float,
     *     total_pengeluaran:float,
     *     total_net_sources:float,
     *     total_allocated:float,
     *     total_remaining:float,
     *     is_balanced:bool
     * }
     */
    public function getFundingCeilingSummary(RbaShift $shift, ?int $excludeExpenseItemId = null): array
    {
        $targets = $this->getTargetRevenueCategoryTotals((int) $shift->year, $shift);

        $silpaAwal = (float) ($shift->penerimaan_silpa ?? 0);
        $totalPenerimaan = $silpaAwal
            + (float) ($shift->penerimaan_divestasi ?? 0)
            + (float) ($shift->penerimaan_pinjaman ?? 0);
        $totalPengeluaran = (float) ($shift->pengeluaran_investasi ?? 0)
            + (float) ($shift->pengeluaran_pokok_utang ?? 0);

        $ceilings = [
            'jasa_layanan' => (float) $targets['jasa_layanan'],
            'hasil_kerjasama' => (float) $targets['hasil_kerjasama'],
            'lain_lain_sah' => (float) $targets['lain_lain_sah'],
            'silpa' => $silpaAwal,
            'apbd' => (float) $targets['apbd'],
        ];

        $allItems = $shift->expenseItems()->get();
        $fullLeaves = $allItems->reject(fn ($i) => RbaShift::isEffectiveHeaderItem($i, $allItems));
        $rootItem = $allItems->firstWhere('account_code', '1');
        $fullLeafTotal = (float) $fullLeaves->sum('after_total');
        $unrolledHeaderExtra = $rootItem ? max(0.0, (float) $rootItem->after_total - $fullLeafTotal) : 0.0;

        $scopedLeaves = $excludeExpenseItemId !== null
            ? $fullLeaves->reject(fn ($i) => (int) $i->id === $excludeExpenseItemId)
            : $fullLeaves;

        $allocatedBySource = [
            'jasa_layanan' => (float) $scopedLeaves->sum('after_jasa_layanan'),
            'hasil_kerjasama' => (float) $scopedLeaves->sum('after_hasil_kerjasama'),
            'lain_lain_sah' => (float) $scopedLeaves->sum('after_lain_lain_sah'),
            'silpa' => (float) $scopedLeaves->sum('after_silpa'),
            'apbd' => (float) $scopedLeaves->sum('after_apbd'),
        ];

        $sources = [];
        $allSourcesWithinCeiling = true;
        foreach ($ceilings as $key => $ceiling) {
            $allocated = $allocatedBySource[$key];
            $remaining = $ceiling - $allocated;
            if ($remaining < -0.01) {
                $allSourcesWithinCeiling = false;
            }

            $sources[$key] = [
                'ceiling' => $ceiling,
                'allocated' => $allocated,
                'remaining' => $remaining,
            ];
        }

        $totalRevenue = (float) $targets['total'];
        $totalNetSources = $totalRevenue + $totalPenerimaan - $totalPengeluaran;
        $totalAllocated = (float) $scopedLeaves->sum('after_total') + $unrolledHeaderExtra;
        $totalRemaining = $totalNetSources - $totalAllocated;

        return [
            'sources' => $sources,
            'total_revenue' => $totalRevenue,
            'total_penerimaan' => $totalPenerimaan,
            'total_pengeluaran' => $totalPengeluaran,
            'total_net_sources' => $totalNetSources,
            'total_allocated' => $totalAllocated,
            'total_remaining' => $totalRemaining,
            'is_balanced' => $totalRemaining >= -0.01 && $allSourcesWithinCeiling,
        ];
    }

    /**
     * Ensure an RBA shift does not allocate spending beyond revenue targets and net financing ceilings.
     *
     * @throws ValidationException
     */
    public function assertShiftWithinFundingCeilings(RbaShift $shift): void
    {
        $summary = $this->getFundingCeilingSummary($shift);
        $labels = [
            'jasa_layanan' => 'Jasa Layanan',
            'hasil_kerjasama' => 'Hasil Kerja Sama',
            'lain_lain_sah' => 'Lain-lain BLUD Sah',
            'silpa' => 'Penggunaan SiLPA',
            'apbd' => 'APBD',
        ];

        $errors = [];
        foreach ($labels as $key => $label) {
            $src = $summary['sources'][$key];
            if ($src['remaining'] < -0.01) {
                $allocatedFmt = 'Rp '.number_format($src['allocated'], 0, ',', '.');
                $ceilingFmt = 'Rp '.number_format($src['ceiling'], 0, ',', '.');
                $sourceRef = $key === 'silpa'
                    ? 'penerimaan SiLPA pada Pembiayaan'
                    : 'target pendapatan pada modul Keuangan (/keuangan/revenues)';

                $errors[$key] = "Alokasi pagu {$label} ({$allocatedFmt}) melebihi plafon {$sourceRef} ({$ceilingFmt}).";
            }
        }

        if ($summary['total_remaining'] < -0.01) {
            $allocatedFmt = 'Rp '.number_format($summary['total_allocated'] + $summary['total_pengeluaran'], 0, ',', '.');
            $availableFmt = 'Rp '.number_format($summary['total_revenue'] + $summary['total_penerimaan'], 0, ',', '.');
            $errors['total'] = "Total pagu belanja dan pengeluaran pembiayaan ({$allocatedFmt}) melebihi total target pendapatan dan penerimaan pembiayaan ({$availableFmt}).";
        }

        if (! empty($errors)) {
            throw ValidationException::withMessages($errors);
        }
    }
}
