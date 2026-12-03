<?php

namespace App\Http\Controllers;

use App\Events\SystemPing;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SystemCheckController extends Controller
{
    /**
     * Broadcast a ping on the caller's private channel (AC #3). The SPA
     * subscribes to system-check.{userId} and measures round-trip latency.
     */
    public function ping(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $userId = (string) $user->getKey();
        $nonce = (string) ($request->input('nonce') ?: Str::uuid());
        $serverTime = now()->toIso8601String();

        broadcast(new SystemPing($userId, $nonce, $serverTime));

        return response()->json([
            'status' => 'sent',
            'nonce' => $nonce,
            'server_time' => $serverTime,
            'channel' => "system-check.{$userId}",
        ]);
    }
}
