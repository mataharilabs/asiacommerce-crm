import {
  boolean,
  char,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  varchar,
  vector,
} from 'drizzle-orm/pg-core';

/**
 * Drizzle definitions mirror the existing Neon tables (originally created by the
 * Laravel migrations): ULID primary keys are char(26), timestamps are `timestamp
 * without time zone`, JSON columns are jsonb.
 */

const id = () => char('id', { length: 26 }).primaryKey();
const fk = (name: string) => char(name, { length: 26 });
const ts = (name: string) => timestamp(name, { withTimezone: false, mode: 'date' });

export const teams = pgTable('teams', {
  id: id(),
  name: varchar('name', { length: 255 }).notNull(),
  assignmentRule: varchar('assignment_rule', { length: 255 }).notNull().default('round_robin'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const users = pgTable('users', {
  id: id(),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  emailVerifiedAt: ts('email_verified_at'),
  password: varchar('password', { length: 255 }).notNull(),
  role: varchar('role', { length: 255 }).notNull().default('agent'),
  teamId: fk('team_id'),
  isOnline: boolean('is_online').notNull().default(false),
  lastSeenAt: ts('last_seen_at'),
  rememberToken: varchar('remember_token', { length: 100 }),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const contacts = pgTable('contacts', {
  id: id(),
  name: varchar('name', { length: 255 }),
  phoneE164: varchar('phone_e164', { length: 255 }),
  email: varchar('email', { length: 255 }),
  company: varchar('company', { length: 255 }),
  city: varchar('city', { length: 255 }),
  interest: varchar('interest', { length: 255 }),
  ownerId: fk('owner_id'),
  custom: jsonb('custom'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const contactIdentities = pgTable('contact_identities', {
  id: id(),
  contactId: fk('contact_id').notNull(),
  channelType: varchar('channel_type', { length: 255 }).notNull(),
  externalId: varchar('external_id', { length: 255 }).notNull(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const labels = pgTable('labels', {
  id: id(),
  name: varchar('name', { length: 255 }).notNull(),
  color: varchar('color', { length: 255 }).notNull().default('#64748b'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const conversations = pgTable('conversations', {
  id: id(),
  contactId: fk('contact_id').notNull(),
  teamId: fk('team_id').notNull(),
  channelId: fk('channel_id'),
  status: varchar('status', { length: 255 }).notNull().default('new'),
  handledBy: varchar('handled_by', { length: 255 }).notNull().default('human'),
  assigneeId: fk('assignee_id'),
  aiAgentId: fk('ai_agent_id'),
  lastMessageAt: ts('last_message_at'),
  lastInboundAt: ts('last_inbound_at'),
  unreadCount: integer('unread_count').notNull().default(0),
  sentiment: varchar('sentiment', { length: 255 }),
  aiSummary: text('ai_summary'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const messages = pgTable('messages', {
  id: id(),
  conversationId: fk('conversation_id').notNull(),
  contactId: fk('contact_id'),
  channelId: fk('channel_id'),
  direction: varchar('direction', { length: 255 }).notNull(),
  senderType: varchar('sender_type', { length: 255 }).notNull(),
  senderId: fk('sender_id'),
  type: varchar('type', { length: 255 }).notNull().default('text'),
  body: text('body'),
  mediaPath: varchar('media_path', { length: 255 }),
  mediaMime: varchar('media_mime', { length: 255 }),
  externalId: varchar('external_id', { length: 255 }),
  status: varchar('status', { length: 255 }).notNull().default('pending'),
  error: text('error'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const conversationEvents = pgTable('conversation_events', {
  id: id(),
  conversationId: fk('conversation_id').notNull(),
  type: varchar('type', { length: 255 }).notNull(),
  actorType: varchar('actor_type', { length: 255 }),
  actorId: fk('actor_id'),
  meta: jsonb('meta'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const processedJobs = pgTable('processed_jobs', {
  id: id(),
  job: varchar('job', { length: 255 }).notNull(),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).notNull(),
  attempts: integer('attempts').notNull().default(0),
  status: varchar('status', { length: 255 }).notNull().default('pending'),
  payload: jsonb('payload'),
  completedAt: ts('completed_at'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const webhookLogs = pgTable('webhook_logs', {
  id: id(),
  source: varchar('source', { length: 255 }).notNull(),
  payload: jsonb('payload'),
  processedAt: ts('processed_at'),
  error: text('error'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const channels = pgTable('channels', {
  id: id(),
  type: varchar('type', { length: 255 }).notNull().default('whatsapp'),
  provider: varchar('provider', { length: 255 }).notNull().default('baileys'),
  name: varchar('name', { length: 255 }).notNull(),
  phoneE164: varchar('phone_e164', { length: 255 }),
  teamId: fk('team_id'),
  status: varchar('status', { length: 255 }).notNull().default('disconnected'),
  credentials: text('credentials'),
  connectedAt: ts('connected_at'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const templates = pgTable('templates', {
  id: id(),
  kind: varchar('kind', { length: 255 }).notNull().default('quick_reply'),
  shortcut: varchar('shortcut', { length: 255 }),
  title: varchar('title', { length: 255 }).notNull(),
  body: text('body').notNull(),
  teamId: fk('team_id'),
  channelId: fk('channel_id'),
  language: varchar('language', { length: 255 }).notNull().default('id'),
  category: varchar('category', { length: 255 }),
  metaStatus: varchar('meta_status', { length: 255 }),
  metaRejectReason: text('meta_reject_reason'),
  usageCount: integer('usage_count').notNull().default(0),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const notes = pgTable('notes', {
  id: id(),
  conversationId: fk('conversation_id').notNull(),
  userId: fk('user_id'),
  body: text('body').notNull(),
  mentions: jsonb('mentions'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const contactLabel = pgTable('contact_label', {
  id: id(),
  contactId: fk('contact_id').notNull(),
  labelId: fk('label_id').notNull(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const aiProviders = pgTable('ai_providers', {
  id: id(),
  provider: varchar('provider', { length: 50 }).notNull(), // anthropic | openai | google
  apiKey: text('api_key'), // encrypted
  enabled: boolean('enabled').notNull().default(false),
  chatModel: varchar('chat_model', { length: 255 }),
  embeddingModel: varchar('embedding_model', { length: 255 }),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

export const appSettings = pgTable('app_settings', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: text('value'),
  updatedAt: ts('updated_at'),
});

// One AI agent config per team. mode: off | draft | auto. chatProvider/chatModel
// null → fall back to the app-wide default_chat_provider + its model.
export const aiAgents = pgTable('ai_agents', {
  id: id(),
  teamId: fk('team_id').notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  persona: text('persona'),
  chatProvider: varchar('chat_provider', { length: 50 }),
  chatModel: varchar('chat_model', { length: 255 }),
  mode: varchar('mode', { length: 20 }).notNull().default('draft'),
  // Auto-trigger on new inbound for unassigned conversations. When false the AI
  // only runs when an agent clicks "Sarankan AI" (manual draft).
  autoRun: boolean('auto_run').notNull().default(false),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

// A generated reply awaiting an agent. One pending draft per conversation;
// source: auto (inbound trigger) | manual (Sarankan AI button).
export const aiDrafts = pgTable('ai_drafts', {
  id: id(),
  conversationId: fk('conversation_id').notNull(),
  teamId: fk('team_id').notNull(),
  body: text('body').notNull(),
  source: varchar('source', { length: 20 }).notNull().default('auto'),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

// A knowledge source (pasted text) scoped to a team.
export const aiKnowledge = pgTable('ai_knowledge', {
  id: id(),
  teamId: fk('team_id').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  createdAt: ts('created_at'),
  updatedAt: ts('updated_at'),
});

// Chunked knowledge + its embedding (pgvector). teamId is denormalized for fast
// team-scoped nearest-neighbour retrieval. vector(1536) — see EMBEDDING_DIM.
export const aiKnowledgeChunks = pgTable('ai_knowledge_chunks', {
  id: id(),
  knowledgeId: fk('knowledge_id').notNull(),
  teamId: fk('team_id').notNull(),
  content: text('content').notNull(),
  embedding: vector('embedding', { dimensions: 1536 }),
  createdAt: ts('created_at'),
});

export type User = typeof users.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Channel = typeof channels.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type AiAgent = typeof aiAgents.$inferSelect;
export type AiKnowledge = typeof aiKnowledge.$inferSelect;
export type AiDraft = typeof aiDrafts.$inferSelect;
