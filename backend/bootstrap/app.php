<?php

use App\Http\Middleware\VerifyCronSecret;
use App\Http\Middleware\VerifyQStashSignature;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // SPA cookie auth: send stateful requests through the session/CSRF stack.
        $middleware->statefulApi();

        $middleware->alias([
            'cron.secret' => VerifyCronSecret::class,
            'qstash.signature' => VerifyQStashSignature::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Always render API/JSON responses for unauthenticated requests.
        $exceptions->shouldRenderJsonWhen(
            fn ($request) => $request->is('api/*') || $request->expectsJson()
        );
    })->create();
