<?php

namespace App\Http\Controllers\Divisi;

use App\Http\Controllers\Controller;
use App\Models\FiscalYear;
use App\Models\Requisition;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Display the Divisi dashboard.
     */
    public function index(): Response
    {
        /** @var User $user */
        $user = Auth::user();
        $user->load(['division', 'unit']);
        $userId = $user->id;
        $activeYear = (int) session('active_year', function () {
            return FiscalYear::getDefaultYear() ?? date('Y');
        });

        $baseQuery = Requisition::query();

        // Isolasi data pengajuan per unit kerja staf yang login (selaras dengan RequisitionController)
        if ($user->unit_id) {
            $baseQuery->where('unit_id', $user->unit_id);
        } elseif ($user->division_id) {
            $baseQuery->where('division_id', $user->division_id);
        } else {
            $baseQuery->where('user_id', $userId);
        }

        $baseQuery->where(function ($q) use ($activeYear) {
            $q->where('budget_year', $activeYear)
                ->orWhere(function ($sq) use ($activeYear) {
                    $sq->whereNull('budget_year')->where('fiscal_year', $activeYear);
                });
        });

        $allRequisitions = (clone $baseQuery)->get([
            'id',
            'status',
            'jenis_belanja',
            'submission_date',
            'created_at',
            'total_estimated',
            'total_approved',
        ]);

        $recentRequisitions = (clone $baseQuery)
            ->with(['rbaAccount', 'division', 'unit'])
            ->latest('id')
            ->take(5)
            ->get();

        $totalRequests = $allRequisitions->count();
        $totalEstimated = (float) $allRequisitions->sum('total_estimated');
        $totalApproved = (float) $allRequisitions
            ->where('status', Requisition::STATUS_DISETUJUI)
            ->sum('total_approved');

        // Monthly submission trend (Jan - Des)
        $months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
        $monthlyBuckets = [];
        foreach ($months as $label) {
            $monthlyBuckets[] = [
                'name' => $label,
                'diajukan' => 0.0,
                'disetujui' => 0.0,
                'count' => 0,
            ];
        }

        foreach ($allRequisitions as $req) {
            $refDate = $req->submission_date ?? $req->created_at;
            if ($refDate) {
                $idx = (int) $refDate->format('n') - 1;
                if ($idx >= 0 && $idx < 12) {
                    $monthlyBuckets[$idx]['diajukan'] += (float) $req->total_estimated;
                    $monthlyBuckets[$idx]['count'] += 1;
                    if ($req->status === Requisition::STATUS_DISETUJUI) {
                        $monthlyBuckets[$idx]['disetujui'] += (float) $req->total_approved;
                    }
                }
            }
        }

        // Jenis belanja breakdown (Operasi / Modal / Campuran)
        $jenisLabels = ['Operasi', 'Modal', 'Campuran'];
        $jenisBreakdown = [];
        foreach ($jenisLabels as $jenis) {
            $subset = $allRequisitions->filter(
                fn ($req) => ($req->jenis_belanja ?: 'Operasi') === $jenis
            );
            $cnt = $subset->count();
            $amt = (float) $subset->sum(
                fn ($req) => $req->status === Requisition::STATUS_DISETUJUI
                    ? (float) $req->total_approved
                    : (float) $req->total_estimated
            );
            $jenisBreakdown[] = [
                'name' => $jenis,
                'count' => $cnt,
                'amount' => $amt,
                'percentage' => $totalRequests > 0 ? round(($cnt / $totalRequests) * 100, 1) : 0,
            ];
        }

        return Inertia::render('Divisi/Dashboard', [
            'total_requests' => $totalRequests,
            'pending_requests' => $allRequisitions->where('status', Requisition::STATUS_PENDING_PERENCANAAN)->count(),
            'approved_requests' => $allRequisitions->where('status', Requisition::STATUS_DISETUJUI)->count(),
            'rejected_requests' => $allRequisitions->where('status', Requisition::STATUS_DITOLAK)->count(),
            'total_estimated' => $totalEstimated,
            'total_approved' => $totalApproved,
            'recent_requisitions' => $recentRequisitions,
            'monthly_submissions' => $monthlyBuckets,
            'jenis_breakdown' => $jenisBreakdown,
            'active_year' => $activeYear,
            'user_division' => $user->division,
            'user_unit' => $user->unit,
        ]);
    }
}
