<?php

// NOTE: On Vercel the config is cached (APP_CONFIG_CACHE=/tmp/...), so env() only
// works inside config files. Every integration secret is surfaced here and read
// elsewhere via config(), never env() directly.

return [

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Upstash QStash — job queue over HTTP.
    'qstash' => [
        'url' => env('QSTASH_URL', 'https://qstash.upstash.io'),
        'token' => env('QSTASH_TOKEN'),
        'current_signing_key' => env('QSTASH_CURRENT_SIGNING_KEY'),
        'next_signing_key' => env('QSTASH_NEXT_SIGNING_KEY'),
        // Public base URL QStash calls back to (the deployment URL).
        'callback_url' => env('JOBS_CALLBACK_URL', env('APP_URL')),
    ],

    // Vercel Cron shared secret.
    'cron' => [
        'secret' => env('CRON_SECRET'),
    ],

    // Claude API (used from Fase 1b).
    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
        'model' => env('AI_MODEL', 'claude-opus-4-8'),
    ],

];
