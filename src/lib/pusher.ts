import 'server-only';

import Pusher from 'pusher';
import { env } from '@/env';

let instance: Pusher | null = null;

export function getPusher(): Pusher {
  if (!instance) {
    const { appId, key, secret, cluster } = env.pusher;
    instance = new Pusher({ appId, key, secret, cluster, useTLS: true });
  }
  return instance;
}
