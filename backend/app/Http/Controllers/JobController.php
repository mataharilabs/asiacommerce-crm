<?php

namespace App\Http\Controllers;

use App\Models\ProcessedJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Entry point for QStash job deliveries (POST /api/jobs/{job}).
 *
 * Idempotency (AC #2): each delivery is keyed on the QStash message id, so a
 * retry of the same message never reprocesses. The `sample` job deliberately
 * fails on its first attempt and succeeds on the retry to prove the pipeline.
 */
class JobController extends Controller
{
    public function handle(Request $request, string $job): JsonResponse
    {
        $key = $request->header('Upstash-Message-Id')
            ?? $request->input('idempotency_key')
            ?? (string) Str::uuid();

        /** @var ProcessedJob $record */
        $record = ProcessedJob::firstOrCreate(
            ['idempotency_key' => $key],
            ['job' => $job, 'attempts' => 0, 'status' => ProcessedJob::STATUS_PENDING, 'payload' => $request->all()],
        );

        // Already done — swallow the duplicate delivery.
        if ($record->status === ProcessedJob::STATUS_COMPLETED) {
            return response()->json(['status' => 'already_processed', 'attempts' => $record->attempts]);
        }

        $record->increment('attempts');
        $record->refresh();

        match ($job) {
            'sample' => $this->runSample($record),
            default => abort(404, "Unknown job [{$job}]."),
        };

        return response()->json([
            'status' => $record->status,
            'attempts' => $record->attempts,
        ]);
    }

    /**
     * Fails once, then succeeds — demonstrates QStash retry + idempotency.
     */
    private function runSample(ProcessedJob $record): void
    {
        if ($record->attempts < 2) {
            // Non-2xx → QStash will retry this exact message.
            throw new RuntimeException('Sample job failing on purpose (attempt 1) to trigger a QStash retry.');
        }

        $record->update([
            'status' => ProcessedJob::STATUS_COMPLETED,
            'completed_at' => now(),
        ]);
    }
}
