import 'server-only';

import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { aiAgents, type AiAgent } from '@/db/schema';
import { PROVIDER_META, type ProviderName } from './providers';
import { getDefaults, resolveProvider } from './settings';

export const AGENT_MODES = ['off', 'draft', 'auto'] as const;
export type AgentMode = (typeof AGENT_MODES)[number];

export type AgentView = {
  teamId: string;
  name: string;
  persona: string;
  chatProvider: ProviderName | null;
  chatModel: string | null;
  mode: AgentMode;
  autoRun: boolean;
  configured: boolean;
};

function toView(teamId: string, row: AiAgent | undefined): AgentView {
  return {
    teamId,
    name: row?.name ?? 'Asisten',
    persona: row?.persona ?? '',
    chatProvider: (row?.chatProvider as ProviderName | null) ?? null,
    chatModel: row?.chatModel ?? null,
    mode: (row?.mode as AgentMode) ?? 'off',
    autoRun: row?.autoRun ?? false,
    configured: Boolean(row),
  };
}

export async function getAgentForTeam(teamId: string): Promise<AiAgent | undefined> {
  return (await getDb().select().from(aiAgents).where(eq(aiAgents.teamId, teamId)).limit(1))[0];
}

/** One agent per team; returns a default view for teams without a row yet. */
export async function getAgentViewsForTeams(teamIds: string[]): Promise<AgentView[]> {
  if (teamIds.length === 0) return [];
  const rows = await getDb().select().from(aiAgents);
  const byTeam = new Map(rows.map((r) => [r.teamId, r]));
  return teamIds.map((t) => toView(t, byTeam.get(t)));
}

export type AgentUpsert = {
  name?: string;
  persona?: string;
  chatProvider?: ProviderName | null;
  chatModel?: string | null;
  mode?: AgentMode;
  autoRun?: boolean;
};

export async function upsertAgent(teamId: string, input: AgentUpsert): Promise<void> {
  const db = getDb();
  const now = new Date();
  const existing = await getAgentForTeam(teamId);
  const values = {
    name: input.name ?? existing?.name ?? 'Asisten',
    persona: input.persona ?? existing?.persona ?? null,
    chatProvider: input.chatProvider ?? existing?.chatProvider ?? null,
    chatModel: input.chatModel ?? existing?.chatModel ?? null,
    mode: input.mode ?? (existing?.mode as AgentMode | undefined) ?? 'draft',
    autoRun: input.autoRun ?? existing?.autoRun ?? false,
    updatedAt: now,
  };
  if (existing) {
    await db.update(aiAgents).set(values).where(eq(aiAgents.id, existing.id));
  } else {
    await db.insert(aiAgents).values({ id: ulid(), teamId, createdAt: now, ...values });
  }
}

/**
 * Resolve the chat client+model an agent should use (Slice 3). Falls back to the
 * app-wide default chat provider when the agent doesn't pin one.
 */
export async function resolveAgentChat(agent: AiAgent) {
  let providerName = agent.chatProvider as ProviderName | null;
  if (!providerName) {
    const { chatProvider } = await getDefaults();
    providerName = (chatProvider as ProviderName | null) ?? null;
  }
  if (!providerName) throw new Error('Belum ada provider chat default. Set di Settings AI.');
  const resolved = await resolveProvider(providerName);
  return {
    client: resolved.client,
    model: agent.chatModel || resolved.chatModel || PROVIDER_META[providerName].defaultChatModel,
  };
}
