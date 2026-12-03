<?php

namespace App\Models;

use Database\Factories\AiKnowledgeFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AiKnowledge extends Model
{
    /** @use HasFactory<AiKnowledgeFactory> */
    use HasFactory, HasUlids;

    protected $table = 'ai_knowledge';

    public const SOURCE_TEXT = 'text';

    public const SOURCE_FILE = 'file';

    protected $fillable = [
        'ai_agent_id',
        'title',
        'source_type',
        'content',
        'file_path',
    ];

    /**
     * @return BelongsTo<AiAgent, $this>
     */
    public function agent(): BelongsTo
    {
        return $this->belongsTo(AiAgent::class, 'ai_agent_id');
    }

    /**
     * @return HasMany<AiKnowledgeChunk, $this>
     */
    public function chunks(): HasMany
    {
        return $this->hasMany(AiKnowledgeChunk::class, 'ai_knowledge_id');
    }
}
