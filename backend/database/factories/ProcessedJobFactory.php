<?php

namespace Database\Factories;

use App\Models\ProcessedJob;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ProcessedJob>
 */
class ProcessedJobFactory extends Factory
{
    protected $model = ProcessedJob::class;

    public function definition(): array
    {
        return [
            'job' => 'sample',
            'idempotency_key' => (string) Str::uuid(),
            'attempts' => 0,
            'status' => ProcessedJob::STATUS_PENDING,
            'payload' => [],
        ];
    }
}
