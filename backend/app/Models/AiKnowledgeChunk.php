<?php

namespace App\Models;

use Database\Factories\AiKnowledgeChunkFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AiKnowledgeChunk extends Model
{
    /** @use HasFactory<AiKnowledgeChunkFactory> */
    use HasFactory, HasUlids;

    protected $table = 'ai_knowledge_chunks';

    protected $fillable = [
        'ai_knowledge_id',
        'chunk',
        'embedding',
    ];

    /**
     * @return BelongsTo<AiKnowledge, $this>
     */
    public function knowledge(): BelongsTo
    {
        return $this->belongsTo(AiKnowledge::class, 'ai_knowledge_id');
    }
}
