<?php

namespace App\Models;

use Database\Factories\TemplateFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Template extends Model
{
    /** @use HasFactory<TemplateFactory> */
    use HasFactory, HasUlids;

    public const KIND_QUICK_REPLY = 'quick_reply';

    public const KIND_META_HSM = 'meta_hsm';

    protected $fillable = [
        'kind',
        'shortcut',
        'title',
        'body',
        'team_id',
        'channel_id',
        'language',
        'category',
        'meta_status',
        'meta_reject_reason',
        'usage_count',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'usage_count' => 'integer',
        ];
    }
}
