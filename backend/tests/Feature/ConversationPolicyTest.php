<?php

use App\Models\Conversation;
use App\Models\Team;
use App\Models\User;

/**
 * AC #5 — team isolation. A CS agent must not be able to open a Sales
 * conversation; admins and supervisors see everything.
 */
beforeEach(function () {
    $this->sales = Team::factory()->create(['name' => 'Sales']);
    $this->cs = Team::factory()->create(['name' => 'CS']);
    $this->salesConversation = Conversation::factory()->forTeam($this->sales)->create();
});

it('forbids a CS agent from viewing a Sales conversation', function () {
    $csAgent = User::factory()->forTeam($this->cs)->create();

    expect($csAgent->can('view', $this->salesConversation))->toBeFalse()
        ->and($csAgent->can('reply', $this->salesConversation))->toBeFalse();
});

it('allows a Sales agent to view their own team conversation', function () {
    $salesAgent = User::factory()->forTeam($this->sales)->create();

    expect($salesAgent->can('view', $this->salesConversation))->toBeTrue();
});

it('allows an admin to view any conversation', function () {
    $admin = User::factory()->admin()->forTeam($this->cs)->create();

    expect($admin->can('view', $this->salesConversation))->toBeTrue();
});

it('allows a supervisor to view any conversation', function () {
    $supervisor = User::factory()->supervisor()->forTeam($this->cs)->create();

    expect($supervisor->can('view', $this->salesConversation))->toBeTrue();
});
