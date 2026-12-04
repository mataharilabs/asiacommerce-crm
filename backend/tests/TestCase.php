<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // In production the SPA sends its Origin, so Sanctum's stateful
        // middleware starts a cookie session (needed by /api/login, /api/logout,
        // broadcasting auth). Mirror that here; without an Origin header the
        // request is treated as a tokenless API call and no session is started.
        $this->withHeader('Origin', (string) config('app.url'));
    }
}
