<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('templates', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('kind')->default('quick_reply'); // quick_reply | meta_hsm
            $table->string('shortcut')->nullable();
            $table->string('title');
            $table->text('body');
            $table->foreignUlid('team_id')->nullable()->constrained('teams')->nullOnDelete(); // null = all teams
            $table->foreignUlid('channel_id')->nullable()->constrained('channels')->nullOnDelete();
            $table->string('language')->default('id');
            $table->string('category')->nullable();
            $table->string('meta_status')->nullable();        // approved | pending | rejected
            $table->text('meta_reject_reason')->nullable();
            $table->unsignedInteger('usage_count')->default(0);
            $table->timestamps();

            $table->index(['kind', 'team_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('templates');
    }
};
