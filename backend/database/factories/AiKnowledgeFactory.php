<?php

namespace Database\Factories;

use App\Models\AiAgent;
use App\Models\AiKnowledge;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiKnowledge>
 */
class AiKnowledgeFactory extends Factory
{
    protected $model = AiKnowledge::class;

    public function definition(): array
    {
        return [
            'ai_agent_id' => AiAgent::factory(),
            'title' => fake()->sentence(3),
            'source_type' => AiKnowledge::SOURCE_TEXT,
            'content' => fake()->paragraph(),
            'file_path' => null,
        ];
    }
}
