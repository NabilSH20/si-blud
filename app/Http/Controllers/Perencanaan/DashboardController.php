<?php

namespace App\Http\Controllers\Perencanaan;

use App\Http\Controllers\Controller;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\Revenue;
use App\Services\BludFinancialService;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the Perencanaan dashboard.
     */
    public function index(): Response
    {
        $activeYear = (int) (session('active_year') ?? FiscalYear::getDefaultYear() ?? date('Y'));

        $baseQuery = Requisition::where(function ($q) use ($activeYear) {
            $q->where('budget_year', $activeYear)
                ->orWhere(function ($sq) use ($activeYear) {
                    $sq->whereNull('budget_year')->where('fiscal_year', $activeYear);
                });
        });

        $pendingRequisitions = (clone $baseQuery)
            ->with(['division', 'rbaAccount'])
            ->where('status', 'Pending_Perencanaan')
            ->orderByDesc('id')
            ->take(5)
            ->get();

        // Data for Status Donut Chart
        $statusCounts = (clone $baseQuery)
            ->selectRaw('status, count(*) as count')
            ->groupBy('status')
            ->pluck('count', 'status')
            ->toArray();

        $statusData = [
            'pending_perencanaan' => $statusCounts['Pending_Perencanaan'] ?? 0,
            'disetujui' => $statusCounts['Disetujui'] ?? 0,
            'ditolak' => $statusCounts['Ditolak'] ?? 0,
        ];

        // Data for Target vs Realisasi Chart (Single Source of Truth via BludFinancialService)
        $rba = RbaShift::where('year', $activeYear)
            ->where('status', 'Aktif')
            ->first();

        $financialService = app(BludFinancialService::class);
        $targetCatTotals = $financialService->getTargetRevenueCategoryTotals($activeYear, $rba);
        $targetRevenue = $targetCatTotals['total'];

        $plannedExpense = 0;
        if ($rba) {
            $expenseItems = $rba->expenseItems()->get();
            $rootExpense = RbaAccount::filterRootAccounts($expenseItems, 'account_code');
            $plannedExpense = (float) $rootExpense->sum('after_total');
        }

        $realization = $financialService->getRealizationSummary($activeYear);
        $realisasiPendapatan = $realization['total_revenue'];
        $serapanBelanja = $realization['total_expense'];

        $currentInputYear = (int) date('Y');
        $baselineRevenue = (float) Revenue::whereYear('date', $currentInputYear)->sum('amount');
        $isFuturePlanning = (int) $activeYear > $currentInputYear;

        $chartData = [
            'target_revenue' => $targetRevenue,
            'realisasi_revenue' => $realisasiPendapatan,
            'planned_expense' => $plannedExpense,
            'serapan_expense' => $serapanBelanja,
            'baseline_revenue' => $baselineRevenue,
            'current_input_year' => $currentInputYear,
            'is_future_planning' => $isFuturePlanning,
        ];

        return Inertia::render('Perencanaan/Dashboard', [
            'total_requests' => (clone $baseQuery)->count(),
            'total_to_verify' => $statusData['pending_perencanaan'],
            'total_verified' => $statusData['disetujui'],
            'total_items' => Item::count(),
            'pending_requisitions' => $pendingRequisitions,
            'status_data' => $statusData,
            'chart_data' => $chartData,
            'active_year' => $activeYear,
        ]);
    }
}
