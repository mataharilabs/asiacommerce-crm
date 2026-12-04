<?php

it('reports ok and proves a database read + write', function () {
    $this->getJson('/api/health')
        ->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('read_write', true);
});
