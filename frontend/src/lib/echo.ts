import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { api } from '../api/client';

declare global {
    interface Window {
        Pusher: typeof Pusher;
    }
}

/**
 * Build a Laravel Echo client wired to Pusher. Channel authorization goes
 * through our axios instance so Sanctum session cookies + XSRF are sent.
 * Returns null when Pusher is not configured (keys not set in the build).
 */
export function createEcho(): Echo<'pusher'> | null {
    const key = import.meta.env.VITE_PUSHER_APP_KEY;
    const cluster = import.meta.env.VITE_PUSHER_APP_CLUSTER ?? 'ap1';

    if (!key) {
        return null;
    }

    window.Pusher = Pusher;

    return new Echo<'pusher'>({
        broadcaster: 'pusher',
        key,
        cluster,
        forceTLS: true,
        authorizer: (channel: { name: string }) => ({
            authorize: (
                socketId: string,
                callback: (error: boolean, data: unknown) => void,
            ) => {
                api
                    .post('/broadcasting/auth', {
                        socket_id: socketId,
                        channel_name: channel.name,
                    })
                    .then((response) => callback(false, response.data))
                    .catch((error) => callback(true, error));
            },
        }),
    });
}
