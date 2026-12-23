<?php

namespace App\Http\Middleware;

use App\Models\FiscalYear;
use App\Models\Requisition;
use App\Models\RevenueTarget;
use App\Models\SystemSetting;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $activeYear = (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });

        $activeFiscalYear = class_exists(FiscalYear::class)
            ? FiscalYear::where('year', $activeYear)->first()
            : null;

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
                'impersonator' => session()->has('impersonator_id')
                    ? User::select('id', 'name', 'email', 'role')->find(session('impersonator_id'))
                    : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
            ],
            'active_year' => $activeYear,
            'is_active_year_locked' => $activeFiscalYear?->is_locked ?? false,
            'available_fiscal_years' => fn () => $this->resolveAvailableFiscalYears(),
            'notifications' => fn () => $this->resolveRoleNotifications($request->user(), $activeYear, (bool) ($activeFiscalYear?->is_locked ?? false)),
            'system_settings' => fn () => class_exists(SystemSetting::class)
                ? SystemSetting::getAllKeyValues()
                : [],
        ];
    }

    /**
     * @return list<array{year: int, name: string, is_default: bool, is_locked: bool}>
     */
    private function resolveAvailableFiscalYears(): array
    {
        try {
            if (! class_exists(FiscalYear::class)) {
                return [];
            }

            return FiscalYear::getActiveYears()
                ->map(fn (FiscalYear $fy): array => [
                    'year' => (int) $fy->year,
                    'name' => (string) ($fy->name ?: "TA {$fy->year}"),
                    'is_default' => (bool) $fy->is_default,
                    'is_locked' => (bool) $fy->is_locked,
                ])
                ->values()
                ->all();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * @return list<array{id: string, tone: string, title: string, description: string, href: ?string}>
     */
    private function resolveRoleNotifications(?User $user, int $activeYear, bool $isYearLocked): array
    {
        if (! $user) {
            return [];
        }

        $items = [];

        try {
            if ($isYearLocked) {
                $href = match ($user->role) {
                    'super_admin' => route('superadmin.fiscal-years.index'),
                    'admin' => route('fiscal-years.index'),
                    default => null,
                };
                $items[] = [
                    'id' => "year-locked-{$activeYear}",
                    'tone' => 'rose',
                    'title' => "Tahun Anggaran {$activeYear} Terkunci",
                    'description' => 'Mode Tutup Buku aktif. Perubahan data transaksi diblokir sampai kunci dibuka.',
                    'href' => $href,
                ];
            }

            $yearFilter = function ($query) use ($activeYear): void {
                $query->where('budget_year', $activeYear)
                    ->orWhere(function ($subQuery) use ($activeYear): void {
                        $subQuery->whereNull('budget_year')->where('fiscal_year', $activeYear);
                    });
            };

            if ($user->role === 'perencanaan') {
                $pendingCount = Requisition::where($yearFilter)
                    ->where('status', Requisition::STATUS_PENDING_PERENCANAAN)
                    ->count();
                if ($pendingCount > 0) {
                    $items[] = [
                        'id' => 'perencanaan-pending',
                        'tone' => 'amber',
                        'title' => "{$pendingCount} Usulan Menunggu Telaah",
                        'description' => "Periksa dan verifikasi kelayakan usulan belanja TA {$activeYear}.",
                        'href' => route('perencanaan.requisitions.index', ['status' => 'Pending_Perencanaan']),
                    ];
                }
            } elseif ($user->role === 'divisi') {
                $scopeQuery = Requisition::where($yearFilter);
                if ($user->unit_id) {
                    $scopeQuery->where('unit_id', $user->unit_id);
                } elseif ($user->division_id) {
                    $scopeQuery->where('division_id', $user->division_id);
                } else {
                    $scopeQuery->where('user_id', $user->id);
                }

                $revisionCount = (clone $scopeQuery)->where('status', Requisition::STATUS_DITOLAK)->count();
                if ($revisionCount > 0) {
                    $items[] = [
                        'id' => 'divisi-revision',
                        'tone' => 'rose',
                        'title' => "{$revisionCount} Usulan Perlu Revisi",
                        'description' => 'Terdapat catatan evaluasi dari Bagian Perencanaan yang perlu diperbaiki.',
                        'href' => route('requisitions.index', ['status' => 'Ditolak']),
                    ];
                }

                $pendingCount = (clone $scopeQuery)->where('status', Requisition::STATUS_PENDING_PERENCANAAN)->count();
                if ($pendingCount > 0) {
                    $items[] = [
                        'id' => 'divisi-pending',
                        'tone' => 'amber',
                        'title' => "{$pendingCount} Usulan Menunggu Telaah",
                        'description' => "Berkas TA {$activeYear} sedang diproses oleh Bagian Perencanaan.",
                        'href' => route('requisitions.index', ['status' => 'Pending_Perencanaan']),
                    ];
                }
            } elseif ($user->role === 'keuangan') {
                $hasTargets = RevenueTarget::where('fiscal_year', $activeYear)->exists();
                if (! $hasTargets) {
                    $items[] = [
                        'id' => 'keuangan-no-target',
                        'tone' => 'amber',
                        'title' => "Target Pendapatan TA {$activeYear} Belum Diatur",
                        'description' => 'Tetapkan target pendapatan sebagai acuan tunggal penyusunan RBA.',
                        'href' => route('revenues.index'),
                    ];
                }
            } elseif (in_array($user->role, ['super_admin', 'admin'], true)) {
                $pendingCount = Requisition::where($yearFilter)
                    ->where('status', Requisition::STATUS_PENDING_PERENCANAAN)
                    ->count();
                if ($pendingCount > 0) {
                    $items[] = [
                        'id' => 'mgmt-pending',
                        'tone' => 'amber',
                        'title' => "{$pendingCount} Usulan Menunggu Telaah",
                        'description' => "Antrean aktif TA {$activeYear} di Bagian Perencanaan.",
                        'href' => $user->role === 'super_admin'
                            ? route('superadmin.monitoring.requisitions', ['status' => 'Pending_Perencanaan'])
                            : route('admin.dashboard'),
                    ];
                }

                $inactiveUsers = User::where('is_active', false)->count();
                if ($inactiveUsers > 0) {
                    $items[] = [
                        'id' => 'mgmt-inactive-users',
                        'tone' => 'slate',
                        'title' => "{$inactiveUsers} Akun Pegawai Nonaktif",
                        'description' => 'Tinjau status akses pegawai pada menu manajemen pengguna.',
                        'href' => $user->role === 'super_admin'
                            ? route('superadmin.users.index')
                            : route('users.index'),
                    ];
                }
            }
        } catch (\Throwable) {
            return [];
        }

        return $items;
    }
}
