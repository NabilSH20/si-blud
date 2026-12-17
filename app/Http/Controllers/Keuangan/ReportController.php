<?php

namespace App\Http\Controllers\Keuangan;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\RevenueTarget;
use App\Services\BludFinancialService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    /**
     * Display the Budget Realization Report index.
     */
    public function index(Request $request): Response
    {
        $year = $request->input('year');
        $search = $request->input('search');
        $kategori = $request->input('kategori');

        $reportData = $this->getReportData($year, $search, $kategori);

        $availableYears = Budget::select('period_year')
            ->distinct()
            ->pluck('period_year')
            ->map(fn ($y) => (int) $y)
            ->push((int) $reportData['active_year'])
            ->unique()
            ->sortDesc()
            ->values()
            ->toArray();

        return Inertia::render('Keuangan/Reports/Index', [
            'budgets' => $reportData['budgets'],
            'summary' => $reportData['summary'],
            'filters' => [
                'year' => $year ?: $reportData['active_year'],
                'search' => $search,
                'kategori' => $kategori,
            ],
            'availableYears' => empty($availableYears) ? [$reportData['active_year']] : $availableYears,
        ]);
    }

    /**
     * Display the Printable Budget Realization Report.
     */
    public function print(Request $request): Response
    {
        $year = $request->input('year');
        $search = $request->input('search');
        $kategori = $request->input('kategori');

        $reportData = $this->getReportData($year, $search, $kategori);

        return Inertia::render('Shared/PrintReport', $reportData);
    }

    /**
     * Display the Executive Surplus/Deficit Report (Laporan Operasional E-BLUD).
     */
    public function surplusDeficit(): Response
    {
        $data = $this->getSurplusDeficitData();

        return Inertia::render('Keuangan/Reports/SurplusDeficit', $data);
    }

    /**
     * Display the Printable Surplus/Deficit Report.
     */
    public function printSurplusDeficit(): Response
    {
        $data = $this->getSurplusDeficitData();

        return Inertia::render('Shared/PrintSurplusDeficit', $data);
    }

    /**
     * Display the 12-Month Revenue Matrix (Januari - Desember).
     */
    public function revenueMonthlyMatrix(Request $request): Response
    {
        $year = $request->filled('year') ? (int) $request->year : null;
        $data = $this->getRevenueMonthlyMatrixData($year);

        return Inertia::render('Keuangan/Reports/RevenueMonthlyMatrix', $data);
    }

    /**
     * Display the Printable 12-Month Revenue Matrix.
     */
    public function printRevenueMonthlyMatrix(Request $request): Response
    {
        $year = $request->filled('year') ? (int) $request->year : null;
        $data = $this->getRevenueMonthlyMatrixData($year);

        return Inertia::render('Shared/PrintRevenueMonthlyMatrix', $data);
    }

    /**
     * Get computed surplus/deficit data.
     */
    protected function getSurplusDeficitData(): array
    {
        $activeYear = (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });

        $financialService = app(BludFinancialService::class);
        $realization = $financialService->getRealizationSummary($activeYear);

        $totalRevenue = $realization['total_revenue'];
        $revenueSources = Revenue::whereYear('date', $activeYear)
            ->selectRaw('source, sum(amount) as total_amount, count(*) as count')
            ->groupBy('source')
            ->orderByDesc('total_amount')
            ->get()
            ->map(fn ($r) => [
                'source' => $r->source,
                'total_amount' => (float) $r->total_amount,
                'count' => (int) $r->count,
            ]);

        $requisitionExpense = $realization['total_expense'];

        $budgetExpenses = Budget::where('period_year', $activeYear)
            ->get()
            ->sortBy('account_code', SORT_NATURAL)
            ->values()
            ->map(function ($b) {
                $initial = (float) $b->total_budget;
                $remaining = (float) $b->remaining_budget;
                $spent = max(0, $initial - $remaining);

                return [
                    'account_code' => $b->account_code,
                    'account_name' => $b->account_name,
                    'spent' => $spent,
                ];
            });

        // Robust dynamic root node algorithm for filtered data to prevent double-counting.
        $totalBudgetSpent = (float) RbaAccount::filterRootAccounts($budgetExpenses)->sum('spent');

        // P0-2 FIX: Official expense must be exactly the sum of actual requisitions
        $totalExpense = $requisitionExpense;

        // Calculate discrepancy between ledger and actual transactions
        $discrepancyAmount = abs($requisitionExpense - $totalBudgetSpent);
        $hasDiscrepancy = $discrepancyAmount > 1000; // Tolerance for small rounding issues

        // Surplus / Defisit
        $surplusDeficit = $realization['surplus_deficit'];
        $isSurplus = $realization['is_surplus'];

        // RBA Benchmark (Active RBA for active year, synchronized from Keuangan RevenueTarget first)
        $rba = RbaShift::where('year', $activeYear)
            ->where('status', 'Aktif')
            ->first();

        $revTargets = $financialService->getTargetRevenueCategoryTotals($activeYear, $rba);
        $targetRevenue = $revTargets['total'];
        $rootExpense = $rba ? $rba->expenseItems()->where('account_code', '1')->first() : null;
        $plannedExpense = $rootExpense ? (float) $rootExpense->after_total : 0;

        $revenueAchievement = $targetRevenue > 0 ? round(($totalRevenue / $targetRevenue) * 100, 1) : 0;
        $expenseAbsorption = $plannedExpense > 0 ? round(($totalExpense / $plannedExpense) * 100, 1) : 0;

        return [
            'period_year' => $activeYear,
            'summary' => [
                'total_revenue' => $totalRevenue,
                'total_expense' => $totalExpense,
                'budget_ledger_expense' => $totalBudgetSpent,
                'has_discrepancy' => $hasDiscrepancy,
                'discrepancy_amount' => $discrepancyAmount,
                'surplus_deficit' => $surplusDeficit,
                'is_surplus' => $isSurplus,
                'target_revenue' => $targetRevenue,
                'planned_expense' => $plannedExpense,
                'revenue_achievement' => $revenueAchievement,
                'expense_absorption' => $expenseAbsorption,
                'rba_status' => $rba ? $rba->status : 'Belum Disusun',
                'current_input_year' => (int) date('Y'),
                'ongoing_year_realized' => (float) Revenue::whereYear('date', date('Y'))->sum('amount'),
                'is_future_planning' => (int) $activeYear > (int) date('Y'),
            ],
            'revenue_sources' => $revenueSources,
            'expense_categories' => $budgetExpenses,
            'printed_at' => Carbon::now()->translatedFormat('d F Y'),
            'active_year' => $activeYear,
        ];
    }

    /**
     * Get computed budget report data.
     */
    protected function getReportData($year = null, $search = null, $kategori = null): array
    {
        $activeYear = $year ?: (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });

        $query = Budget::where('period_year', $activeYear);

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('account_code', 'like', "%{$search}%")
                    ->orWhere('account_name', 'like', "%{$search}%");
            });
        }

        if ($kategori) {
            if ($kategori === 'Operasi') {
                $query->whereIn('kategori_belanja', ['Operasi', 'Operasional'])
                    ->where('account_code', '!=', '1');
            } else {
                $query->where('kategori_belanja', $kategori);
            }
        }

        $budgets = $query->get()
            ->sortBy('account_code', SORT_NATURAL)
            ->values()
            ->map(function ($budget) {
                $totalBudget = (float) $budget->total_budget;
                $remainingBudget = (float) $budget->remaining_budget;
                $spent = max(0, $totalBudget - $remainingBudget);
                $percentage = $totalBudget > 0 ? round(($spent / $totalBudget) * 100, 2) : 0;

                return [
                    'id' => $budget->id,
                    'account_code' => $budget->account_code,
                    'account_name' => $budget->account_name,
                    'period_year' => $budget->period_year,
                    'total_budget' => $totalBudget,
                    'total_spent' => $spent,
                    'remaining_budget' => $remainingBudget,
                    'percentage' => $percentage,
                ];
            });

        // Robust dynamic root node algorithm for filtered data to prevent double-counting.
        // A node is a "root of the result set" if no prefix (parent) of it exists in the result set.
        $rootBudgets = RbaAccount::filterRootAccounts($budgets);

        $totalInitial = $rootBudgets->sum('total_budget');
        $totalSpent = $rootBudgets->sum('total_spent');
        $totalRemaining = $rootBudgets->sum('remaining_budget');
        $overallPercentage = $totalInitial > 0 ? round(($totalSpent / $totalInitial) * 100, 2) : 0;

        return [
            'budgets' => $budgets,
            'active_year' => $activeYear,
            'summary' => [
                'total_initial' => $totalInitial,
                'total_spent' => $totalSpent,
                'total_remaining' => $totalRemaining,
                'overall_percentage' => $overallPercentage,
            ],
        ];
    }

    /**
     * Get computed 12-month revenue matrix data.
     */
    protected function getRevenueMonthlyMatrixData(?int $year = null): array
    {
        $activeYear = (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });

        $selectedYear = $year ?: $activeYear;

        $canonicalGroups = \App\Models\Revenue::officialGroupedSources();
        $groupedSources = [
            'Jasa Layanan' => $canonicalGroups['1. JASA LAYANAN'] ?? [],
            'Hasil Kerja Sama' => $canonicalGroups['2. HASIL KERJA SAMA'] ?? [],
            'Lain-lain BLUD Sah' => $canonicalGroups['3. LAIN-LAIN PENDAPATAN BADAN LAYANAN UMUM DAERAH YANG SAH'] ?? [],
        ];

        // Ambil data target pendapatan untuk tahun yang dipilih
        $targets = RevenueTarget::where('fiscal_year', $selectedYear)->get()->keyBy('source_name');

        // Fallback ke RbaShift aktif bila RevenueTarget tahun ini belum diisi
        $rbaFallbackTargets = [];
        if ($targets->isEmpty()) {
            $activeShift = RbaShift::where('year', $selectedYear)
                ->where('status', 'Aktif')
                ->first();

            if ($activeShift) {
                $displayItems = app(BludFinancialService::class)->getDisplayRevenueItems($selectedYear, $activeShift);
                foreach ($displayItems as $row) {
                    if (! ($row->is_header ?? false)) {
                        $posName = Revenue::normalizeSourceToPosName($row->item_name);
                        $rbaFallbackTargets[$posName] = ($rbaFallbackTargets[$posName] ?? 0.0) + (float) ($row->after_amount ?? 0);
                    }
                }
            }
        }

        // Ambil semua data penerimaan untuk tahun yang dipilih (dinormalisasi ke nama pos resmi)
        $yearRevenues = Revenue::whereYear('date', $selectedYear)
            ->get()
            ->groupBy(fn ($rev) => Revenue::normalizeSourceToPosName($rev->source));

        $matrix = [];
        $categoryTotals = [];
        $grandTotal = [
            'target_yearly' => 0,
            'months' => array_fill(1, 12, 0),
            'total_realisasi' => 0,
            'sisa_anggaran' => 0,
            'persentase' => 0,
        ];

        foreach ($groupedSources as $category => $sources) {
            $categoryTotals[$category] = [
                'target_yearly' => 0,
                'months' => array_fill(1, 12, 0),
                'total_realisasi' => 0,
                'sisa_anggaran' => 0,
                'persentase' => 0,
            ];

            $categoryItems = [];
            foreach ($sources as $sourceName) {
                $targetObj = $targets->get($sourceName);
                $targetYearly = $targetObj
                    ? (float) $targetObj->target_yearly
                    : (float) ($rbaFallbackTargets[$sourceName] ?? 0);
                $targetWeekly = $targetObj
                    ? (float) $targetObj->target_weekly
                    : round($targetYearly / 52, 2);

                $sourceRevenues = $yearRevenues->get($sourceName, collect());

                $months = [];
                $totalRealisasiItem = 0;
                for ($m = 1; $m <= 12; $m++) {
                    $amt = (float) $sourceRevenues->filter(function ($r) use ($m) {
                        return Carbon::parse($r->date)->month === $m;
                    })->sum('amount');

                    $months[$m] = $amt;
                    $totalRealisasiItem += $amt;

                    $categoryTotals[$category]['months'][$m] += $amt;
                    $grandTotal['months'][$m] += $amt;
                }

                $sisaAnggaran = $targetYearly - $totalRealisasiItem;
                $persentase = $targetYearly > 0 ? round(($totalRealisasiItem / $targetYearly) * 100, 2) : 0;

                $categoryTotals[$category]['target_yearly'] += $targetYearly;
                $categoryTotals[$category]['total_realisasi'] += $totalRealisasiItem;

                $grandTotal['target_yearly'] += $targetYearly;
                $grandTotal['total_realisasi'] += $totalRealisasiItem;

                $categoryItems[] = [
                    'source_name' => $sourceName,
                    'category' => $category,
                    'target_yearly' => $targetYearly,
                    'target_weekly' => $targetWeekly,
                    'months' => $months,
                    'total_realisasi' => $totalRealisasiItem,
                    'sisa_anggaran' => $sisaAnggaran,
                    'persentase' => $persentase,
                ];
            }

            $catTarget = $categoryTotals[$category]['target_yearly'];
            $catReal = $categoryTotals[$category]['total_realisasi'];
            $categoryTotals[$category]['sisa_anggaran'] = $catTarget - $catReal;
            $categoryTotals[$category]['persentase'] = $catTarget > 0 ? round(($catReal / $catTarget) * 100, 2) : 0;

            $matrix[$category] = $categoryItems;
        }

        $grandTarget = $grandTotal['target_yearly'];
        $grandReal = $grandTotal['total_realisasi'];
        $grandTotal['sisa_anggaran'] = $grandTarget - $grandReal;
        $grandTotal['persentase'] = $grandTarget > 0 ? round(($grandReal / $grandTarget) * 100, 2) : 0;

        $revenueYears = Revenue::pluck('date')
            ->map(fn ($d) => (int) Carbon::parse($d)->year);
        $targetYears = RevenueTarget::distinct()
            ->pluck('fiscal_year')
            ->map(fn ($y) => (int) $y);
        $fiscalYears = FiscalYear::where('is_active', true)
            ->pluck('year')
            ->map(fn ($y) => (int) $y);

        $availableYears = $revenueYears
            ->merge($targetYears)
            ->merge($fiscalYears)
            ->push((int) $activeYear)
            ->push((int) $selectedYear)
            ->filter(fn ($y) => $y > 0)
            ->unique()
            ->sortDesc()
            ->values()
            ->toArray();

        return [
            'selected_year' => $selectedYear,
            'active_year' => $activeYear,
            'available_years' => $availableYears,
            'matrix' => $matrix,
            'category_totals' => $categoryTotals,
            'grand_total' => $grandTotal,
            'printed_at' => Carbon::now()->translatedFormat('d F Y'),
        ];
    }
}
