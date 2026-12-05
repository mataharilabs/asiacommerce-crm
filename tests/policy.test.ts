import { describe, expect, it } from 'vitest';
import {
  ROLE_ADMIN,
  ROLE_AGENT,
  ROLE_SUPERVISOR,
  canAccessTeam,
  canSeeAllTeams,
  canViewConversation,
} from '@/lib/auth';

const SALES = 'team_sales';
const CS = 'team_cs';

describe('team policy (AC #5)', () => {
  it('an agent only accesses their own team', () => {
    const agent = { role: ROLE_AGENT, teamId: SALES };
    expect(canAccessTeam(agent, SALES)).toBe(true);
    expect(canAccessTeam(agent, CS)).toBe(false);
  });

  it('admins and supervisors see every team', () => {
    expect(canSeeAllTeams({ role: ROLE_ADMIN })).toBe(true);
    expect(canSeeAllTeams({ role: ROLE_SUPERVISOR })).toBe(true);
    expect(canSeeAllTeams({ role: ROLE_AGENT })).toBe(false);
    expect(canAccessTeam({ role: ROLE_ADMIN, teamId: CS }, SALES)).toBe(true);
  });

  it('a CS agent cannot view a Sales conversation', () => {
    const csAgent = { role: ROLE_AGENT, teamId: CS };
    expect(canViewConversation(csAgent, { teamId: SALES })).toBe(false);
    expect(canViewConversation(csAgent, { teamId: CS })).toBe(true);
  });
});
