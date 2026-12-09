'use client';

import { useEffect, useRef } from 'react';
import Pusher from 'pusher-js';

type Options = {
  userId: string | null;
  teamId: string | null;
  conversationId: string | null;
  onInboxRefresh: () => void;
  onThreadRefresh: () => void;
  onNotify: (data: unknown) => void;
};

/**
 * Subscribes the inbox to Pusher: the user channel (notifications), the team
 * channel (left-list refresh) and the open-conversation channel (thread
 * refresh). No-op when NEXT_PUBLIC_PUSHER_KEY is absent.
 */
export function useInboxRealtime(opts: Options) {
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });
  const pusherRef = useRef<Pusher | null>(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster || !opts.userId) return;

    const pusher = new Pusher(key, { cluster, authEndpoint: '/api/broadcasting/auth' });
    pusherRef.current = pusher;

    const userCh = pusher.subscribe(`private-user.${opts.userId}`);
    userCh.bind('notify', (data: unknown) => {
      ref.current.onNotify(data);
      ref.current.onInboxRefresh();
    });

    if (opts.teamId) {
      const teamCh = pusher.subscribe(`private-team.${opts.teamId}`);
      teamCh.bind('inbox.refresh', () => ref.current.onInboxRefresh());
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    return () => {
      pusher.disconnect();
      pusherRef.current = null;
    };
  }, [opts.userId, opts.teamId]);

  useEffect(() => {
    const pusher = pusherRef.current;
    if (!pusher || !opts.conversationId) return;
    const channel = `private-conversation.${opts.conversationId}`;
    const ch = pusher.subscribe(channel);
    ch.bind('thread.refresh', () => ref.current.onThreadRefresh());
    return () => {
      pusher.unsubscribe(channel);
    };
  }, [opts.conversationId]);
}
