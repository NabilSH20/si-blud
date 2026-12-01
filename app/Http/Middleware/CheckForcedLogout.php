<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckForcedLogout
{
    /**
     * Invalidate and redirect any session terminated by a Super Admin.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $request->session()->has('impersonator_id')) {
            $forcedAt = Cache::get("force_logout_user_{$user->id}");
            $loggedInAt = (int) $request->session()->get('auth_logged_in_at', 0);

            if ($forcedAt && $loggedInAt <= (int) $forcedAt) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                if ($request->expectsJson()) {
                    return response()->json([
                        'message' => 'Sesi Anda telah dihentikan secara paksa oleh Super Admin.',
                        'forced_logout' => true,
                    ], 401);
                }

                if ($request->header('X-Inertia')) {
                    return Inertia::location('/login?forced_logout=1');
                }

                return redirect('/login?forced_logout=1');
            }

            if (! $request->routeIs('session.heartbeat') && ! $request->is('session-heartbeat')) {
                Cache::put(
                    "user_real_activity_{$user->id}",
                    now()->timestamp,
                    now()->addMinutes((int) config('session.lifetime', 120))
                );
            }
        }

        return $next($request);
    }
}
