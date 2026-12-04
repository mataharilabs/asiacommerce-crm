<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Thin client for publishing jobs to Upstash QStash. QStash then delivers each
 * job as a signed HTTP POST to /api/jobs/{job} and retries automatically on any
 * non-2xx response.
 */
class QStash
{
    /**
     * Publish a job. Returns the QStash message id.
     *
     * @param  array<string, mixed>  $payload
     */
    public function publish(string $job, array $payload = [], int $retries = 3): string
    {
        $base = rtrim((string) config('services.qstash.url'), '/');
        $callback = rtrim((string) config('services.qstash.callback_url'), '/');
        $token = (string) config('services.qstash.token');

        $destination = "{$callback}/api/jobs/{$job}";

        $response = Http::withToken($token)
            ->withHeaders([
                'Content-Type' => 'application/json',
                'Upstash-Retries' => (string) $retries,
            ])
            ->withBody((string) json_encode($payload), 'application/json')
            ->post("{$base}/v2/publish/{$destination}");

        if (! $response->successful()) {
            throw new RuntimeException("QStash publish failed: {$response->status()} {$response->body()}");
        }

        return (string) ($response->json('messageId') ?? '');
    }
}
