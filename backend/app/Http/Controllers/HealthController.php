<?php

namespace App\Http\Controllers;

use App\Models\WebhookLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * AC #1 — proves the app can READ and WRITE Neon through the pooled connection.
 * Writes a throwaway row, reads it back, deletes it, and reports the server
 * version plus which connection served the request.
 */
class HealthController extends Controller
{
    public function show(): JsonResponse
    {
        $started = microtime(true);

        $connection = config('database.default');

        try {
            $row = DB::connection($connection)->selectOne('select version() as version');
            $version = is_object($row) && isset($row->version) ? (string) $row->version : null;

            // Write + read-back + cleanup to exercise a real round-trip.
            $log = WebhookLog::create([
                'source' => 'health-check',
                'payload' => ['at' => now()->toIso8601String()],
                'processed_at' => now(),
            ]);
            $exists = WebhookLog::whereKey($log->getKey())->exists();
            $log->delete();

            return response()->json([
                'status' => 'ok',
                'connection' => $connection,
                'read_write' => $exists,
                'db_version' => $version,
                'users' => DB::table('users')->count(),
                'teams' => DB::table('teams')->count(),
                'latency_ms' => round((microtime(true) - $started) * 1000, 1),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'status' => 'error',
                'connection' => $connection,
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}
