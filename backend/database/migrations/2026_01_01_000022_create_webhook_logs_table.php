<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('webhook_logs', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('source');            // baileys | cloud_api | cron:ping | health-check ...
            $table->jsonb('payload')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();

            $table->index('source');
            $table->index('created_at'); // for the 14-day cleanup cron
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhook_logs');
    }
};
