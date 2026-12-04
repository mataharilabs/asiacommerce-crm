<?php

namespace Database\Factories;

use App\Models\Channel;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Channel>
 */
class ChannelFactory extends Factory
{
    protected $model = Channel::class;

    public function definition(): array
    {
        return [
            'type' => 'whatsapp',
            'provider' => Channel::PROVIDER_BAILEYS,
            'name' => fake()->company(),
            'phone_e164' => '+628'.fake()->numerify('##########'),
            'team_id' => Team::factory(),
            'status' => 'connected',
            'credentials' => ['api_key' => fake()->sha256()],
            'connected_at' => now(),
        ];
    }

    public function cloudApi(): static
    {
        return $this->state(fn () => ['provider' => Channel::PROVIDER_CLOUD_API]);
    }
}
