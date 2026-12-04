<?php

namespace Database\Factories;

use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Team>
 */
class TeamFactory extends Factory
{
    protected $model = Team::class;

    public function definition(): array
    {
        return [
            'name' => fake()->unique()->randomElement(['Sales', 'CS', 'Marketing', 'Support']).' '.fake()->randomNumber(3),
            'assignment_rule' => Team::RULE_ROUND_ROBIN,
        ];
    }
}
