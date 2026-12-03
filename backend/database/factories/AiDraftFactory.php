<?php

namespace Database\Factories;

use App\Models\AiDraft;
use App\Models\Conversation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiDraft>
 */
class AiDraftFactory extends Factory
{
    protected $model = AiDraft::class;

    public function definition(): array
    {
        return [
            'conversation_id' => Conversation::factory(),
            'ai_agent_id' => null,
            'body' => fake()->sentence(),
            'status' => AiDraft::STATUS_PENDING,
        ];
    }
}
