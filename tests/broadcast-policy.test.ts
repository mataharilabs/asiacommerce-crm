import { describe, expect, it } from 'vitest';
import { authorizeChannel } from '@/lib/broadcast-policy';

const SALES = 'team_sales';
const CS = 'team_cs';
const salesAgent = { id: 'u_sales', role: 'agent', teamId: SALES };
const csAgent = { id: 'u_cs', role: 'agent', teamId: CS };
const admin = { id: 'u_admin', role: 'admin', teamId: CS };

const noConversation = async () => null;
const salesConversation = async () => ({ teamId: SALES });

describe('pusher channel authorization (AC #5)', () => {
  it('team channels follow team access', async () => {
    expect(await authorizeChannel(salesAgent, `private-team.${SALES}`, noConversation)).toBe(true);
    expect(await authorizeChannel(salesAgent, `private-team.${CS}`, noConversation)).toBe(false);
    expect(await authorizeChannel(admin, `private-team.${SALES}`, noConversation)).toBe(true);
  });

  it('conversation channels follow conversation team', async () => {
    expect(
      await authorizeChannel(salesAgent, 'private-conversation.c1', salesConversation),
    ).toBe(true);
    expect(await authorizeChannel(csAgent, 'private-conversation.c1', salesConversation)).toBe(
      false,
    );
  });

  it('a missing conversation is denied even for an admin', async () => {
    expect(await authorizeChannel(admin, 'private-conversation.x', noConversation)).toBe(false);
  });

  it('user channels are private to the user', async () => {
    expect(await authorizeChannel(salesAgent, 'private-user.u_sales', noConversation)).toBe(true);
    expect(await authorizeChannel(salesAgent, 'private-user.u_admin', noConversation)).toBe(false);
  });
});
