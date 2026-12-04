<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('processed_jobs', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('job');
            $table->string('idempotency_key')->unique(); // QStash message id
            $table->unsignedInteger('attempts')->default(0);
            $table->string('status')->default('pending'); // pending | completed
            $table->jsonb('payload')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('processed_jobs');
    }
};
