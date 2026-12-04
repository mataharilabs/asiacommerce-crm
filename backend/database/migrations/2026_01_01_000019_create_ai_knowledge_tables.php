<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_knowledge', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('ai_agent_id')->constrained('ai_agents')->cascadeOnDelete();
            $table->string('title');
            $table->string('source_type')->default('text'); // text | file
            $table->longText('content')->nullable();
            $table->string('file_path')->nullable();
            $table->timestamps();
        });

        Schema::create('ai_knowledge_chunks', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('ai_knowledge_id')->constrained('ai_knowledge')->cascadeOnDelete();
            $table->text('chunk');
            $table->timestamps();
        });

        // pgvector column (dimension matches the default embedding model; the
        // provider is swappable in Fase 1b, adjust the dimension there if needed).
        DB::statement('ALTER TABLE ai_knowledge_chunks ADD COLUMN embedding vector(1536)');
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_knowledge_chunks');
        Schema::dropIfExists('ai_knowledge');
    }
};
