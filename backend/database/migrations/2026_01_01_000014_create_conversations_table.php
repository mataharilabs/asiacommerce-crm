<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('contact_id')->constrained('contacts')->cascadeOnDelete();
            $table->foreignUlid('team_id')->constrained('teams')->cascadeOnDelete();
            $table->foreignUlid('channel_id')->nullable()->constrained('channels')->nullOnDelete();
            $table->string('status')->default('new');        // new | open | waiting | closed
            $table->string('handled_by')->default('human');  // ai | human
            $table->foreignUlid('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->ulid('ai_agent_id')->nullable()->index(); // FK added in ai_agents migration era; kept loose
            $table->timestamp('last_message_at')->nullable();
            $table->timestamp('last_inbound_at')->nullable();
            $table->unsignedInteger('unread_count')->default(0);
            $table->string('sentiment')->nullable();          // positive | neutral | negative
            $table->text('ai_summary')->nullable();
            $table->timestamps();

            $table->index(['team_id', 'status']);
            $table->index('assignee_id');
        });

        // BRIEF: a contact may have at most ONE active conversation per team.
        DB::statement(
            "CREATE UNIQUE INDEX conversations_active_per_team_unique
             ON conversations (contact_id, team_id)
             WHERE status <> 'closed'"
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('conversations');
    }
};
