<?php

namespace App\Models;

use Database\Factories\AiDraftFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AiDraft extends Model
{
    /** @use HasFactory<AiDraftFactory> */
    use HasFactory, HasUlids;

    public const STATUS_PENDING = 'pending';

    public const STATUS_SENT = 'sent';

    public const STATUS_DISCARDED = 'discarded';

    protected $fillable = [
        'conversation_id',
        'ai_agent_id',
        'body',
        'status',
    ];
}
