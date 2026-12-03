<?php

namespace Database\Factories;

use App\Models\AiKnowledge;
use App\Models\AiKnowledgeChunk;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiKnowledgeChunk>
 */
class AiKnowledgeChunkFactory extends Factory
{
    protected $model = AiKnowledgeChunk::class;

    public function definition(): array
    {
        return [
            'ai_knowledge_id' => AiKnowledge::factory(),
            'chunk' => fake()->paragraph(),
            // embedding is populated by the embedding provider in Fase 1b.
        ];
    }
}
