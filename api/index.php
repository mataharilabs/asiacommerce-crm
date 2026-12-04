<?php

/**
 * TEMPORARY Fase 0 isolation test: a bare PHP handler with NO Laravel, NO
 * require, NO autoload. If this returns 200 the vercel-php runtime itself is
 * healthy and the fault is in the Laravel boot; if this also crashes with
 * FUNCTION_INVOCATION_FAILED the runtime cannot run our code at all.
 * Reverted immediately after the probe.
 */
@fwrite(STDERR, "[ACRM_DIAG] bare handler reached; php=".PHP_VERSION."\n");

header('Content-Type: text/plain; charset=utf-8');

echo "ACRM BARE OK\n";
echo 'php_version='.PHP_VERSION."\n";
echo 'sapi='.PHP_SAPI."\n";
echo 'vendor/autoload.php exists='.(is_file(__DIR__.'/../vendor/autoload.php') ? 'yes' : 'NO')."\n";
echo 'backend/bootstrap/app.php exists='.(is_file(__DIR__.'/../backend/bootstrap/app.php') ? 'yes' : 'NO')."\n";
echo 'ext_pdo_pgsql='.(extension_loaded('pdo_pgsql') ? 'yes' : 'NO')."\n";
echo 'ext_mbstring='.(extension_loaded('mbstring') ? 'yes' : 'NO')."\n";
echo 'ext_openssl='.(extension_loaded('openssl') ? 'yes' : 'NO')."\n";
echo 'APP_KEY set='.(getenv('APP_KEY') ? 'yes' : 'NO')."\n";
echo 'DB_URL set='.(getenv('DB_URL') ? 'yes' : 'NO')."\n";
