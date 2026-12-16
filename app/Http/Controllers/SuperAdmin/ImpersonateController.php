<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ImpersonateController extends Controller
{
    /**
     * Start impersonating a target user.
     */
    public function start(Request $request, User $user): RedirectResponse
    {
        if ($user->isSuperAdmin()) {
            return back()->with('error', 'Tidak dapat meng-impersonate sesama Super Admin.');
        }

        if ($user->id === Auth::id()) {
            return back()->with('error', 'Anda sudah login sebagai akun ini.');
        }

        if ($user->is_active === false) {
            return back()->with('error', 'Tidak dapat meng-impersonate akun yang sedang dinonaktifkan.');
        }

        // Simpan ID asli super admin di session sebelum mencatat audit log
        $impersonatorId = Auth::id();
        $request->session()->put('impersonator_id', $impersonatorId);

        AuditLogService::log(
            'AUTH',
            'IMPERSONATE_START',
            "Super Admin memulai mode troubleshooting atas nama staf: {$user->name} ({$user->role})",
            null,
            ['target_user_id' => $user->id, 'target_user_name' => $user->name, 'target_role' => $user->role],
            $user->id
        );

        Auth::login($user);
        $request->session()->put('auth_logged_in_at', now()->timestamp);
        $this->purgeImpersonationSessions($impersonatorId, $request->session()->getId());

        return redirect($user->dashboardPath())
            ->with('success', "Mode Troubleshooting Aktif: Anda sedang melihat tampilan sebagai {$user->name}.");
    }

    /**
     * Stop impersonating and return to Super Admin.
     */
    public function stop(Request $request): RedirectResponse
    {
        $impersonatedSessionId = $request->session()->getId();
        $impersonatorId = $request->session()->get('impersonator_id');

        if (! $impersonatorId) {
            return redirect('/');
        }

        $impersonator = User::find($impersonatorId);

        if (! $impersonator || $impersonator->is_active === false || ! $impersonator->isSuperAdmin()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect('/login')->withErrors([
                'email' => 'Sesi Super Admin asal tidak valid atau sudah dinonaktifkan.',
            ]);
        }

        Auth::login($impersonator);
        $request->session()->put('auth_logged_in_at', now()->timestamp);
        $request->session()->forget('impersonator_id');
        $this->purgeImpersonationSessions($impersonator->id, $request->session()->getId(), $impersonatedSessionId);

        AuditLogService::log(
            'AUTH',
            'IMPERSONATE_STOP',
            'Super Admin mengakhiri mode troubleshooting dan kembali ke sesi utama'
        );

        return redirect()->route('superadmin.users.index')
            ->with('success', 'Kembali ke sesi Super Admin.');
    }

    /**
     * Remove stale troubleshooting sessions belonging to the impersonator so
     * they never linger in the database or appear in Audit Log active sessions.
     */
    private function purgeImpersonationSessions(int $impersonatorId, ?string $exceptSessionId = null, ?string $extraSessionId = null): void
    {
        if (! Schema::hasTable('sessions')) {
            return;
        }

        if ($extraSessionId && $extraSessionId !== $exceptSessionId) {
            DB::table('sessions')->where('id', $extraSessionId)->delete();
        }

        $rows = DB::table('sessions')
            ->whereNotNull('user_id')
            ->get(['id', 'payload']);

        $staleIds = [];
        foreach ($rows as $row) {
            if ($exceptSessionId && $row->id === $exceptSessionId) {
                continue;
            }

            $payload = AuditLogService::decodeSessionPayload($row->payload ?? null);
            if ((int) ($payload['impersonator_id'] ?? 0) === $impersonatorId) {
                $staleIds[] = $row->id;
            }
        }

        if ($staleIds !== []) {
            DB::table('sessions')->whereIn('id', $staleIds)->delete();
        }
    }
}
