<?php

use App\Models\Conversation;
use App\Models\Team;
use App\Models\User;
use Illuminate\Testing\TestResponse;

/**
 * Channel authorization mirrors the HTTP team policy: agents may only subscribe
 * to their own team's / conversations' private channels. Signing is computed
 * locally by the Pusher broadcaster, so no network call is made.
 */
beforeEach(function () {
    config()->set('broadcasting.default', 'pusher');
    config()->set('broadcasting.connections.pusher.key', 'test-key');
    config()->set('broadcasting.connections.pusher.secret', 'test-secret');
    config()->set('broadcasting.connections.pusher.app_id', 'test-app');

    $this->sales = Team::factory()->create(['name' => 'Sales']);
    $this->cs = Team::factory()->create(['name' => 'CS']);
    $this->salesConversation = Conversation::factory()->forTeam($this->sales)->create();
});

function authChannel(User $user, string $channel): TestResponse
{
    return test()->actingAs($user)->postJson('/broadcasting/auth', [
        'socket_id' => '123.456',
        'channel_name' => $channel,
    ]);
}

it('lets a Sales agent authorize their Sales conversation channel', function () {
    $salesAgent = User::factory()->forTeam($this->sales)->create();

    authChannel($salesAgent, "private-conversation.{$this->salesConversation->id}")->assertOk();
});

it('forbids a CS agent from authorizing a Sales conversation channel', function () {
    $csAgent = User::factory()->forTeam($this->cs)->create();

    authChannel($csAgent, "private-conversation.{$this->salesConversation->id}")->assertStatus(403);
});

it('lets an agent authorize their own team channel but not another team', function () {
    $csAgent = User::factory()->forTeam($this->cs)->create();

    authChannel($csAgent, "private-team.{$this->cs->id}")->assertOk();
    authChannel($csAgent, "private-team.{$this->sales->id}")->assertStatus(403);
});

it('lets an admin authorize any team channel', function () {
    $admin = User::factory()->admin()->forTeam($this->cs)->create();

    authChannel($admin, "private-team.{$this->sales->id}")->assertOk();
});
