<?php

namespace App\Models;

use Database\Factories\ContactIdentityFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ContactIdentity extends Model
{
    /** @use HasFactory<ContactIdentityFactory> */
    use HasFactory, HasUlids;

    protected $fillable = [
        'contact_id',
        'channel_type',
        'external_id',
    ];

    /**
     * @return BelongsTo<Contact, $this>
     */
    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }
}
