import { Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';

const KPI = [
    { label: 'Chat masuk', value: '—' },
    { label: 'Belum dibalas', value: '—' },
    { label: 'Rata-rata respon pertama', value: '—' },
    { label: 'Ditangani AI', value: '—' },
];

export function DashboardPage() {
    return (
        <Stack>
            <Title order={2}>Dashboard</Title>
            <Text c="dimmed" size="sm">
                Angka dihitung dari data nyata mulai Fase 1a. Kerangka siap.
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
                {KPI.map((kpi) => (
                    <Card key={kpi.label} withBorder padding="lg">
                        <Group justify="space-between">
                            <Text size="sm" c="dimmed">
                                {kpi.label}
                            </Text>
                        </Group>
                        <Text fw={700} fz={28}>
                            {kpi.value}
                        </Text>
                    </Card>
                ))}
            </SimpleGrid>
        </Stack>
    );
}
