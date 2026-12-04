<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gate for /api/cron/* (AC #4). Vercel Cron sends `Authorization: Bearer <secret>`
 * automatically when CRON_SECRET is set; we also accept an `x-cron-secret` header.
 */
class VerifyCronSecret
{
    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) config('services.cron.secret');

        $provided = $request->bearerToken() ?? $request->header('x-cron-secret');

        if ($secret === '' || ! is_string($provided) || ! hash_equals($secret, $provided)) {
            abort(401, 'Invalid cron secret.');
        }

        return $next($request);
    }
}
