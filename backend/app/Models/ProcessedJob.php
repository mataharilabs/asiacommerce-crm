<?php

namespace App\Models;

use Database\Factories\ProcessedJobFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Tracks each QStash job delivery for idempotency and retry demonstration.
 * Keyed by the QStash message id so retries of the same message collapse to one
 * logical execution (AC #2).
 *
 * @property int $attempts
 * @property string $status
 * @property Carbon|null $completed_at
 */
class ProcessedJob extends Model
{
    /** @use HasFactory<ProcessedJobFactory> */
    use HasFactory, HasUlids;

    public const STATUS_PENDING = 'pending';

    public const STATUS_COMPLETED = 'completed';

    protected $fillable = [
        'job',
        'idempotency_key',
        'attempts',
        'status',
        'payload',
        'completed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'payload' => 'array',
            'completed_at' => 'datetime',
        ];
    }
}
