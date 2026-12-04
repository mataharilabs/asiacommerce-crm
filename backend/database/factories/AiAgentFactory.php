<?php

namespace Database\Factories;

use App\Models\AiAgent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AiAgent>
 */
class AiAgentFactory extends Factory
{
    protected $model = AiAgent::class;

    public function definition(): array
    {
        return [
            'name' => fake()->firstName().' Bot',
            'is_active' => false,
            'mode' => AiAgent::MODE_DRAFT,
            'persona_prompt' => 'Kamu adalah asisten CS AsiaCommerce.',
            'tone' => 'ramah',
            'language' => 'id',
            'channel_ids' => [],
            'team_ids' => [],
            'active_hours' => ['type' => '24h'],
            'handoff_rules' => ['keywords' => ['komplain', 'refund']],
            'allowed_actions' => [],
            'model' => 'claude-opus-4-8',
        ];
    }
}
