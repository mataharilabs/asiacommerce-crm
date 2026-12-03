<?php

use App\Models\User;

it('logs in with valid credentials and returns the profile', function () {
    $user = User::factory()->admin()->create([
        'email' => 'admin@asiacommerce.net',
        'password' => 'secret-pass',
    ]);

    $response = $this->postJson('/api/login', [
        'email' => 'admin@asiacommerce.net',
        'password' => 'secret-pass',
    ]);

    $response->assertOk()
        ->assertJsonPath('user.email', 'admin@asiacommerce.net')
        ->assertJsonPath('user.role', User::ROLE_ADMIN);

    $this->assertAuthenticatedAs($user);
});

it('rejects invalid credentials', function () {
    User::factory()->create(['email' => 'agent@asiacommerce.net']);

    $this->postJson('/api/login', [
        'email' => 'agent@asiacommerce.net',
        'password' => 'wrong',
    ])->assertStatus(422);
});

it('returns the current user from /api/me when authenticated', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson('/api/me')
        ->assertOk()
        ->assertJsonPath('user.id', $user->id);
});

it('blocks /api/me when unauthenticated', function () {
    $this->getJson('/api/me')->assertStatus(401);
});

it('logs out', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson('/api/logout')
        ->assertOk();
});
