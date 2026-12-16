<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ProtectHeartbeatSession
{
    /**
     * Prevent a stale /session-heartbeat 401 response from overwriting the browser's
     * valid session cookie (e.g. during concurrent impersonation or login transitions).
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->is('session-heartbeat') && $response->getStatusCode() === 401) {
            $sessionCookieName = (string) config('session.cookie');
            $keptCookies = array_filter(
                $response->headers->getCookies(),
                fn ($cookie) => $cookie->getName() !== $sessionCookieName
            );

            $response->headers->remove('Set-Cookie');
            foreach ($keptCookies as $cookie) {
                $response->headers->setCookie($cookie);
            }
        }

        return $response;
    }
}
