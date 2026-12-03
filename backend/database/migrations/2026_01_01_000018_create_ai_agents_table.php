<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_agents', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('name');
            $table->boolean('is_active')->default(false);
            $table->string('mode')->default('draft'); // auto | draft
            $table->text('persona_prompt')->nullable();
            $table->string('tone')->nullable();
            $table->string('language')->default('id');
            $table->jsonb('channel_ids')->nullable();
            $table->jsonb('team_ids')->nullable();
            $table->jsonb('active_hours')->nullable();
            $table->jsonb('handoff_rules')->nullable();
            $table->jsonb('allowed_actions')->nullable();
            $table->string('model')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_agents');
    }
};
