'use client';

import { useEffect, useState } from 'react';
import {
  Badge,
  Card,
  Group,
  Loader,
  Progress,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';

type Dashboard = {
  kpi: { chatMasuk: number; belumDibalas: number; aiShare: number; avgFirstResponseSecs: number };
  perDay: Array<{ day: string; human: number; ai: number }>;
  perAgent: Array<{ name: string; count: number }>;
  perChannel: Array<{ name: string; count: number }>;
  needsAttention: Array<{ id: string; contactName: string | null; snippet: string | null; sentiment: string | null }>;
};

function duration(secs: number): string {
  if (!secs) return '—';
  if (secs < 60) return `${secs} dtk`;
  if (secs < 3600) return `${Math.round(secs / 60)} mnt`;
  return `${(secs / 3600).toFixed(1)} jam`;
}

export default function DashboardPage() {
  const [period, setPeriod] = useState('7d');
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(`/api/dashboard?period=${period}`);
      if (!active) return;
      setData(res.ok ? await res.json() : null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [period]);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Dashboard</Title>
        <SegmentedControl
          value={period}
          onChange={setPeriod}
          data={[
            { value: 'today', label: 'Hari ini' },
            { value: '7d', label: '7 hari' },
            { value: '30d', label: '30 hari' },
          ]}
        />
      </Group>

      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
            <Kpi label="Chat masuk" value={String(data.kpi.chatMasuk)} />
            <Kpi label="Belum dibalas" value={String(data.kpi.belumDibalas)} />
            <Kpi label="Rata-rata respon pertama" value={duration(data.kpi.avgFirstResponseSecs)} />
            <Kpi label="Porsi ditangani AI" value={`${Math.round(data.kpi.aiShare * 100)}%`} />
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Card withBorder radius="md" padding="md">
              <Text fw={600} mb="sm">
                Percakapan per hari (manusia vs AI)
              </Text>
              {data.perDay.length === 0 ? (
                <Text c="dimmed" size="sm">
                  Belum ada data.
                </Text>
              ) : (
                <Stack gap={6}>
                  {data.perDay.map((d) => {
                    const total = d.human + d.ai || 1;
                    return (
                      <div key={d.day}>
                        <Group justify="space-between">
                          <Text size="xs">{d.day}</Text>
                          <Text size="xs" c="dimmed">
                            {d.human + d.ai}
                          </Text>
                        </Group>
                        <Progress.Root size="lg">
                          <Progress.Section value={(d.human / total) * 100} color="teal">
                            <Progress.Label>{d.human || ''}</Progress.Label>
                          </Progress.Section>
                          <Progress.Section value={(d.ai / total) * 100} color="grape">
                            <Progress.Label>{d.ai || ''}</Progress.Label>
                          </Progress.Section>
                        </Progress.Root>
                      </div>
                    );
                  })}
                </Stack>
              )}
            </Card>

            <Card withBorder radius="md" padding="md">
              <Text fw={600} mb="sm">
                Perlu perhatian
              </Text>
              {data.needsAttention.length === 0 ? (
                <Text c="dimmed" size="sm">
                  Tidak ada.
                </Text>
              ) : (
                <Stack gap="xs">
                  {data.needsAttention.map((c) => (
                    <Group key={c.id} justify="space-between" wrap="nowrap">
                      <div style={{ minWidth: 0 }}>
                        <Text size="sm" fw={500} truncate>
                          {c.contactName || 'Tanpa nama'}
                        </Text>
                        <Text size="xs" c="dimmed" truncate>
                          {c.snippet ?? '—'}
                        </Text>
                      </div>
                      {c.sentiment === 'negative' && (
                        <Badge color="red" size="xs" variant="light">
                          negatif
                        </Badge>
                      )}
                    </Group>
                  ))}
                </Stack>
              )}
            </Card>

            <BarCard title="Chat per agen" rows={data.perAgent} />
            <BarCard title="Chat per nomor" rows={data.perChannel} />
          </SimpleGrid>
        </>
      )}
    </Stack>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card withBorder radius="md" padding="md">
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text fw={700} size="xl">
        {value}
      </Text>
    </Card>
  );
}

function BarCard({ title, rows }: { title: string; rows: Array<{ name: string; count: number }> }) {
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0) || 1;
  return (
    <Card withBorder radius="md" padding="md">
      <Text fw={600} mb="sm">
        {title}
      </Text>
      {rows.length === 0 ? (
        <Text c="dimmed" size="sm">
          Belum ada data.
        </Text>
      ) : (
        <Stack gap={6}>
          {rows.map((r) => (
            <div key={r.name}>
              <Group justify="space-between">
                <Text size="xs" truncate>
                  {r.name}
                </Text>
                <Text size="xs" c="dimmed">
                  {r.count}
                </Text>
              </Group>
              <Progress value={(r.count / max) * 100} size="sm" />
            </div>
          ))}
        </Stack>
      )}
    </Card>
  );
}
