'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Center,
  CloseButton,
  Divider,
  Flex,
  Group,
  Loader,
  Paper,
  Popover,
  ScrollArea,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useInboxRealtime } from '@/hooks/use-inbox-realtime';

type QuickReply = { id: string; shortcut: string | null; title: string; body: string };

function playBeep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore — audio is best effort
  }
}

function applyTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => (k in vars ? vars[k] : `{{${k}}}`));
}

type ConversationItem = {
  id: string;
  contactName: string | null;
  phoneE164: string | null;
  teamName: string | null;
  status: string;
  handledBy: string;
  unreadCount: number;
  lastMessageAt: string | null;
  snippet: string | null;
};

type ThreadMessage = {
  id: string;
  direction: string;
  senderType: string;
  type: string;
  body: string | null;
  status: string;
  createdAt: string | null;
};

type ConversationDetail = {
  id: string;
  contactId: string;
  contactName: string | null;
  phoneE164: string | null;
  teamId: string;
  teamName: string | null;
  channelName: string | null;
  channelProvider: string | null;
  status: string;
  handledBy: string;
  assigneeId: string | null;
  messages: ThreadMessage[];
};

const STATUS_COLOR: Record<string, string> = {
  new: 'blue',
  open: 'teal',
  waiting: 'yellow',
  closed: 'gray',
};

function timeLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function dayLabel(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
}

function statusTick(status: string): string {
  return { pending: '🕓', sent: '✓', delivered: '✓✓', read: '✓✓', failed: '⚠' }[status] ?? '';
}

