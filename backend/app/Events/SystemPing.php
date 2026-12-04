<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * AC #3 — a ping the SPA receives back over Pusher so it can measure latency.
 * Broadcast NOW (synchronously) because serverless has no queue worker.
 */
class SystemPing implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public function __construct(
        public string $userId,
        public string $nonce,
        public string $serverTime,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("system-check.{$this->userId}")];
    }

    public function broadcastAs(): string
    {
        return 'system.ping';
    }

    /**
     * @return array<string, string>
     */
    public function broadcastWith(): array
    {
        return [
            'nonce' => $this->nonce,
            'server_time' => $this->serverTime,
        ];
    }
}
