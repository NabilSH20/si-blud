<?php

use App\Http\Middleware\CheckFiscalYearLock;
use App\Http\Middleware\CheckForcedLogout;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\NormalizeActiveFiscalYear;
use App\Http\Middleware\ProtectHeartbeatSession;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(
            prepend: [
                ProtectHeartbeatSession::class,
            ],
            append: [
                CheckForcedLogout::class,
                NormalizeActiveFiscalYear::class,
                HandleInertiaRequests::class,
                AddLinkHeadersForPreloadedAssets::class,
            ],
        );

        //
        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'fiscal_year_lock' => CheckFiscalYearLock::class,
        ]);

        // User yang sudah login dan membuka halaman guest (login/register)
        // diarahkan ke dashboard role-nya masing-masing.
        $middleware->redirectTo(
            guests: '/login',
            users: fn (Request $request) => $request->user()?->dashboardPath() ?? '/',
        );

    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
