<?php

namespace App\Http\Controllers;

use App\Models\ProcessedJob;
use App\Models\WebhookLog;
use App\Services\QStash;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;

/**
 * Secret-gated cron/maintenance tasks (POST/GET /api/cron/{task}).
 * The secret is enforced by VerifyCronSecret middleware (AC #4).
 */
class CronController extends Controller
{
    public function handle(Request $request, string $task, QStash $qstash): JsonResponse
    {
        return match ($task) {
            'ping' => $this->ping(),
            'migrate' => $this->migrate(),
            'enqueue-sample' => $this->enqueueSample($qstash),
            'sample-status' => $this->sampleStatus($request),
            'cleanup-webhook-logs' => $this->cleanupWebhookLogs(),
            default => response()->json(['error' => "Unknown task [{$task}]."], 404),
        };
    }

    private function ping(): JsonResponse
    {
        WebhookLog::create([
            'source' => 'cron:ping',
            'payload' => ['pong' => true],
            'processed_at' => now(),
        ]);

        Log::info('cron:ping', ['at' => now()->toIso8601String()]);

        return response()->json(['status' => 'pong', 'at' => now()->toIso8601String()]);
    }

    /**
     * AC #1 — run migrations through the DIRECT (non-pooled) Neon connection.
     */
    private function migrate(): JsonResponse
    {
        Artisan::call('migrate', ['--database' => 'pgsql_direct', '--force' => true]);

        return response()->json([
            'status' => 'migrated',
            'output' => Artisan::output(),
        ]);
    }

    /**
     * AC #2 — publish the sample job to QStash. Returns the message id so the
     * verification script can poll /api/cron/sample-status.
     */
    private function enqueueSample(QStash $qstash): JsonResponse
    {
        $messageId = $qstash->publish('sample', ['requested_at' => now()->toIso8601String()]);

        return response()->json(['status' => 'enqueued', 'message_id' => $messageId]);
    }

    private function sampleStatus(Request $request): JsonResponse
    {
        $key = (string) $request->query('key');

        $record = ProcessedJob::where('idempotency_key', $key)->first();

        if ($record === null) {
            return response()->json(['status' => 'not_found', 'key' => $key], 404);
        }

        return response()->json([
            'status' => $record->status,
            'attempts' => $record->attempts,
            'completed_at' => $record->completed_at?->toIso8601String(),
        ]);
    }

    /**
     * BRIEF: webhook_logs are kept 14 days then pruned.
     */
    private function cleanupWebhookLogs(): JsonResponse
    {
        $deleted = WebhookLog::where('created_at', '<', now()->subDays(14))->delete();

        return response()->json(['status' => 'cleaned', 'deleted' => $deleted]);
    }
}
