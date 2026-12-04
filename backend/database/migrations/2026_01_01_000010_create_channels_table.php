<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('channels', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('type')->default('whatsapp');      // whatsapp | instagram
            $table->string('provider')->default('baileys');   // baileys | cloud_api
            $table->string('name');
            $table->string('phone_e164')->nullable();
            $table->foreignUlid('team_id')->nullable()->constrained('teams')->nullOnDelete();
            $table->string('status')->default('disconnected'); // connected | disconnected | pending_qr
            $table->text('credentials')->nullable();           // encrypted JSON
            $table->timestamp('connected_at')->nullable();
            $table->timestamps();

            $table->index(['type', 'provider']);
            $table->index('team_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('channels');
    }
};
