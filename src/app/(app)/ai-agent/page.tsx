'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  PasswordInput,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';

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

const PROVIDER_OPTIONS = [
  { value: 'anthropic', label: 'Claude (Anthropic)' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'google', label: 'Google Gemini' },
];

const MODE_OPTIONS = [
  { value: 'off', label: 'Nonaktif' },
  { value: 'draft', label: 'Draf — perlu persetujuan agen' },
  { value: 'auto', label: 'Auto-kirim' },
];

export default function AiAgentPage() {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [defaults, setDefaults] = useState<{ chatProvider: string | null; embeddingProvider: string | null }>({ chatProvider: null, embeddingProvider: null });
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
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
  }, []);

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
        <Text c="dimmed">Hanya admin yang bisa mengatur AI Agent.</Text>
      </Stack>
    );

  const enabled = providers.filter((p) => drafts[p.provider]?.enabled);

  return (
    <Stack gap="md">
      <Title order={2}>AI Agent</Title>

      <Tabs defaultValue="provider">
        <Tabs.List>
          <Tabs.Tab value="provider">Provider</Tabs.Tab>
          <Tabs.Tab value="agent">Agent</Tabs.Tab>
          <Tabs.Tab value="knowledge">Knowledge</Tabs.Tab>
          <Tabs.Tab value="tester">Tester</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="provider" pt="md">
          <Stack gap="md">
            <Text c="dimmed" size="sm">
              Atur penyedia model (API key tersimpan terenkripsi).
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
        </Tabs.Panel>

        <Tabs.Panel value="agent" pt="md">
          <AgentSettings />
        </Tabs.Panel>

        <Tabs.Panel value="knowledge" pt="md">
          <KnowledgeSettings />
        </Tabs.Panel>

        <Tabs.Panel value="tester" pt="md">
          <TesterPanel />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

type Team = { id: string; name: string };
type AgentView = {
  teamId: string;
  name: string;
  persona: string;
  chatProvider: string | null;
  chatModel: string | null;
  mode: string;
  autoRun: boolean;
  configured: boolean;
};

function AgentSettings() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [drafts, setDrafts] = useState<Record<string, AgentView>>({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/ai/agents');
    if (res.ok) {
      const d = await res.json();
      setTeams(d.teams);
      setDrafts(Object.fromEntries((d.agents as AgentView[]).map((a) => [a.teamId, a])));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/ai/agents');
      if (!active) return;
      if (res.ok) {
        const d = await res.json();
        setTeams(d.teams);
        setDrafts(Object.fromEntries((d.agents as AgentView[]).map((a) => [a.teamId, a])));
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  function patch(teamId: string, change: Partial<AgentView>) {
    setDrafts((d) => ({ ...d, [teamId]: { ...d[teamId], ...change } }));
  }

  async function save(teamId: string) {
    setBusy(teamId);
    setNotice('');
    const a = drafts[teamId];
    const res = await fetch('/api/ai/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamId,
        name: a.name,
        persona: a.persona,
        chatProvider: a.chatProvider,
        chatModel: a.chatModel || null,
        mode: a.mode,
        autoRun: a.autoRun,
      }),
    });
    setBusy(null);
    setNotice(res.ok ? 'Agent disimpan.' : 'Gagal menyimpan agent.');
    if (res.ok) load();
  }

  if (loading) return <Loader />;

  return (
    <Stack gap="md">
      <Text c="dimmed" size="sm">
        Satu agent per tim. Kosongkan provider untuk memakai default dari tab Provider.
      </Text>
      {notice && (
        <Alert variant="light" withCloseButton onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {teams.map((t) => {
        const a = drafts[t.id];
        if (!a) return null;
        return (
          <Card key={t.id} withBorder radius="md" padding="md">
            <Stack gap="sm">
              <Group justify="space-between">
                <Text fw={600}>Tim {t.name}</Text>
                <Badge variant="light" color={a.mode === 'off' ? 'gray' : a.mode === 'auto' ? 'green' : 'blue'}>
                  {MODE_OPTIONS.find((m) => m.value === a.mode)?.label ?? a.mode}
                </Badge>
              </Group>
              <Group grow>
                <TextInput label="Nama agent" value={a.name} onChange={(e) => patch(t.id, { name: e.currentTarget.value })} />
                <Select
                  label="Mode balasan"
                  data={MODE_OPTIONS}
                  value={a.mode}
                  onChange={(v) => v && patch(t.id, { mode: v })}
                  allowDeselect={false}
                />
              </Group>
              <Textarea
                label="Persona / instruksi (system prompt)"
                autosize
                minRows={3}
                placeholder="Mis. Kamu CS AsiaCommerce yang ramah, jawab singkat dalam Bahasa Indonesia…"
                value={a.persona}
                onChange={(e) => patch(t.id, { persona: e.currentTarget.value })}
              />
              <Switch
                label="Jalan otomatis saat percakapan belum ditangani agen"
                description="Jika mati, AI hanya jalan saat agen menekan “Sarankan AI”. (Pengiriman otomatis aktif di Slice 3b.)"
                checked={a.autoRun}
                onChange={(e) => patch(t.id, { autoRun: e.currentTarget.checked })}
                disabled={a.mode === 'off'}
              />
              <Group grow>
                <Select
                  label="Provider chat (opsional)"
                  placeholder="Pakai default"
                  data={PROVIDER_OPTIONS}
                  value={a.chatProvider}
                  onChange={(v) => patch(t.id, { chatProvider: v })}
                  clearable
                />
                <TextInput
                  label="Model chat (opsional)"
                  placeholder="Pakai default provider"
                  value={a.chatModel ?? ''}
                  onChange={(e) => patch(t.id, { chatModel: e.currentTarget.value })}
                />
              </Group>
              <Group>
                <Button size="xs" onClick={() => save(t.id)} loading={busy === t.id}>
                  Simpan
                </Button>
              </Group>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

function TesterPanel() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ body: string; grounded: boolean; chunks: number; wantsHuman: boolean } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/ai/agents');
      if (!active) return;
      if (res.ok) {
        const d = await res.json();
        setTeams(d.teams);
        if (d.teams[0]) setTeamId(d.teams[0].id);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function run() {
    if (!teamId) return;
    setRunning(true);
    setError('');
    setResult(null);
    const res = await fetch('/api/ai/test-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamId, message }),
    });
    setRunning(false);
    if (res.ok) setResult(await res.json());
    else setError((await res.json().catch(() => ({})))?.message ?? 'Gagal.');
  }

  if (loading) return <Loader />;

  return (
    <Stack gap="md">
      <Text c="dimmed" size="sm">
        Coba agent tanpa pelanggan nyata. Tidak mengirim apa pun — hanya menampilkan draf jawaban.
      </Text>
      <Select
        label="Tim"
        data={teams.map((t) => ({ value: t.id, label: t.name }))}
        value={teamId}
        onChange={setTeamId}
        allowDeselect={false}
        maw={280}
      />
      <Textarea
        label="Pesan pelanggan (contoh)"
        autosize
        minRows={2}
        value={message}
        onChange={(e) => setMessage(e.currentTarget.value)}
        placeholder="Mis. Apakah bisa kirim ke Surabaya? Berapa ongkirnya?"
      />
      <Group>
        <Button size="xs" onClick={run} loading={running} disabled={!message.trim()}>
          Coba
        </Button>
      </Group>
      {error && <Alert color="red" variant="light">{error}</Alert>}
      {result && (
        <Card withBorder radius="md" padding="md">
          <Stack gap="xs">
            <Group gap="xs">
              <Badge variant="light" color={result.grounded ? 'green' : 'yellow'}>
                {result.grounded ? 'Didukung knowledge' : 'Tanpa knowledge relevan'}
              </Badge>
              <Badge variant="light" color="gray">{result.chunks} chunk dipakai</Badge>
              {result.wantsHuman && <Badge variant="light" color="orange">Minta manusia</Badge>}
            </Group>
            <Text style={{ whiteSpace: 'pre-wrap' }}>{result.body}</Text>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}

type KnowledgeEntry = { id: string; title: string; chunks: number; createdAt: string | null };

function KnowledgeSettings() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/ai/agents');
      if (!active) return;
      if (res.ok) {
        const d = await res.json();
        setTeams(d.teams);
        if (d.teams[0]) setTeamId(d.teams[0].id);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadEntries = useCallback(async (tid: string) => {
    const res = await fetch(`/api/ai/knowledge?teamId=${encodeURIComponent(tid)}`);
    if (res.ok) setEntries((await res.json()).entries);
  }, []);

  useEffect(() => {
    if (!teamId) return;
    let active = true;
    (async () => {
      const res = await fetch(`/api/ai/knowledge?teamId=${encodeURIComponent(teamId)}`);
      if (!active) return;
      if (res.ok) setEntries((await res.json()).entries);
    })();
    return () => {
      active = false;
    };
  }, [teamId]);

  async function add() {
    if (!teamId) return;
    setSubmitting(true);
    setNotice('');
    const res = await fetch('/api/ai/knowledge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamId, title, content }),
    });
    setSubmitting(false);
    if (res.status === 201) {
      const d = await res.json();
      setNotice(`Tersimpan (${d.chunks} chunk).`);
      setTitle('');
      setContent('');
      loadEntries(teamId);
    } else {
      setNotice((await res.json().catch(() => ({})))?.message ?? 'Gagal menyimpan.');
    }
  }

  async function remove(id: string) {
    if (!teamId) return;
    await fetch(`/api/ai/knowledge/${id}?teamId=${encodeURIComponent(teamId)}`, { method: 'DELETE' });
    loadEntries(teamId);
  }

  if (loading) return <Loader />;

  return (
    <Stack gap="md">
      <Alert variant="light" color="yellow">
        Butuh provider <b>embedding</b> default (OpenAI atau Gemini) yang aktif di tab Provider. Claude tidak punya embedding.
      </Alert>
      <Select
        label="Tim"
        data={teams.map((t) => ({ value: t.id, label: t.name }))}
        value={teamId}
        onChange={setTeamId}
        allowDeselect={false}
        maw={280}
      />

      <Card withBorder radius="md" padding="md">
        <Stack gap="sm">
          <Text fw={600}>Tambah pengetahuan</Text>
          {notice && (
            <Alert variant="light" withCloseButton onClose={() => setNotice('')}>
              {notice}
            </Alert>
          )}
          <TextInput label="Judul" value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
          <Textarea
            label="Isi (teks)"
            autosize
            minRows={4}
            placeholder="Tempel FAQ, info produk, kebijakan, dll."
            value={content}
            onChange={(e) => setContent(e.currentTarget.value)}
          />
          <Group>
            <Button size="xs" onClick={add} loading={submitting} disabled={!title.trim() || !content.trim()}>
              Tambah & embed
            </Button>
          </Group>
        </Stack>
      </Card>

      <Stack gap="xs">
        {entries.length === 0 ? (
          <Text c="dimmed" size="sm">Belum ada pengetahuan untuk tim ini.</Text>
        ) : (
          entries.map((e) => (
            <Card key={e.id} withBorder radius="md" padding="sm">
              <Group justify="space-between">
                <div>
                  <Text fw={500}>{e.title}</Text>
                  <Text size="xs" c="dimmed">{e.chunks} chunk</Text>
                </div>
                <ActionIcon variant="light" color="red" onClick={() => remove(e.id)} aria-label="Hapus">
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Card>
          ))
        )}
      </Stack>
    </Stack>
  );
}
