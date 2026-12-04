<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\CronController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\SystemCheckController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public
|--------------------------------------------------------------------------
*/

// AC #1 — proves Neon read + write through the pooled connection.
Route::get('/health', [HealthController::class, 'show']);

Route::post('/login', [AuthController::class, 'login'])->middleware('guest');

/*
|--------------------------------------------------------------------------
| QStash jobs — signature-verified, idempotent (AC #2)
|--------------------------------------------------------------------------
| Each job is an HTTP POST from QStash to /api/jobs/{job}.
*/
Route::post('/jobs/{job}', [JobController::class, 'handle'])
    ->middleware('qstash.signature');

/*
|--------------------------------------------------------------------------
| Cron — secret-verified (AC #4)
|--------------------------------------------------------------------------
| Vercel Cron issues GET requests with an Authorization: Bearer <secret>.
*/
Route::match(['get', 'post'], '/cron/{task}', [CronController::class, 'handle'])
    ->middleware('cron.secret');

/*
|--------------------------------------------------------------------------
| Authenticated (Sanctum SPA cookie)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // AC #3 — broadcast a ping the SPA receives over Pusher.
    Route::post('/system-check/ping', [SystemCheckController::class, 'ping']);
});
