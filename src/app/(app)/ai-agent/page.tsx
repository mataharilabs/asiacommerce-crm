'use client';

import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  PasswordInput,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';

type ProviderConfig = {
  provider: 'anthropic' | 'openai' | 'google';
  label: string;
  enabled: boolean;
  hasKey: boolean;
  chatModel: string;
  embeddingModel: string;
  supportsEmbedding: boolean;
};

type Draft = { enabled: boolean; chatModel: string; embeddingModel: string; apiKey: string };

export default function AiAgentPage() {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [defaults, setDefaults] = useState<{ chatProvider: string | null; embeddingProvider: string | null }>({ chatProvider: null, embeddingProvider: null });
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function reload() {
    const res = await fetch('/api/ai/providers');
    if (res.status === 403) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    if (res.ok) {
      const d = await res.json();
      setProviders(d.providers);
      setDefaults(d.defaults);
      setDrafts(
        Object.fromEntries(
          d.providers.map((p: ProviderConfig) => [
            p.provider,
            { enabled: p.enabled, chatModel: p.chatModel, embeddingModel: p.embeddingModel, apiKey: '' },
          ]),
        ),
      );
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/ai/providers');
      if (!active) return;
      if (res.status === 403) {
        setForbidden(true);
        setLoading(false);
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setProviders(d.providers);
        setDefaults(d.defaults);
        setDrafts(
          Object.fromEntries(
            d.providers.map((p: ProviderConfig) => [
              p.provider,
              { enabled: p.enabled, chatModel: p.chatModel, embeddingModel: p.embeddingModel, apiKey: '' },
            ]),
          ),
        );
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  function patch(provider: string, change: Partial<Draft>) {
    setDrafts((d) => ({ ...d, [provider]: { ...d[provider], ...change } }));
  }

  async function save(provider: string) {
    setBusy(provider);
    setNotice('');
    const draft = drafts[provider];
    const res = await fetch('/api/ai/providers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        enabled: draft.enabled,
        chatModel: draft.chatModel,
        embeddingModel: draft.embeddingModel,
        apiKey: draft.apiKey || undefined,
      }),
    });
    setBusy(null);
    if (res.ok) {
      setNotice(`Provider ${provider} disimpan.`);
      reload();
    } else {
      setNotice('Gagal menyimpan.');
    }
  }

  async function test(provider: string) {
    setBusy(provider);
    setNotice('');
    const res = await fetch('/api/ai/providers/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    const d = await res.json().catch(() => ({ ok: false }));
    setBusy(null);
    setNotice(d.ok ? `✅ ${provider}: koneksi berhasil.` : `❌ ${provider}: ${d.error ?? 'gagal'}`);
  }

  async function saveDefaults(change: { chatProvider?: string; embeddingProvider?: string }) {
    await fetch('/api/ai/defaults', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
    });
    setDefaults((d) => ({ ...d, ...change }));
  }

  if (loading) return <Loader />;
  if (forbidden)
    return (
      <Stack gap="xs">
        <Title order={2}>AI Agent</Title>
        <Text c="dimmed">Hanya admin yang bisa mengatur provider AI.</Text>
      </Stack>
    );

  const enabled = providers.filter((p) => drafts[p.provider]?.enabled);

  return (
    <Stack gap="md">
      <Title order={2}>AI Agent — Provider</Title>
      <Text c="dimmed" size="sm">
        Atur penyedia model (key tersimpan terenkripsi). Konfigurasi agent & basis pengetahuan menyusul di slice berikutnya.
      </Text>

      {notice && (
        <Alert variant="light" withCloseButton onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {providers.map((p) => {
        const draft = drafts[p.provider];
        if (!draft) return null;
        return (
          <Card key={p.provider} withBorder radius="md" padding="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <Group gap="xs">
                  <Text fw={600}>{p.label}</Text>
                  {p.hasKey ? (
                    <Badge color="green" variant="light">key tersimpan</Badge>
                  ) : (
                    <Badge color="gray" variant="light">belum ada key</Badge>
                  )}
                  {!p.supportsEmbedding && (
                    <Badge color="yellow" variant="light">tanpa embedding</Badge>
                  )}
                </Group>
                <Button
                  size="xs"
                  variant={draft.enabled ? 'filled' : 'default'}
                  onClick={() => patch(p.provider, { enabled: !draft.enabled })}
                >
                  {draft.enabled ? 'Aktif' : 'Nonaktif'}
                </Button>
              </Group>
              <PasswordInput
                label="API key"
                placeholder={p.hasKey ? '•••••••• (tersimpan — isi untuk mengganti)' : 'Tempel API key'}
                value={draft.apiKey}
                onChange={(e) => patch(p.provider, { apiKey: e.currentTarget.value })}
              />
              <Group grow>
                <TextInput label="Model chat" value={draft.chatModel} onChange={(e) => patch(p.provider, { chatModel: e.currentTarget.value })} />
                {p.supportsEmbedding && (
                  <TextInput label="Model embedding (1536-dim)" value={draft.embeddingModel} onChange={(e) => patch(p.provider, { embeddingModel: e.currentTarget.value })} />
                )}
              </Group>
              <Group>
                <Button size="xs" onClick={() => save(p.provider)} loading={busy === p.provider}>
                  Simpan
                </Button>
                <Button size="xs" variant="default" onClick={() => test(p.provider)} loading={busy === p.provider} disabled={!p.hasKey && !draft.apiKey}>
                  Uji koneksi
                </Button>
              </Group>
            </Stack>
          </Card>
        );
      })}

      <Card withBorder radius="md" padding="md">
        <Stack gap="sm">
          <Text fw={600}>Default</Text>
          <Group grow>
            <Select
              label="Provider chat default"
              data={enabled.map((p) => ({ value: p.provider, label: p.label }))}
              value={defaults.chatProvider}
              onChange={(v) => v && saveDefaults({ chatProvider: v })}
            />
            <Select
              label="Provider embedding default"
              data={enabled.filter((p) => p.supportsEmbedding).map((p) => ({ value: p.provider, label: p.label }))}
              value={defaults.embeddingProvider}
              onChange={(v) => v && saveDefaults({ embeddingProvider: v })}
            />
          </Group>
          <Text size="xs" c="dimmed">
            Embedding harus 1536 dimensi agar cocok dengan basis pengetahuan (mis. OpenAI text-embedding-3-small).
          </Text>
        </Stack>
      </Card>
    </Stack>
  );
}
