<?php

use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment('Satu inbox untuk semua pelanggan.');
})->purpose('Display an inspiring quote');
