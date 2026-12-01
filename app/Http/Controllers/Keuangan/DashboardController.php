<?php

namespace App\Http\Controllers\Keuangan;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\Revenue;
use App\Services\BludFinancialService;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the Keuangan dashboard.
     */
    public function index(): Response
    {
        $activeYear = (int) (session('active_year') ?? FiscalYear::getDefaultYear() ?? date('Y'));

        $allBudgets = Budget::where('period_year', $activeYear)->get();
        $rootBudgets = RbaAccount::filterRootAccounts($allBudgets);

        $totalInitial = (float) $rootBudgets->sum('total_budget');
        $totalRemaining = (float) $rootBudgets->sum('remaining_budget');

        $realization = app(BludFinancialService::class)->getRealizationSummary($activeYear);
        $totalSpent = $realization['total_expense'];
        $totalRevenue = $realization['total_revenue'];

        $budgetChartData = [
            [
                'name' => 'Realisasi Belanja (Terpakai)',
                'value' => $totalSpent,
                'fill' => '#f59e0b',
            ],
            [
                'name' => 'Sisa Pagu Tersedia',
                'value' => max(0, $totalInitial - $totalSpent),
                'fill' => '#059669',
            ],
        ];

        // Top 5 leaf (non-header) DPA budgets breakdown
        $parentCodes = $allBudgets->pluck('parent_code')->filter()->unique();
        $leafBudgets = $allBudgets->reject(
            fn ($b) => (bool) ($b->is_header ?? false) || $parentCodes->contains($b->account_code)
        );
        if ($leafBudgets->isEmpty()) {
            $leafBudgets = $rootBudgets;
        }

        $topBudgets = $leafBudgets
            ->sortByDesc('total_budget')
            ->take(5)
            ->values()
            ->map(function ($b) {
                $initial = (float) $b->total_budget;
                $remaining = (float) $b->remaining_budget;
                $spent = max(0, $initial - $remaining);

                return [
                    'name' => strlen($b->account_name) > 20 ? substr($b->account_name, 0, 18).'...' : $b->account_name,
                    'full_name' => $b->account_name,
                    'terpakai' => $spent,
                    'sisa' => $remaining,
                ];
            });

        // Monthly Revenue Trend
        $months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        $monthlyData = array_fill_keys($months, 0);
        $revenues = Revenue::whereYear('date', $activeYear)->get();
        foreach ($revenues as $rev) {
            // $rev->date is cast to Carbon
            $monthIndex = (int) $rev->date->format('n') - 1;
            $monthlyData[$months[$monthIndex]] += (float) $rev->amount;
        }

        $revenueTrend = [];
        foreach ($monthlyData as $m => $val) {
            $revenueTrend[] = [
                'name' => $m,
                'pendapatan' => $val,
            ];
        }

        $currentInputYear = (int) date('Y');
        $ongoingYearRevenue = (float) Revenue::whereYear('date', $currentInputYear)->sum('amount');
        $isFuturePlanning = $activeYear > $currentInputYear;

        return Inertia::render('Keuangan/Dashboard', [
            'total_budgets' => $allBudgets->count(),
            'total_budget_remaining' => $totalRemaining,
            'total_revenue' => $totalRevenue,
            'budget_chart_data' => $budgetChartData,
            'top_budgets' => $topBudgets,
            'revenue_trend' => $revenueTrend,
            'total_spent' => $totalSpent,
            'active_year' => $activeYear,
            'current_input_year' => $currentInputYear,
            'ongoing_year_revenue' => $ongoingYearRevenue,
            'is_future_planning' => $isFuturePlanning,
        ]);
    }
}
