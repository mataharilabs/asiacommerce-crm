<?php

namespace Database\Factories;

use App\Models\WebhookLog;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WebhookLog>
 */
class WebhookLogFactory extends Factory
{
    protected $model = WebhookLog::class;

    public function definition(): array
    {
        return [
            'source' => 'baileys',
            'payload' => ['event' => 'messages.upsert'],
            'processed_at' => null,
            'error' => null,
        ];
    }
}
