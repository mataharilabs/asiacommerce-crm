'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Center,
  Flex,
  Group,
  Loader,
  Paper,
  Popover,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';

type QuickReply = { id: string; shortcut: string | null; title: string; body: string };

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
  contactName: string | null;
  phoneE164: string | null;
  teamName: string | null;
  channelName: string | null;
  channelProvider: string | null;
  status: string;
  handledBy: string;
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

      {/* Right: contact panel */}
      {detail && (
        <Stack w={280} p="sm" visibleFrom="md" style={{ borderLeft: '1px solid var(--mantine-color-default-border)' }}>
          <Title order={5}>Profil</Title>
          <Field label="Nama" value={detail.contactName || '—'} />
          <Field label="Nomor" value={detail.phoneE164 || '—'} />
          <Field label="Tim" value={detail.teamName || '—'} />
          <Field label="Nomor masuk" value={detail.channelName || '—'} />
          <Field label="Status" value={detail.status} />
          <Field label="Ditangani" value={detail.handledBy === 'ai' ? 'AI' : 'Manusia'} />
          <Text size="xs" c="dimmed" mt="md">
            Aksi (Ambil/Oper/Selesai), label, dan assignee di slice B3.
          </Text>
        </Stack>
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

  useEffect(() => {
    let active = true;
    (async () => {
      const [tplRes, meRes] = await Promise.all([fetch('/api/templates'), fetch('/api/auth/me')]);
      if (!active) return;
      if (tplRes.ok) setTemplates((await tplRes.json()).templates ?? []);
      if (meRes.ok) setAgentName((await meRes.json()).user?.name ?? '');
    })();
    return () => {
      active = false;
    };
  }, []);

  const showTemplates = mode === 'reply' && text.startsWith('/');
  const query = text.slice(1).toLowerCase();
  const matches = templates
    .filter((t) => (t.shortcut ?? '').toLowerCase().includes(query) || t.title.toLowerCase().includes(query))
    .slice(0, 6);

  function pickTemplate(t: QuickReply) {
    setText(applyTemplate(t.body, { nama: contactName ?? '', agen: agentName }));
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
      <Group justify="flex-end" mt={6}>
        <Button size="xs" onClick={send} loading={sending} color={mode === 'note' ? 'yellow' : undefined}>
          {mode === 'reply' ? 'Kirim' : 'Simpan catatan'}
        </Button>
      </Group>
    </Box>
  );
}
