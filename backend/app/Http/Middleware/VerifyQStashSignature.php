<?php

namespace App\Http\Middleware;

use App\Support\QStashSignature;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyQStashSignature
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->header('Upstash-Signature');

        $keys = array_map(
            fn ($key) => is_string($key) ? $key : null,
            [
                config('services.qstash.current_signing_key'),
                config('services.qstash.next_signing_key'),
            ],
        );

        if (! is_string($token) || ! QStashSignature::verify($token, $request->getContent(), $keys)) {
            abort(401, 'Invalid QStash signature.');
        }

        return $next($request);
    }
}
