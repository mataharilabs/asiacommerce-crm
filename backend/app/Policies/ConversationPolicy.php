<?php

namespace App\Policies;

use App\Models\Conversation;
use App\Models\User;

/**
 * Team isolation (BRIEF business rule 11 / AC #5):
 * agents only ever touch conversations of their own team; admins and
 * supervisors see everything.
 */
class ConversationPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Conversation $conversation): bool
    {
        return $this->belongsToUsersScope($user, $conversation);
    }

    public function update(User $user, Conversation $conversation): bool
    {
        return $this->belongsToUsersScope($user, $conversation);
    }

    public function reply(User $user, Conversation $conversation): bool
    {
        return $this->belongsToUsersScope($user, $conversation);
    }

    private function belongsToUsersScope(User $user, Conversation $conversation): bool
    {
        return $user->canAccessTeam($conversation->team_id);
    }
}
