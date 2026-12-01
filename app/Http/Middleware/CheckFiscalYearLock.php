<?php

namespace App\Http\Middleware;

use App\Models\FiscalYear;
use App\Services\AuditLogService;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckFiscalYearLock
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Lewatkan method read-only
        if (in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'])) {
            return $next($request);
        }

        $activeYear = (int) session('active_year', function () {
            return FiscalYear::getDefaultYear();
        });

        if ($blockedResponse = self::guardYear($request, $activeYear)) {
            return $blockedResponse;
        }

        return $next($request);
    }

    /**
     * Guard a specific target fiscal year against locked-year mutations.
     */
    public static function guardYear(Request $request, int $year): ?RedirectResponse
    {
        $fiscalYear = FiscalYear::where('year', $year)->first();

        if ($fiscalYear && $fiscalYear->is_locked) {
            // Izinkan jika Super Admin dengan alasan darurat
            if ($request->user()?->isSuperAdmin() && $request->filled('emergency_reason')) {
                if ($request->attributes->get('fiscal_year_override_logged') !== $year) {
                    AuditLogService::log(
                        'FISCAL_YEAR',
                        'EMERGENCY_OVERRIDE',
                        "Super Admin melakukan tindakan darurat pada tahun anggaran terkunci ({$year}): ".$request->input('emergency_reason'),
                        null,
                        $request->except(['password', 'password_confirmation', '_token'])
                    );
                    $request->attributes->set('fiscal_year_override_logged', $year);
                }

                return null;
            }

            if ($request->expectsJson() || $request->header('X-Inertia')) {
                return back()->with('error', "Tahun Anggaran {$year} telah DITUTUP (Terkunci). Transaksi dan usulan baru tidak diizinkan.");
            }

            abort(403, "Tahun Anggaran {$year} telah DITUTUP (Terkunci).");
        }

        return null;
    }
}
