<?php

namespace App\Models;

use Database\Factories\ChannelFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Channel extends Model
{
    /** @use HasFactory<ChannelFactory> */
    use HasFactory, HasUlids;

    public const PROVIDER_BAILEYS = 'baileys';

    public const PROVIDER_CLOUD_API = 'cloud_api';

    protected $fillable = [
        'type',
        'provider',
        'name',
        'phone_e164',
        'team_id',
        'status',
        'credentials',
        'connected_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            // UU PDP: channel credentials/API keys are encrypted at rest.
            'credentials' => 'encrypted:array',
            'connected_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }
}
