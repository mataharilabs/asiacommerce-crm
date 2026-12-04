<?php

use App\Models\WebhookLog;

const CRON_SK = 'cron_secret_test';

beforeEach(function () {
    config()->set('services.cron.secret', CRON_SK);
});

it('rejects a cron call with no secret (AC #4)', function () {
    $this->getJson('/api/cron/ping')->assertStatus(401);
});

it('rejects a cron call with the wrong secret', function () {
    $this->withHeaders(['Authorization' => 'Bearer wrong'])
        ->getJson('/api/cron/ping')
        ->assertStatus(401);
});

it('accepts a cron call with a Bearer secret and records the ping', function () {
    $this->withHeaders(['Authorization' => 'Bearer '.CRON_SK])
        ->getJson('/api/cron/ping')
        ->assertOk()
        ->assertJsonPath('status', 'pong');

    expect(WebhookLog::where('source', 'cron:ping')->count())->toBe(1);
});

it('accepts a cron call with the x-cron-secret header', function () {
    $this->withHeaders(['x-cron-secret' => CRON_SK])
        ->getJson('/api/cron/ping')
        ->assertOk()
        ->assertJsonPath('status', 'pong');
});

it('returns 404 for an unknown task (but still requires the secret)', function () {
    $this->getJson('/api/cron/nope')->assertStatus(401);

    $this->withHeaders(['Authorization' => 'Bearer '.CRON_SK])
        ->getJson('/api/cron/nope')
        ->assertStatus(404);
});

it('reports not_found for an unknown sample-status key', function () {
    $this->withHeaders(['Authorization' => 'Bearer '.CRON_SK])
        ->getJson('/api/cron/sample-status?key=missing')
        ->assertStatus(404)
        ->assertJsonPath('status', 'not_found');
});
