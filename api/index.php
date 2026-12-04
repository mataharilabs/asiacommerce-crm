<?php

/**
 * Vercel (vercel-php) entrypoint. The runtime routes every /api, /broadcasting,
 * /sanctum and /up request here (see vercel.json). We boot the Laravel app that
 * lives in backend/ using the vendor/ that vercel-php installs from the ROOT
 * composer.json. backend/ stays self-contained so a VPS fallback is trivial.
 */

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

require __DIR__.'/../vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__.'/../backend/bootstrap/app.php';

$app->handleRequest(Request::capture());
