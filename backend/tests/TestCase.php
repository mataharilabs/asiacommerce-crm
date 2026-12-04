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
        // Use a domain that is guaranteed to be in sanctum.stateful (app.url is
        // not necessarily listed there, e.g. localhost:8000 in CI).
        $stateful = config('sanctum.stateful');
        $domain = is_array($stateful) && count($stateful) > 0 ? $stateful[0] : 'localhost';

        $this->withHeader('Origin', 'http://'.$domain);
    }
}
