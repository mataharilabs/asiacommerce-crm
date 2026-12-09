'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';

type Template = {
  id: string;
  shortcut: string | null;
  title: string;
  body: string;
  teamId: string | null;
  usageCount: number;
};
type Team = { id: string; name: string };

const EMPTY = { id: '', shortcut: '', title: '', body: '', teamId: '' as string | null };

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, modal] = useDisclosure(false);
  const [form, setForm] = useState({ ...EMPTY });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/templates');
    if (res.ok) setTemplates((await res.json()).templates);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [tplRes, tmRes] = await Promise.all([fetch('/api/templates'), fetch('/api/teams')]);
      if (!active) return;
      if (tplRes.ok) setTemplates((await tplRes.json()).templates);
      if (tmRes.ok) setTeams((await tmRes.json()).teams ?? []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  function openNew() {
    setForm({ ...EMPTY });
    modal.open();
  }
  function openEdit(t: Template) {
    setForm({ id: t.id, shortcut: t.shortcut ?? '', title: t.title, body: t.body, teamId: t.teamId });
    modal.open();
  }

  async function save() {
    if (!form.title.trim() || !form.body.trim()) return;
    const payload = {
      shortcut: form.shortcut || null,
      title: form.title,
      body: form.body,
      teamId: form.teamId || null,
    };
    const res = form.id
      ? await fetch(`/api/templates/${form.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      : await fetch('/api/templates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (res.ok) {
      modal.close();
      load();
    }
  }

  async function remove(id: string) {
    await fetch(`/api/templates/${id}`, { method: 'DELETE' });
    load();
  }

  const teamName = (id: string | null) => (id ? (teams.find((t) => t.id === id)?.name ?? '—') : 'Semua');

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Templates</Title>
      </Group>

      <Tabs defaultValue="quick">
        <Tabs.List>
          <Tabs.Tab value="quick">Quick reply</Tabs.Tab>
          <Tabs.Tab value="meta">Template resmi Meta</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="quick" pt="md">
          <Group justify="flex-end" mb="sm">
            <Button leftSection={<IconPlus size={16} />} onClick={openNew}>
              Tambah quick reply
            </Button>
          </Group>
          {loading ? (
            <Loader />
          ) : (
            <Table.ScrollContainer minWidth={700}>
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Shortcut</Table.Th>
                    <Table.Th>Judul</Table.Th>
                    <Table.Th>Isi</Table.Th>
                    <Table.Th>Tim</Table.Th>
                    <Table.Th>Dipakai</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {templates.map((t) => (
                    <Table.Tr key={t.id}>
                      <Table.Td>{t.shortcut || '—'}</Table.Td>
                      <Table.Td>{t.title}</Table.Td>
                      <Table.Td style={{ maxWidth: 320 }}>
                        <Text size="sm" truncate>
                          {t.body}
                        </Text>
                      </Table.Td>
                      <Table.Td>{teamName(t.teamId)}</Table.Td>
                      <Table.Td>{t.usageCount}</Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                          <ActionIcon variant="subtle" onClick={() => openEdit(t)} aria-label="Edit">
                            <IconEdit size={16} />
                          </ActionIcon>
                          <ActionIcon variant="subtle" color="red" onClick={() => remove(t.id)} aria-label="Hapus">
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                  {templates.length === 0 && (
                    <Table.Tr>
                      <Table.Td colSpan={6}>
                        <Text c="dimmed">Belum ada quick reply.</Text>
                      </Table.Td>
                    </Table.Tr>
                  )}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="meta" pt="md">
          <Text c="dimmed">Tersedia setelah nomor Cloud API tersambung (Fase 1c).</Text>
        </Tabs.Panel>
      </Tabs>

      <Modal opened={opened} onClose={modal.close} title={form.id ? 'Edit quick reply' : 'Tambah quick reply'}>
        <Stack gap="sm">
          <TextInput label="Shortcut" placeholder="/salam" value={form.shortcut} onChange={(e) => setForm({ ...form, shortcut: e.currentTarget.value })} />
          <TextInput label="Judul" value={form.title} onChange={(e) => setForm({ ...form, title: e.currentTarget.value })} />
          <Textarea label="Isi" description="Variabel: {{nama}}, {{agen}}" autosize minRows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.currentTarget.value })} />
          <Select
            label="Tim"
            data={[{ value: '', label: 'Semua' }, ...teams.map((t) => ({ value: t.id, label: t.name }))]}
            value={form.teamId ?? ''}
            onChange={(v) => setForm({ ...form, teamId: v || null })}
          />
          <Button onClick={save}>Simpan</Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