export default function ChatsPage() {
  const [items, setItems] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);
  const [meTeamId, setMeTeamId] = useState<string | null>(null);
  const load = useCallback(async (f: string, search: string) => {
    setLoading(true);
    const params = new URLSearchParams({ filter: f });
    if (search) params.set('q', search);
    const res = await fetch(`/api/conversations?${params.toString()}`);
    if (res.ok) setItems((await res.json()).conversations);
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(filter, q), 300);
    return () => clearTimeout(t);
  }, [filter, q, load]);

  async function selectConversation(id: string) {
    setSelectedId(id);
    setDetailLoading(true);
    const res = await fetch(`/api/conversations/${id}`);
    setDetail(res.ok ? (await res.json()).conversation : null);
    setDetailLoading(false);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/auth/me');
      if (active && res.ok) {
        const u = (await res.json()).user;
        setMeId(u?.id ?? null);
        setMeTeamId(u?.teamId ?? null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useInboxRealtime({
    userId: meId,
    teamId: meTeamId,
    conversationId: selectedId,
    onInboxRefresh: () => load(filter, q),
    onThreadRefresh: () => {
      if (selectedId) selectConversation(selectedId);
    },
    onNotify: () => {
      playBeep();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('Pesan baru', { body: 'Ada pesan WhatsApp baru di inbox.' });
      }
    },
  });

  return (
    <Flex h="calc(100vh - 56px - 32px)" gap={0} style={{ overflow: 'hidden' }}>
      {/* Left: list */}
      <Stack w={{ base: '100%', sm: 320 }} gap="xs" p="xs" style={{ borderRight: '1px solid var(--mantine-color-default-border)' }}>
        <Title order={4}>Chats</Title>
        <SegmentedControl
          size="xs"
          fullWidth
          value={filter}
          onChange={setFilter}
          data={[
            { value: 'all', label: 'Semua' },
            { value: 'unanswered', label: 'Belum' },
            { value: 'mine', label: 'Saya' },
            { value: 'ai', label: 'AI' },
          ]}
        />
        <TextInput
          size="xs"
          placeholder="Cari nama, nomor, pesan…"
          leftSection={<IconSearch size={14} />}
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
        />
        <ScrollArea style={{ flex: 1 }}>
          {loading ? (
            <Center p="md">
              <Loader size="sm" />
            </Center>
          ) : items.length === 0 ? (
            <Text c="dimmed" size="sm" p="sm">
              Tidak ada percakapan.
            </Text>
          ) : (
            <Stack gap={4}>
              {items.map((c) => (
                <UnstyledButton
                  key={c.id}
                  onClick={() => selectConversation(c.id)}
                  p="xs"
                  style={{
                    borderRadius: 8,
                    background:
                      selectedId === c.id ? 'var(--mantine-color-default-hover)' : undefined,
                  }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Text fw={600} size="sm" truncate>
                      {c.contactName || c.phoneE164 || 'Tanpa nama'}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {timeLabel(c.lastMessageAt)}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" truncate>
                    {c.snippet ?? '—'}
                  </Text>
                  <Group gap={4} mt={2}>
                    {c.teamName && (
                      <Badge size="xs" variant="light">
                        {c.teamName}
                      </Badge>
                    )}
                    {c.handledBy === 'ai' && (
                      <Badge size="xs" color="grape" variant="light">
                        AI
                      </Badge>
                    )}
                    {c.unreadCount > 0 && (
                      <Badge size="xs" color="red" circle>
                        {c.unreadCount}
                      </Badge>
                    )}
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>
          )}
        </ScrollArea>
      </Stack>

      {/* Center: thread */}
      <Flex direction="column" style={{ flex: 1, minWidth: 0 }} visibleFrom="sm">
        {!selectedId ? (
          <Center h="100%">
            <Text c="dimmed">Pilih percakapan untuk melihat thread.</Text>
          </Center>
        ) : detailLoading || !detail ? (
          <Center h="100%">
            <Loader />
          </Center>
        ) : (
          <>
            <Group p="sm" justify="space-between" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
              <div>
                <Text fw={600}>{detail.contactName || detail.phoneE164}</Text>
                <Group gap={6}>
                  <Text size="xs" c="dimmed">
                    {detail.phoneE164}
                  </Text>
                  {detail.channelProvider && (
                    <Badge size="xs" color={detail.channelProvider === 'cloud_api' ? 'green' : 'yellow'} variant="light">
                      {detail.channelProvider === 'cloud_api' ? 'Resmi · Cloud API' : 'QR · Baileys'}
                    </Badge>
                  )}
                </Group>
              </div>
              <Badge color={STATUS_COLOR[detail.status] ?? 'gray'} variant="light">
                {detail.status}
              </Badge>
            </Group>

            <ScrollArea style={{ flex: 1 }} p="md">
              <Thread messages={detail.messages} />
            </ScrollArea>

            <Composer
              conversationId={detail.id}
              contactName={detail.contactName}
              channelName={detail.channelName}
              channelProvider={detail.channelProvider}
              onSent={() => {
                selectConversation(detail.id);
                load(filter, q);
              }}
            />
          </>
        )}
      </Flex>

      {/* Right: contact panel + actions */}
      {detail && (
        <RightPanel
          key={detail.id}
          detail={detail}
          onChanged={() => {
            selectConversation(detail.id);
            load(filter, q);
          }}
        />
      )}
    </Flex>
  );
}

function Thread({ messages }: { messages: ThreadMessage[] }) {
  if (messages.length === 0) {
    return <Text c="dimmed">Belum ada pesan.</Text>;
  }

  return (
    <Stack gap="xs">
      {messages.map((m, i) => {
        const day = dayLabel(m.createdAt);
        const prevDay = i > 0 ? dayLabel(messages[i - 1].createdAt) : null;
        const showDay = day !== prevDay;
        const outgoing = m.direction === 'out';
        const isAi = m.senderType === 'ai';
        const isSystem = m.senderType === 'system';
        const isNote = m.senderType === 'note';

        return (
          <div key={m.id}>
            {showDay && (
              <Center my="xs">
                <Badge variant="light" color="gray" size="sm">
                  {day}
                </Badge>
              </Center>
            )}
            {isSystem ? (
              <Center>
                <Text size="xs" c="dimmed" fs="italic">
                  {m.body}
                </Text>
              </Center>
            ) : isNote ? (
              <Flex justify="flex-start">
                <Paper radius="md" p="xs" maw="75%" bg="yellow.1" c="dark.6">
                  <Badge size="xs" color="yellow" variant="filled" mb={4}>
                    Catatan internal
                  </Badge>
                  <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                    {m.body}
                  </Text>
                  <Text size="xs" c="dimmed" ta="right">
                    {timeLabel(m.createdAt)}
                  </Text>
                </Paper>
              </Flex>
            ) : (
              <Flex justify={outgoing ? 'flex-end' : 'flex-start'}>
                <Paper
                  shadow="xs"
                  radius="md"
                  p="xs"
                  maw="75%"
                  bg={outgoing ? (isAi ? 'grape.6' : 'teal.6') : 'var(--mantine-color-default-hover)'}
                  c={outgoing ? 'white' : undefined}
                >
                  {isAi && (
                    <Badge size="xs" color="grape" variant="white" mb={4}>
                      AI
                    </Badge>
                  )}
                  <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                    {m.body ?? `[${m.type}]`}
                  </Text>
                  <Group gap={4} justify="flex-end">
                    <Text size="xs" c={outgoing ? 'gray.2' : 'dimmed'}>
                      {timeLabel(m.createdAt)}
                    </Text>
                    {outgoing && (
                      <Text size="xs" c={m.status === 'read' ? 'blue.2' : 'gray.2'}>
                        {statusTick(m.status)}
                      </Text>
                    )}
                  </Group>
                </Paper>
              </Flex>
            )}
          </div>
        );
      })}
    </Stack>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm">{value}</Text>
    </div>
  );
}

type NamedId = { id: string; name: string };
type LabelItem = { id: string; name: string; color: string };

function RightPanel({ detail, onChanged }: { detail: ConversationDetail; onChanged: () => void }) {
  const [meId, setMeId] = useState('');
  const [teams, setTeams] = useState<NamedId[]>([]);
  const [agents, setAgents] = useState<NamedId[]>([]);
  const [allLabels, setAllLabels] = useState<LabelItem[]>([]);
  const [contactLabels, setContactLabels] = useState<LabelItem[]>([]);
  const [busy, setBusy] = useState(false);

  const loadLabels = useCallback(async () => {
    const res = await fetch(`/api/contacts/${detail.contactId}/labels`);
    if (res.ok) setContactLabels((await res.json()).labels ?? []);
  }, [detail.contactId]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [me, tm, ag, lb] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/teams'),
        fetch(`/api/conversations/${detail.id}/agents`),
        fetch('/api/labels'),
      ]);
      if (!active) return;
      if (me.ok) setMeId((await me.json()).user?.id ?? '');
      if (tm.ok) setTeams((await tm.json()).teams ?? []);
      if (ag.ok) setAgents((await ag.json()).agents ?? []);
      if (lb.ok) setAllLabels((await lb.json()).labels ?? []);
      await loadLabels();
    })();
    return () => {
      active = false;
    };
  }, [detail.id, loadLabels]);

  async function action(body: Record<string, string>) {
    setBusy(true);
    const res = await fetch(`/api/conversations/${detail.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.ok) onChanged();
  }

  async function addLabel(labelId: string) {
    await fetch(`/api/contacts/${detail.contactId}/labels`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ labelId }),
    });
    loadLabels();
  }

  async function removeLabel(labelId: string) {
    await fetch(`/api/contacts/${detail.contactId}/labels`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ labelId }),
    });
    loadLabels();
  }

  const assigneeName = agents.find((a) => a.id === detail.assigneeId)?.name ?? null;
  const otherTeams = teams.filter((t) => t.id !== detail.teamId);
  const availableLabels = allLabels.filter((l) => !contactLabels.some((c) => c.id === l.id));

  return (
    <Stack w={300} p="sm" gap="xs" visibleFrom="md" style={{ borderLeft: '1px solid var(--mantine-color-default-border)', overflowY: 'auto' }}>
      <Title order={5}>Profil</Title>
      <Field label="Nama" value={detail.contactName || '—'} />
      <Field label="Nomor" value={detail.phoneE164 || '—'} />
      <Field label="Tim" value={detail.teamName || '—'} />
      <Field label="Nomor masuk" value={detail.channelName || '—'} />

      <Divider my={4} />
      <Text fw={600} size="sm">Status</Text>
      <Select
        size="xs"
        value={detail.status}
        onChange={(v) => v && action({ action: 'status', status: v })}
        data={[
          { value: 'new', label: 'Baru' },
          { value: 'open', label: 'Terbuka' },
          { value: 'waiting', label: 'Menunggu pelanggan' },
          { value: 'closed', label: 'Selesai' },
        ]}
        disabled={busy}
      />
      <Button size="xs" variant="light" color="gray" disabled={busy || detail.status === 'closed'} onClick={() => action({ action: 'status', status: 'closed' })}>
        Tandai selesai
      </Button>

      <Divider my={4} />
      <Text fw={600} size="sm">Penanggung jawab</Text>
      <Text size="sm">{assigneeName ?? (detail.assigneeId ? 'Agen lain' : 'Belum ditugaskan')}</Text>
      <Button size="xs" disabled={busy || detail.assigneeId === meId} onClick={() => action({ action: 'assign', assigneeId: meId })}>
        Ambil
      </Button>
      <Select
        size="xs"
        placeholder="Oper ke agen"
        data={agents.map((a) => ({ value: a.id, label: a.name }))}
        onChange={(v) => v && action({ action: 'assign', assigneeId: v })}
        disabled={busy}
        searchable
      />
      <Select
        size="xs"
        placeholder="Oper ke tim"
        data={otherTeams.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(v) => v && action({ action: 'transfer', teamId: v })}
        disabled={busy}
      />
      <Select
        size="xs"
        placeholder="Buka untuk tim lain"
        data={otherTeams.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(v) => v && action({ action: 'open_for_team', teamId: v })}
        disabled={busy}
      />

      <Divider my={4} />
      <Text fw={600} size="sm">Label</Text>
      <Group gap={4}>
        {contactLabels.length === 0 && (
          <Text size="xs" c="dimmed">
            Belum ada label.
          </Text>
        )}
        {contactLabels.map((l) => (
          <Badge
            key={l.id}
            variant="light"
            style={{ backgroundColor: l.color + '22', color: l.color }}
            rightSection={<CloseButton size="xs" onClick={() => removeLabel(l.id)} aria-label="Hapus label" />}
          >
            {l.name}
          </Badge>
        ))}
      </Group>
      {availableLabels.length > 0 && (
        <Select
          size="xs"
          placeholder="Tambah label"
          data={availableLabels.map((l) => ({ value: l.id, label: l.name }))}
          onChange={(v) => v && addLabel(v)}
          searchable
        />
      )}
    </Stack>
  );
}

function Composer({
  conversationId,
  contactName,
  channelName,
  channelProvider,
  onSent,
}: {
  conversationId: string;
  contactName: string | null;
  channelName: string | null;
  channelProvider: string | null;
  onSent: () => void;
}) {
  const [mode, setMode] = useState('reply');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState<QuickReply[]>([]);
  const [agentName, setAgentName] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [draft, setDraft] = useState<{ id: string; body: string; source: string } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [tplRes, meRes, draftRes] = await Promise.all([
        fetch('/api/templates'),
        fetch('/api/auth/me'),
        fetch(`/api/conversations/${conversationId}/ai-suggest`),
      ]);
      if (!active) return;
      if (tplRes.ok) setTemplates((await tplRes.json()).templates ?? []);
      if (meRes.ok) setAgentName((await meRes.json()).user?.name ?? '');
      if (draftRes.ok) setDraft((await draftRes.json()).draft ?? null);
    })();
    return () => {
      active = false;
    };
  }, [conversationId]);

  async function suggest() {
    if (suggesting) return;
    setSuggesting(true);
    setError('');
    const res = await fetch(`/api/conversations/${conversationId}/ai-suggest`, { method: 'POST' });
    setSuggesting(false);
    if (res.ok) {
      setDraft((await res.json()).draft ?? null);
    } else {
      setError((await res.json().catch(() => ({})))?.message ?? 'Gagal membuat draf AI.');
    }
  }

  function useDraft() {
    if (draft) setText(draft.body);
    setDraft(null);
  }

  async function discardDraft() {
    setDraft(null);
    await fetch(`/api/conversations/${conversationId}/ai-suggest`, { method: 'DELETE' });
  }

  const showTemplates = mode === 'reply' && text.startsWith('/');
  const query = text.slice(1).toLowerCase();
  const matches = templates
    .filter((t) => (t.shortcut ?? '').toLowerCase().includes(query) || t.title.toLowerCase().includes(query))
    .slice(0, 6);

  function pickTemplate(t: QuickReply) {
    setText(applyTemplate(t.body, { nama: contactName ?? '', agen: agentName }));
    void fetch(`/api/templates/${t.id}/use`, { method: 'POST' });
  }

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    const url =
      mode === 'reply'
        ? `/api/conversations/${conversationId}/messages`
        : `/api/conversations/${conversationId}/notes`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    });
    setSending(false);
    if (res.ok) {
      setText('');
      onSent();
    } else {
      setError((await res.json().catch(() => ({})))?.message ?? 'Gagal mengirim.');
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <Box p="sm" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
      <Group justify="space-between" mb={6}>
        <SegmentedControl
          size="xs"
          value={mode}
          onChange={setMode}
          data={[
            { value: 'reply', label: 'Balas' },
            { value: 'note', label: 'Catatan internal' },
          ]}
        />
        {mode === 'reply' && channelName && (
          <Group gap={6}>
            <Text size="xs" c="dimmed">
              Membalas dari: {channelName}
            </Text>
            <Badge size="xs" color={channelProvider === 'cloud_api' ? 'green' : 'yellow'} variant="light">
              {channelProvider === 'cloud_api' ? 'Resmi · Cloud API' : 'QR · Baileys'}
            </Badge>
          </Group>
        )}
      </Group>
      {error && (
        <Alert color="red" mb={6} variant="light">
          {error}
        </Alert>
      )}
      {mode === 'reply' && draft && (
        <Alert color="violet" mb={6} variant="light" p="xs">
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <div style={{ minWidth: 0 }}>
              <Text size="xs" fw={600}>
                Draf AI {draft.source === 'auto' ? '(otomatis)' : ''}
              </Text>
              <Text size="xs" c="dimmed" lineClamp={3} style={{ whiteSpace: 'pre-wrap' }}>
                {draft.body}
              </Text>
            </div>
            <Group gap={4} wrap="nowrap">
              <Button size="compact-xs" variant="light" color="violet" onClick={useDraft}>
                Pakai
              </Button>
              <Button size="compact-xs" variant="subtle" color="gray" onClick={discardDraft}>
                Buang
              </Button>
            </Group>
          </Group>
        </Alert>
      )}
      <Popover opened={showTemplates && matches.length > 0} position="top-start" width="target">
        <Popover.Target>
          <Textarea
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
            onKeyDown={onKeyDown}
            placeholder={
              mode === 'reply'
                ? 'Ketik balasan…  ( / untuk quick reply · Enter kirim · Shift+Enter baris baru )'
                : 'Catatan internal (tidak terkirim ke pelanggan)'
            }
            autosize
            minRows={1}
            maxRows={6}
          />
        </Popover.Target>
        <Popover.Dropdown p={4}>
          <Stack gap={2}>
            {matches.map((t) => (
              <UnstyledButton key={t.id} p="xs" onClick={() => pickTemplate(t)} style={{ borderRadius: 6 }}>
                <Text size="sm" fw={600}>
                  {t.shortcut} · {t.title}
                </Text>
                <Text size="xs" c="dimmed" truncate>
                  {t.body}
                </Text>
              </UnstyledButton>
            ))}
          </Stack>
        </Popover.Dropdown>
      </Popover>
      <Group justify="space-between" mt={6}>
        {mode === 'reply' ? (
          <Button size="xs" variant="light" color="violet" onClick={suggest} loading={suggesting}>
            Sarankan AI
          </Button>
        ) : (
          <span />
        )}
        <Button size="xs" onClick={send} loading={sending} color={mode === 'note' ? 'yellow' : undefined}>
          {mode === 'reply' ? 'Kirim' : 'Simpan catatan'}
        </Button>
      </Group>
    </Box>
  );
}
