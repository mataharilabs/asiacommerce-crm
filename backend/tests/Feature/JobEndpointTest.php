<?php

use App\Models\ProcessedJob;
use App\Support\QStashSignature;
use Illuminate\Testing\TestResponse;

const SK = 'sk_test_current';

beforeEach(function () {
    config()->set('services.qstash.current_signing_key', SK);
    config()->set('services.qstash.next_signing_key', null);
});

/**
 * POST /api/jobs/{job} with a valid QStash signature over $body.
 */
function postSignedJob(string $job, string $body, string $messageId): TestResponse
{
    $token = QStashSignature::sign(SK, $body);

    return test()->call(
        'POST',
        "/api/jobs/{$job}",
        [], [], [],
        [
            'HTTP_UPSTASH_SIGNATURE' => $token,
            'HTTP_UPSTASH_MESSAGE_ID' => $messageId,
            'CONTENT_TYPE' => 'application/json',
        ],
        $body,
    );
}

it('rejects a job delivery with a missing or invalid signature', function () {
    $this->call('POST', '/api/jobs/sample', [], [], [], ['CONTENT_TYPE' => 'application/json'], '{}')
        ->assertStatus(401);

    test()->call(
        'POST', '/api/jobs/sample', [], [], [],
        ['HTTP_UPSTASH_SIGNATURE' => 'bogus.token.here', 'CONTENT_TYPE' => 'application/json'],
        '{}',
    )->assertStatus(401);
});

it('fails the sample job on the first attempt and succeeds on retry (AC #2)', function () {
    $body = json_encode(['requested_at' => 'now']);
    $messageId = 'msg_ac2_1';

    // First delivery: deliberately fails so QStash will retry.
    postSignedJob('sample', $body, $messageId)->assertStatus(500);

    expect(ProcessedJob::where('idempotency_key', $messageId)->first())
        ->attempts->toBe(1)
        ->status->toBe(ProcessedJob::STATUS_PENDING);

    // Retry of the SAME message: succeeds.
    postSignedJob('sample', $body, $messageId)
        ->assertOk()
        ->assertJsonPath('status', ProcessedJob::STATUS_COMPLETED);

    expect(ProcessedJob::where('idempotency_key', $messageId)->first())
        ->attempts->toBe(2)
        ->status->toBe(ProcessedJob::STATUS_COMPLETED);
});

it('is idempotent: a duplicate delivery of a completed job does not reprocess', function () {
    $body = json_encode(['x' => 1]);
    $messageId = 'msg_dup';

    postSignedJob('sample', $body, $messageId)->assertStatus(500); // attempt 1
    postSignedJob('sample', $body, $messageId)->assertOk();        // attempt 2 -> completed

    // Third delivery of the same message: no further processing.
    postSignedJob('sample', $body, $messageId)
        ->assertOk()
        ->assertJsonPath('status', 'already_processed');

    expect(ProcessedJob::where('idempotency_key', $messageId)->count())->toBe(1)
        ->and(ProcessedJob::where('idempotency_key', $messageId)->first()->attempts)->toBe(2);
});

it('returns 404 for an unknown job', function () {
    postSignedJob('does-not-exist', '{}', 'msg_unknown')->assertStatus(404);
});
