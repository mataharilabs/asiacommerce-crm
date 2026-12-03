<?php

use Illuminate\Support\Facades\Route;

// The SPA is served as static files by Vercel; the API lives under /api.
// This route only answers the root when hitting the backend directly.
Route::get('/', fn () => response()->json([
    'app' => config('app.name'),
    'status' => 'ok',
    'docs' => 'See /up for health and /api for the API.',
]));
