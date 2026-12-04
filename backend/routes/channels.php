<?php

use App\Models\Conversation;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

// Per-team inbox channel: admins/supervisors see every team; agents only theirs.
Broadcast::channel('team.{teamId}', function (User $user, string $teamId) {
    return $user->canAccessTeam($teamId);
});

// Per-conversation channel: gated by the same policy the HTTP API uses.
Broadcast::channel('conversation.{conversationId}', function (User $user, string $conversationId) {
    $conversation = Conversation::find($conversationId);

    return $conversation !== null && $user->can('view', $conversation);
});

// Fase 0 diagnostics channel (System Check page). Any authenticated user.
Broadcast::channel('system-check.{userId}', function (User $user, string $userId) {
    return $user->getKey() === $userId;
});
