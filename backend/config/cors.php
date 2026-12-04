<?php

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie', 'broadcasting/auth', 'login', 'logout'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_filter([
        env('FRONTEND_URL', 'http://localhost:5173'),
        env('APP_URL'),
    ]),

    'allowed_origins_patterns' => array_filter([
        // Allow Vercel preview deployments of this project.
        env('VERCEL_PREVIEW_ORIGIN_PATTERN', '#^https://[a-z0-9-]+\.vercel\.app$#'),
    ]),

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Required for SPA cookie auth.
    'supports_credentials' => true,

];
