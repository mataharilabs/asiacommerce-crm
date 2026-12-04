<?php

namespace Database\Factories;

use App\Models\Contact;
use App\Models\ContactIdentity;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ContactIdentity>
 */
class ContactIdentityFactory extends Factory
{
    protected $model = ContactIdentity::class;

    public function definition(): array
    {
        return [
            'contact_id' => Contact::factory(),
            'channel_type' => 'whatsapp',
            'external_id' => '+628'.fake()->unique()->numerify('##########'),
        ];
    }
}
