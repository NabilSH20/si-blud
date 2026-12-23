<?php

namespace App\Http\Controllers\Keuangan;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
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
                'fill' => '#0D9488',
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
                    'total' => $initial,
                    'terpakai' => $spent,
                    'sisa' => $remaining,
                ];
            });

        // Monthly Revenue vs Approved Expense Trend
        $months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        $monthlyRevenue = array_fill_keys($months, 0.0);
        $monthlyExpense = array_fill_keys($months, 0.0);

        $revenues = Revenue::whereYear('date', $activeYear)->get();
        foreach ($revenues as $rev) {
            $monthIndex = (int) $rev->date->format('n') - 1;
            if ($monthIndex >= 0 && $monthIndex < 12) {
                $monthlyRevenue[$months[$monthIndex]] += (float) $rev->amount;
            }
        }

        $approvedDetails = RequisitionDetail::with('requisition:id,submission_date,created_at')
            ->whereHas('requisition', function ($q) use ($activeYear) {
                $q->where('status', Requisition::STATUS_DISETUJUI)
                    ->where(function ($sq) use ($activeYear) {
                        $sq->where('budget_year', $activeYear)
                            ->orWhere(function ($ssq) use ($activeYear) {
                                $ssq->whereNull('budget_year')->where('fiscal_year', $activeYear);
                            });
                    });
            })
            ->get(['id', 'requisition_id', 'subtotal']);

        foreach ($approvedDetails as $detail) {
            $refDate = $detail->requisition?->submission_date ?? $detail->requisition?->created_at;
            if ($refDate) {
                $monthIndex = (int) $refDate->format('n') - 1;
                if ($monthIndex >= 0 && $monthIndex < 12) {
                    $monthlyExpense[$months[$monthIndex]] += (float) $detail->subtotal;
                }
            }
        }

        $revenueTrend = [];
        foreach ($months as $m) {
            $revenueTrend[] = [
                'name' => $m,
                'pendapatan' => $monthlyRevenue[$m],
                'belanja' => $monthlyExpense[$m],
            ];
        }

        $recentRevenues = Revenue::whereYear('date', $activeYear)
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->take(6)
            ->get([
                'id',
                'revenue_number',
                'date',
                'source',
                'amount',
                'description',
            ])
            ->map(fn (Revenue $rev): array => [
                'id' => $rev->id,
                'revenue_number' => $rev->revenue_number,
                'date' => $rev->date?->toDateString(),
                'source' => $rev->source,
                'category' => Revenue::resolveCategory($rev->source),
                'amount' => (float) $rev->amount,
                'description' => $rev->description,
            ]);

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
            'recent_revenues' => $recentRevenues,
            'total_spent' => $totalSpent,
            'active_year' => $activeYear,
            'current_input_year' => $currentInputYear,
            'ongoing_year_revenue' => $ongoingYearRevenue,
            'is_future_planning' => $isFuturePlanning,
        ]);
    }
}
