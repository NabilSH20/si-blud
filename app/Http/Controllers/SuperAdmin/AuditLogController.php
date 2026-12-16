<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Services\AuditLogService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    /**
     * Display a listing of system audit logs and active user sessions.
     */
    public function index(Request $request): Response
    {
        $query = ActivityLog::with([
            'user:id,name,email,role,nip',
            'impersonator:id,name,email',
        ]);

        if ($request->filled('module') && $request->module !== 'ALL') {
            $query->where('module', $request->module);
        }

        if ($request->filled('action') && $request->action !== 'ALL') {
            $query->where('action', $request->action);
        }

        if ($request->filled('user_id') && $request->user_id !== 'ALL') {
            $query->where('user_id', $request->user_id);
        }

        if ($request->filled('role') && $request->role !== 'ALL') {
            $role = $request->role;
            $query->whereHas('user', fn ($u) => $u->where('role', $role));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->date_from);
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->date_to);
        }

        if ($request->filled('q')) {
            $q = $request->q;
            $query->where(function ($sub) use ($q) {
                $sub->where('description', 'like', "%{$q}%")
                    ->orWhere('action', 'like', "%{$q}%")
                    ->orWhere('ip_address', 'like', "%{$q}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$q}%")->orWhere('nip', 'like', "%{$q}%"));
            });
        }

        $logs = $query->latest('created_at')->paginate(20)->withQueryString();

        $modules = ActivityLog::select('module')->distinct()->orderBy('module')->pluck('module');
        $actions = ActivityLog::select('action')->distinct()->orderBy('action')->pluck('action');
        $users = User::select('id', 'name', 'role')->orderBy('name')->get();

        return Inertia::render('SuperAdmin/AuditLogs/Index', [
            'logs' => $logs,
            'filters' => $request->only(['module', 'action', 'user_id', 'role', 'date_from', 'date_to', 'q']),
            'available_modules' => $modules,
            'available_actions' => $actions,
            'available_roles' => ['super_admin', 'admin', 'perencanaan', 'keuangan', 'divisi'],
            'users' => $users,
            'active_sessions' => $this->getActiveSessions($request),
        ]);
    }

    /**
     * Forcefully terminate all active sessions for the given user.
     */
    public function forceLogout(Request $request, User $user): RedirectResponse
    {
        abort_unless(Auth::user()?->isSuperAdmin(), 403, 'Akses ditolak.');

        if ($user->id === Auth::id()) {
            return back()->with('error', 'Anda tidak dapat mengeluarkan paksa akun Anda sendiri yang sedang aktif.');
        }

        $deletedSessions = 0;
        if (Schema::hasTable('sessions')) {
            $deletedSessions = DB::table('sessions')
                ->where('user_id', $user->id)
                ->delete();
        }

        // Kosongkan remember_token agar cookie Remember Me tidak me-relogin otomatis.
        $user->forceFill(['remember_token' => null])->save();

        // Tandai timestamp force logout di cache untuk menegakkan invalidasi pada request berikutnya.
        Cache::put("force_logout_user_{$user->id}", now()->timestamp, now()->addHours(24));
        Cache::forget("user_real_activity_{$user->id}");

        AuditLogService::log(
            'AUTH',
            'FORCE_LOGOUT',
            "Super Admin menghentikan paksa sesi login pengguna: {$user->name} ({$user->role})",
            null,
            [
                'target_user_id' => $user->id,
                'target_user_name' => $user->name,
                'target_role' => $user->role,
                'sessions_terminated' => $deletedSessions,
            ]
        );

        return back()->with('success', "Sesi pengguna {$user->name} ({$user->role}) telah dihentikan secara paksa.");
    }

    /**
     * Load active database sessions joined with user metadata.
     *
     * @return array<int, array<string, mixed>>
     */
    private function getActiveSessions(Request $request): array
    {
        if (! Schema::hasTable('sessions')) {
            return [];
        }

        $lifetimeMinutes = (int) config('session.lifetime', 120);
        $cutoffTimestamp = now()->subMinutes($lifetimeMinutes)->timestamp;
        $currentSessionId = $request->session()->getId();

        $rows = DB::table('sessions')
            ->join('users', 'sessions.user_id', '=', 'users.id')
            ->whereNotNull('sessions.user_id')
            ->where('sessions.last_activity', '>=', $cutoffTimestamp)
            ->orderByDesc('sessions.last_activity')
            ->get([
                'sessions.id as session_id',
                'sessions.user_id',
                'sessions.ip_address',
                'sessions.user_agent',
                'sessions.payload',
                'sessions.last_activity',
                'users.name as user_name',
                'users.nip as user_nip',
                'users.role as user_role',
                'users.email as user_email',
                'users.is_active as user_is_active',
            ]);

        return $rows
            ->reject(function ($row) {
                $payload = AuditLogService::decodeSessionPayload($row->payload ?? null);

                return ! empty($payload['impersonator_id']);
            })
            ->groupBy('user_id')
            ->map(function ($userSessions) use ($currentSessionId) {
                $latest = $userSessions->first();
                $realTs = (int) (Cache::get("user_real_activity_{$latest->user_id}") ?? $latest->last_activity);
                $lastTs = $realTs;

                return [
                    'user_id' => (int) $latest->user_id,
                    'user_name' => $latest->user_name,
                    'user_nip' => $latest->user_nip,
                    'user_role' => $latest->user_role,
                    'user_email' => $latest->user_email,
                    'user_is_active' => (bool) $latest->user_is_active,
                    'ip_address' => $latest->ip_address,
                    'user_agent' => $latest->user_agent,
                    'session_count' => $userSessions->count(),
                    'last_activity_ts' => $lastTs,
                    'last_activity_at' => Carbon::createFromTimestamp($lastTs)->toIso8601String(),
                    'is_recent_online' => $lastTs >= now()->subMinutes(5)->timestamp,
                    'is_current_session' => $userSessions->contains('session_id', $currentSessionId),
                ];
            })
            ->values()
            ->all();
    }
}
