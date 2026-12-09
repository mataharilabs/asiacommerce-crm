'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  ColorInput,
  Drawer,
  FileButton,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconDownload, IconEdit, IconPlus, IconTag, IconUpload } from '@tabler/icons-react';

type ContactRow = {
  id: string;
  name: string | null;
  phoneE164: string | null;
  email: string | null;
  company: string | null;
  city: string | null;
  labelNames: string | null;
};
type LabelItem = { id: string; name: string; color: string };

const EMPTY = { id: '', name: '', phoneE164: '', email: '', company: '', city: '', interest: '' };

export default function ContactsPage() {
  const [rows, setRows] = useState<ContactRow[]>([]);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [labelFilter, setLabelFilter] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const [drawerOpen, drawer] = useDisclosure(false);
  const [labelsOpen, labelsModal] = useDisclosure(false);
  const [form, setForm] = useState({ ...EMPTY });

  const load = useCallback(async (search: string, lbl: string | null) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (lbl) params.set('labelId', lbl);
    const res = await fetch(`/api/contacts?${params.toString()}`);
    if (res.ok) setRows((await res.json()).contacts);
    setLoading(false);
  }, []);

  const loadLabels = useCallback(async () => {
    const res = await fetch('/api/labels');
    if (res.ok) setLabels((await res.json()).labels ?? []);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(q, labelFilter), 300);
    return () => clearTimeout(t);
  }, [q, labelFilter, load]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch('/api/labels');
      if (active && res.ok) setLabels((await res.json()).labels ?? []);
    })();
    return () => {
      active = false;
    };
  }, []);

  function openNew() {
    setForm({ ...EMPTY });
    drawer.open();
  }

  function openEdit(row: ContactRow) {
    setForm({
      id: row.id,
      name: row.name ?? '',
      phoneE164: row.phoneE164 ?? '',
      email: row.email ?? '',
      company: row.company ?? '',
      city: row.city ?? '',
      interest: '',
    });
    drawer.open();
  }

  async function save() {
    const payload = {
      name: form.name,
      phoneE164: form.phoneE164,
      email: form.email,
      company: form.company,
      city: form.city,
      interest: form.interest,
    };
    const res = form.id
      ? await fetch(`/api/contacts/${form.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      : await fetch('/api/contacts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (res.ok) {
      drawer.close();
      load(q, labelFilter);
    }
  }

  async function doImport(file: File | null) {
    if (!file) return;
    const csv = await file.text();
    setNotice('Mengimpor…');
    const res = await fetch('/api/contacts/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv }) });
    if (res.ok) {
      const r = await res.json();
      setNotice(`Impor selesai: ${r.created} baru, ${r.merged} digabung (dari ${r.total} baris).`);
      load(q, labelFilter);
      loadLabels();
    } else {
      setNotice('Impor gagal.');
    }
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Contacts</Title>
        <Group gap="xs">
          <Button variant="default" leftSection={<IconTag size={16} />} onClick={labelsModal.open}>
            Kelola label
          </Button>
          <FileButton onChange={doImport} accept=".csv,text/csv">
            {(props) => (
              <Button variant="default" leftSection={<IconUpload size={16} />} {...props}>
                Impor CSV
              </Button>
            )}
          </FileButton>
          <Button
            variant="default"
            leftSection={<IconDownload size={16} />}
            component="a"
            href="/api/contacts/export"
          >
            Ekspor CSV
          </Button>
          <Button leftSection={<IconPlus size={16} />} onClick={openNew}>
            Tambah kontak
          </Button>
        </Group>
      </Group>

      {notice && (
        <Alert color="blue" variant="light" withCloseButton onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      <Group gap="sm">
        <TextInput placeholder="Cari nama, nomor, email, perusahaan…" value={q} onChange={(e) => setQ(e.currentTarget.value)} w={320} />
        <Select
          placeholder="Filter label"
          clearable
          data={labels.map((l) => ({ value: l.id, label: l.name }))}
          value={labelFilter}
          onChange={setLabelFilter}
        />
      </Group>

      {loading ? (
        <Loader />
      ) : (
        <Table.ScrollContainer minWidth={700}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nama</Table.Th>
                <Table.Th>Nomor</Table.Th>
                <Table.Th>Email</Table.Th>
                <Table.Th>Perusahaan</Table.Th>
                <Table.Th>Kota</Table.Th>
                <Table.Th>Label</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>{r.name || '—'}</Table.Td>
                  <Table.Td>{r.phoneE164 || '—'}</Table.Td>
                  <Table.Td>{r.email || '—'}</Table.Td>
                  <Table.Td>{r.company || '—'}</Table.Td>
                  <Table.Td>{r.city || '—'}</Table.Td>
                  <Table.Td>{r.labelNames || '—'}</Table.Td>
                  <Table.Td>
                    <ActionIcon variant="subtle" onClick={() => openEdit(r)} aria-label="Edit">
                      <IconEdit size={16} />
                    </ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
              {rows.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={7}>
                    <Text c="dimmed">Tidak ada kontak.</Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      <Drawer opened={drawerOpen} onClose={drawer.close} title={form.id ? 'Edit kontak' : 'Tambah kontak'} position="right">
        <Stack gap="sm">
          <TextInput label="Nama" value={form.name} onChange={(e) => setForm({ ...form, name: e.currentTarget.value })} />
          <TextInput label="Nomor" value={form.phoneE164} onChange={(e) => setForm({ ...form, phoneE164: e.currentTarget.value })} />
          <TextInput label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.currentTarget.value })} />
          <TextInput label="Perusahaan" value={form.company} onChange={(e) => setForm({ ...form, company: e.currentTarget.value })} />
          <TextInput label="Kota" value={form.city} onChange={(e) => setForm({ ...form, city: e.currentTarget.value })} />
          <Button onClick={save}>Simpan</Button>
        </Stack>
      </Drawer>

      <LabelManager opened={labelsOpen} onClose={labelsModal.close} labels={labels} onChanged={loadLabels} />
    </Stack>
  );
}

function LabelManager({
  opened,
  onClose,
  labels,
  onChanged,
}: {
  opened: boolean;
  onClose: () => void;
  labels: LabelItem[];
  onChanged: () => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#64748b');

  async function create() {
    if (!name.trim()) return;
    await fetch('/api/labels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, color }) });
    setName('');
    onChanged();
  }

  async function updateColor(id: string, nm: string, col: string) {
    await fetch(`/api/labels/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nm, color: col }) });
    onChanged();
  }

  return (
    <Modal opened={opened} onClose={onClose} title="Kelola label">
      <Stack gap="sm">
        {labels.map((l) => (
          <Group key={l.id} gap="xs">
            <Badge style={{ backgroundColor: l.color + '22', color: l.color }}>{l.name}</Badge>
            <ColorInput size="xs" value={l.color} onChangeEnd={(c) => updateColor(l.id, l.name, c)} w={140} />
          </Group>
        ))}
        <Group gap="xs" align="end">
          <TextInput label="Label baru" value={name} onChange={(e) => setName(e.currentTarget.value)} style={{ flex: 1 }} />
          <ColorInput label="Warna" value={color} onChange={setColor} w={140} />
          <Button onClick={create}>Tambah</Button>
        </Group>
      </Stack>
    </Modal>
  );
}
