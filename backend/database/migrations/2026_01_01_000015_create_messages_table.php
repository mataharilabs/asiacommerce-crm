<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('messages', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->foreignUlid('contact_id')->nullable()->constrained('contacts')->nullOnDelete();
            $table->foreignUlid('channel_id')->nullable()->constrained('channels')->nullOnDelete();
            $table->string('direction');        // in | out
            $table->string('sender_type');      // contact | agent | ai | system
            $table->ulid('sender_id')->nullable();
            $table->string('type')->default('text'); // text | image | document | audio | video | template
            $table->text('body')->nullable();
            $table->string('media_path')->nullable();
            $table->string('media_mime')->nullable();
            $table->string('external_id')->nullable();
            $table->string('status')->default('pending'); // pending | sent | delivered | read | failed
            $table->text('error')->nullable();
            $table->timestamps();

            $table->index(['conversation_id', 'created_at']);
            $table->index('contact_id');

            // Dedup webhook deliveries (BRIEF): one external id per channel.
            $table->unique(['channel_id', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('messages');
    }
};
