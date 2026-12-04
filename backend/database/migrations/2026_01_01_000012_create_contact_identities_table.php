<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contact_identities', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('contact_id')->constrained('contacts')->cascadeOnDelete();
            $table->string('channel_type'); // whatsapp | instagram
            $table->string('external_id');  // E.164 for WA, IGSID for IG
            $table->timestamps();

            $table->unique(['channel_type', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_identities');
    }
};
