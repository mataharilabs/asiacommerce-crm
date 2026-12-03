<?php

namespace App\Models;

use Database\Factories\AiAgentFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AiAgent extends Model
{
    /** @use HasFactory<AiAgentFactory> */
    use HasFactory, HasUlids;

    public const MODE_AUTO = 'auto';

    public const MODE_DRAFT = 'draft';

    protected $table = 'ai_agents';

    protected $fillable = [
        'name',
        'is_active',
        'mode',
        'persona_prompt',
        'tone',
        'language',
        'channel_ids',
        'team_ids',
        'active_hours',
        'handoff_rules',
        'allowed_actions',
        'model',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'channel_ids' => 'array',
            'team_ids' => 'array',
            'active_hours' => 'array',
            'handoff_rules' => 'array',
            'allowed_actions' => 'array',
        ];
    }

    /**
     * @return HasMany<AiKnowledge, $this>
     */
    public function knowledge(): HasMany
    {
        return $this->hasMany(AiKnowledge::class);
    }
}
