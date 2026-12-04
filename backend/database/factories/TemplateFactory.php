<?php

namespace Database\Factories;

use App\Models\Template;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Template>
 */
class TemplateFactory extends Factory
{
    protected $model = Template::class;

    public function definition(): array
    {
        return [
            'kind' => Template::KIND_QUICK_REPLY,
            'shortcut' => '/'.fake()->unique()->word(),
            'title' => fake()->sentence(3),
            'body' => 'Halo {{nama}}, saya {{agen}}.',
            'language' => 'id',
            'usage_count' => 0,
        ];
    }
}
