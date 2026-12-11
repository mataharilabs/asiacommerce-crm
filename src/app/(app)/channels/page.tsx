'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  Image,
  Loader,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconCopy, IconPlus, IconRefresh, IconTrash } from '@tabler/icons-react';
import type { ChannelView } from '@/lib/channel-view';

type Team = { id: string; name: string };

const MAX_WHATSAPP_CHANNELS = 2;

const STATUS_COLOR: Record<string, string> = {
  connected: 'green',
  disconnected: 'red',
  pending_qr: 'yellow',
};

const STATUS_LABEL: Record<string, string> = {
  connected: 'Tersambung',
  disconnected: 'Terputus',
  pending_qr: 'Menunggu QR',
};

function MethodBadge({ provider }: { provider: string }) {
  return provider === 'cloud_api' ? (
    <Badge color="green" variant="light">
      Resmi · Cloud API
    </Badge>
  ) : (
    <Badge color="yellow" variant="light">
      QR · Baileys
    </Badge>
  );
}

export default function ChannelsPage() {
  const [channels, setChannels] = useState<ChannelView[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, { open, close }] = useDisclosure(false);
  const [reconnectId, setReconnectId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/channels');
    if (res.ok) setChannels((await res.json()).channels);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [chRes, tmRes] = await Promise.all([fetch('/api/channels'), fetch('/api/teams')]);
      if (!active) return;
      if (chRes.ok) setChannels((await chRes.json()).channels);
      if (tmRes.ok) setTeams((await tmRes.json()).teams ?? []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function disconnect(id: string) {
    await fetch(`/api/channels/${id}/logout`, { method: 'POST' });
    refresh();
  }

  async function remove(id: string) {
    if (!window.confirm('Hapus channel ini? Tindakan permanen dan hanya untuk channel yang gagal/batal disambungkan.')) {
      return;
    }
    const res = await fetch(`/api/channels/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      window.alert((await res.json().catch(() => ({})))?.message ?? 'Gagal menghapus channel.');
    }
    refresh();
  }

  const waCount = channels.filter((c) => c.type === 'whatsapp').length;
  const atCap = waCount >= MAX_WHATSAPP_CHANNELS;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start">
        <Title order={2}>Channels</Title>
        <Stack gap={4} align="flex-end">
          <Button leftSection={<IconPlus size={16} />} onClick={open} disabled={atCap}>
            Tambah nomor
          </Button>
          {atCap && (
            <Text size="xs" c="dimmed">
              Maksimal {MAX_WHATSAPP_CHANNELS} nomor WhatsApp — putuskan salah satu dulu.
            </Text>
          )}
        </Stack>
      </Group>

      {loading ? (
        <Loader />
      ) : channels.length === 0 ? (
        <Text c="dimmed">Belum ada nomor. Klik “Tambah nomor” untuk menyambungkan WhatsApp.</Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {channels.map((c) => (
            <Card key={c.id} withBorder radius="md" padding="md">
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text fw={600}>{c.name}</Text>
                  <Badge color={STATUS_COLOR[c.status] ?? 'gray'} variant="dot">
                    {STATUS_LABEL[c.status] ?? c.status}
                  </Badge>
                </Group>
                <Text size="sm" c="dimmed">
                  {c.phoneE164 ?? 'Nomor belum terdeteksi'}
                </Text>
                <MethodBadge provider={c.provider} />
                <Group gap="xs">
                  {c.status !== 'connected' && (
                    <Button variant="light" size="xs" onClick={() => setReconnectId(c.id)}>
                      Sambungkan
                    </Button>
                  )}
                  {c.status !== 'disconnected' && (
                    <Button variant="light" color="red" size="xs" onClick={() => disconnect(c.id)}>
                      Putuskan
                    </Button>
                  )}
                  <Button
                    variant="subtle"
                    color="red"
                    size="xs"
                    leftSection={<IconTrash size={14} />}
                    onClick={() => remove(c.id)}
                  >
                    Hapus
                  </Button>
                </Group>
              </Stack>
            </Card>
          ))}
          <Card withBorder radius="md" padding="md" style={{ borderStyle: 'dashed', opacity: 0.7 }}>
            <Stack gap="xs">
              <Text fw={600}>Instagram</Text>
              <Badge variant="light" color="gray">
                Fase 2
              </Badge>
              <Text size="sm" c="dimmed">
                Akan tersedia nanti.
              </Text>
            </Stack>
          </Card>
        </SimpleGrid>
      )}

      <AddNumberModal opened={opened} onClose={close} teams={teams} onDone={refresh} />
      <ReconnectModal channelId={reconnectId} onClose={() => setReconnectId(null)} onDone={refresh} />
    </Stack>
  );
}

function ReconnectModal({
  channelId,
  onClose,
  onDone,
}: {
  channelId: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState('pending_qr');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!channelId) return;
    const tick = async () => {
      const res = await fetch(`/api/channels/${channelId}/qr`);
      if (res.ok) {
        const d = await res.json();
        setQr(d.qr ?? null);
        setState(d.state);
        if (d.state === 'connected' && pollRef.current) {
          clearInterval(pollRef.current);
          onDone();
        }
      }
    };
    tick();
    pollRef.current = setInterval(tick, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [channelId, onDone]);

  return (
    <Modal opened={channelId !== null} onClose={onClose} title="Sambungkan WhatsApp" size="md">
      {state === 'connected' ? (
        <Alert color="green">Tersambung! Nomor siap dipakai.</Alert>
      ) : qr ? (
        <Stack align="center" gap="xs">
          <Text size="sm" c="dimmed">
            Scan QR dari WhatsApp → Perangkat tertaut
          </Text>
          {qr.startsWith('data:') ? <Image src={qr} alt="QR" w={240} h={240} /> : <Code block>{qr}</Code>}
          <Group gap={6}>
            <Loader size="xs" />
            <Text size="xs" c="dimmed">
              Menunggu pemindaian…
            </Text>
          </Group>
        </Stack>
      ) : (
        <Group gap={6}>
          <Loader size="xs" />
          <Text size="sm" c="dimmed">
            Mengambil QR dari gateway…
          </Text>
        </Group>
      )}
    </Modal>
  );
}

function AddNumberModal({
  opened,
  onClose,
  teams,
  onDone,
}: {
  opened: boolean;
  onClose: () => void;
  teams: Team[];
  onDone: () => void;
}) {
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [gatewayUrl, setGatewayUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [created, setCreated] = useState<{ id: string; webhookUrl: string; webhookSecret: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState<string>('pending_qr');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const reset = useCallback(() => {
    setName('');
    setTeamId(null);
    setGatewayUrl('');
    setApiKey('');
    setError('');
    setCreated(null);
    setQr(null);
    setState('pending_qr');
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  useEffect(() => {
    if (!created) return;
    const tick = async () => {
      const res = await fetch(`/api/channels/${created.id}/qr`);
      if (res.ok) {
        const d = await res.json();
        setQr(d.qr ?? null);
        setState(d.state);
        if (d.state === 'connected' && pollRef.current) {
          clearInterval(pollRef.current);
          onDone();
        }
      }
    };
    tick();
    pollRef.current = setInterval(tick, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [created, onDone]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    const res = await fetch('/api/channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, teamId, provider: 'baileys', gatewayUrl, apiKey }),
    });
    setSubmitting(false);
    if (res.status === 201) {
      const d = await res.json();
      setCreated({ id: d.channel.id, webhookUrl: d.webhookUrl, webhookSecret: d.webhookSecret });
      onDone();
    } else {
      setError((await res.json().catch(() => ({})))?.message ?? 'Gagal menambah nomor.');
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Tambah nomor WhatsApp"
      size="lg"
    >
      {!created ? (
        <form onSubmit={submit}>
          <Stack gap="sm">
            <Alert color="yellow" variant="light">
              Metode <b>Baileys (QR)</b> berisiko diblokir WhatsApp. Gunakan untuk nomor non-kritis.
              Cloud API resmi tersedia di Fase 1c.
            </Alert>
            {error && <Alert color="red">{error}</Alert>}
            <TextInput label="Nama nomor" required value={name} onChange={(e) => setName(e.currentTarget.value)} />
            <Select
              label="Tim"
              required
              data={teams.map((t) => ({ value: t.id, label: t.name }))}
              value={teamId}
              onChange={setTeamId}
            />
            <TextInput
              label="URL gateway"
              placeholder="https://wa-gateway-xxx.up.railway.app"
              required
              value={gatewayUrl}
              onChange={(e) => setGatewayUrl(e.currentTarget.value)}
            />
            <TextInput
              label="API key gateway"
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.currentTarget.value)}
            />
            <Button type="submit" loading={submitting} disabled={!teamId}>
              Buat & tampilkan QR
            </Button>
          </Stack>
        </form>
      ) : (
        <Stack gap="sm">
          <Alert color="blue" variant="light">
            Salin URL & secret webhook ini ke instance gateway (WEBHOOK_URL / WEBHOOK_SECRET).
          </Alert>
          <WebhookField label="Webhook URL" value={created.webhookUrl} />
          <WebhookField label="Webhook secret" value={created.webhookSecret} />

          {state === 'connected' ? (
            <Alert color="green">Tersambung! Nomor siap dipakai.</Alert>
          ) : qr ? (
            <Stack align="center" gap="xs">
              <Text size="sm" c="dimmed">
                Scan QR dari WhatsApp → Perangkat tertaut
              </Text>
              {qr.startsWith('data:') ? (
                <Image src={qr} alt="QR" w={240} h={240} />
              ) : (
                <Code block>{qr}</Code>
              )}
              <Group gap={6}>
                <Loader size="xs" />
                <Text size="xs" c="dimmed">
                  Menunggu pemindaian…
                </Text>
              </Group>
            </Stack>
          ) : (
            <Group gap={6}>
              <Loader size="xs" />
              <Text size="sm" c="dimmed">
                Mengambil QR dari gateway…
              </Text>
            </Group>
          )}
        </Stack>
      )}
    </Modal>
  );
}

function WebhookField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Group gap="xs" wrap="nowrap">
        <Code style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</Code>
        <CopyButton value={value}>
          {({ copied, copy }) => (
            <ActionIcon variant="light" color={copied ? 'green' : 'gray'} onClick={copy}>
              {copied ? <IconRefresh size={16} /> : <IconCopy size={16} />}
            </ActionIcon>
          )}
        </CopyButton>
      </Group>
    </div>
  );
}
