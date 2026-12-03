<?php

namespace Database\Factories;

use App\Models\Contact;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Contact>
 */
class ContactFactory extends Factory
{
    protected $model = Contact::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'phone_e164' => '+628'.fake()->numerify('##########'),
            'email' => fake()->optional()->safeEmail(),
            'company' => fake()->optional()->company(),
            'city' => fake()->optional()->city(),
            'interest' => null,
            'owner_id' => null,
            'custom' => [],
        ];
    }
}
