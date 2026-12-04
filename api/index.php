<?php

/**
 * Vercel (vercel-php) entrypoint. The runtime routes every /api, /broadcasting,
 * /sanctum and /up request here (see vercel.json). We boot the Laravel app that
 * lives in backend/ using the vendor/ that vercel-php installs from the ROOT
 * composer.json. backend/ stays self-contained so a VPS fallback is trivial.
 *
 * TEMPORARY Fase 0 diagnostic: the serverless function was returning
 * FUNCTION_INVOCATION_FAILED (a hard PHP crash before Laravel can render), so
 * this wrapper surfaces the real cause as plain text. Revert to the 7-line
 * entrypoint once the runtime boots cleanly.
 */

// Capture fatal errors (e.g. a missing vendor/autoload.php) that try/catch cannot.
register_shutdown_function(function (): void {
    $e = error_get_last();
    if ($e !== null && in_array($e['type'], [E_ERROR, E_PARSE, E_COMPILE_ERROR, E_CORE_ERROR], true)) {
        if (! headers_sent()) {
            http_response_code(500);
            header('Content-Type: text/plain; charset=utf-8');
        }
        echo "DIAG FATAL\n";
        echo $e['message']."\n in ".$e['file'].':'.$e['line']."\n";
    }
});

$root = dirname(__DIR__);
$autoload = $root.'/vendor/autoload.php';
$bootstrap = $root.'/backend/bootstrap/app.php';

// Short-circuit with a diagnostic snapshot when ?diag is present so we can probe
// the filesystem without booting Laravel.
if (isset($_GET['diag'])) {
    header('Content-Type: text/plain; charset=utf-8');
    echo "DIAG SNAPSHOT\n";
    echo 'php_version='.PHP_VERSION."\n";
    echo 'root='.$root."\n";
    echo 'vendor/autoload.php exists='.(is_file($autoload) ? 'yes' : 'NO')."\n";
    echo 'backend/bootstrap/app.php exists='.(is_file($bootstrap) ? 'yes' : 'NO')."\n";
    echo 'backend/vendor exists='.(is_dir($root.'/backend/vendor') ? 'yes' : 'no')."\n";
    echo 'APP_KEY set='.(getenv('APP_KEY') ? 'yes' : 'NO')."\n";
    echo 'DB_URL set='.(getenv('DB_URL') ? 'yes' : 'NO')."\n";
    echo 'DB_URL_DIRECT set='.(getenv('DB_URL_DIRECT') ? 'yes' : 'NO')."\n";
    echo 'APP_URL='.(getenv('APP_URL') ?: '(unset)')."\n";
    echo 'root listing: '.implode(', ', array_slice(scandir($root) ?: [], 0, 40))."\n";
    exit;
}

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

if (! is_file($autoload)) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "DIAG: vendor/autoload.php is MISSING at {$autoload}\n";
    echo "=> Composer dependencies were not installed for the PHP function.\n";
    exit;
}

require $autoload;

try {
    /** @var Application $app */
    $app = require_once $bootstrap;

    $app->handleRequest(Request::capture());
} catch (\Throwable $e) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "DIAG THROWABLE\n";
    echo get_class($e)."\n";
    echo $e->getMessage()."\n";
    echo ' in '.$e->getFile().':'.$e->getLine()."\n";
}
