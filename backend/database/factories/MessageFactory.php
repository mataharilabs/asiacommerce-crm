<?php

namespace Database\Factories;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Message>
 */
class MessageFactory extends Factory
{
    protected $model = Message::class;

    public function definition(): array
    {
        return [
            'conversation_id' => Conversation::factory(),
            'contact_id' => null,
            'channel_id' => null,
            'direction' => Message::DIRECTION_IN,
            'sender_type' => 'contact',
            'type' => 'text',
            'body' => fake()->sentence(),
            'status' => Message::STATUS_PENDING,
        ];
    }
}
