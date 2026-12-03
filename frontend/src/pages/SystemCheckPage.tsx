import { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Badge,
    Button,
    Card,
    Code,
    Group,
    SimpleGrid,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { IconDatabase, IconBolt, IconBroadcast } from '@tabler/icons-react';
import type Echo from 'laravel-echo';
import { api } from '../api/client';
import { createEcho } from '../lib/echo';
import { useAuth } from '../auth/AuthContext';

interface HealthResult {
    status: string;
    connection?: string;
    db_version?: string;
    read_write?: boolean;
    latency_ms?: number;
    message?: string;
}

export function SystemCheckPage() {
    const { user } = useAuth();

    return (
        <Stack>
            <div>
                <Title order={2}>System Check</Title>
                <Text c="dimmed" size="sm">
                    Diagnostik Fase 0: Neon (DB), Pusher (realtime), QStash (jobs).
                </Text>
            </div>
            <SimpleGrid cols={{ base: 1, md: 2 }}>
                <DatabaseCheck />
                <PusherCheck userId={user?.id ?? ''} />
            </SimpleGrid>
            <QStashCheck />
        </Stack>
    );
}

function DatabaseCheck() {
    const [result, setResult] = useState<HealthResult | null>(null);
    const [loading, setLoading] = useState(false);

    async function run() {
        setLoading(true);
        try {
            const { data } = await api.get<HealthResult>('/api/health');
            setResult(data);
        } catch {
            setResult({ status: 'error', message: 'Permintaan gagal.' });
        } finally {
            setLoading(false);
        }
    }

    return (
        <Card withBorder padding="lg">
            <Group mb="sm">
                <IconDatabase size={20} />
                <Text fw={600}>Database (Neon)</Text>
                <Badge ml="auto" color="blue" variant="light">
                    AC #1
                </Badge>
            </Group>
            <Button onClick={run} loading={loading} variant="light" mb="sm">
                Cek koneksi
            </Button>
            {result && (
                <Alert color={result.status === 'ok' ? 'teal' : 'red'}>
                    <Stack gap={4}>
                        <Text size="sm">Status: {result.status}</Text>
                        {result.connection && <Text size="sm">Koneksi: {result.connection}</Text>}
                        {result.read_write !== undefined && (
                            <Text size="sm">Baca/tulis: {result.read_write ? 'ok' : 'gagal'}</Text>
                        )}
                        {result.latency_ms !== undefined && (
                            <Text size="sm">Latensi: {result.latency_ms} ms</Text>
                        )}
                        {result.db_version && (
                            <Text size="xs" c="dimmed" lineClamp={2}>
                                {result.db_version}
                            </Text>
                        )}
                        {result.message && <Text size="sm">{result.message}</Text>}
                    </Stack>
                </Alert>
            )}
        </Card>
    );
}

function PusherCheck({ userId }: { userId: string }) {
    const echoRef = useRef<Echo<'pusher'> | null>(null);
    const sentAtRef = useRef<Map<string, number>>(new Map());
    const [subscribed, setSubscribed] = useState(false);
    const [latency, setLatency] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!userId) {
            return;
        }
        const echo = createEcho();
        if (!echo) {
            setError('Pusher belum dikonfigurasi (VITE_PUSHER_APP_KEY kosong).');
            return;
        }
        echoRef.current = echo;

        const channel = echo.private(`system-check.${userId}`);
        channel.listen('.system.ping', (payload: { nonce: string }) => {
            const sentAt = sentAtRef.current.get(payload.nonce);
            if (sentAt !== undefined) {
                setLatency(Math.round(performance.now() - sentAt));
            }
        });
        setSubscribed(true);

        return () => {
            echo.leave(`system-check.${userId}`);
            echo.disconnect();
        };
    }, [userId]);

    async function sendPing() {
        setLatency(null);
        const nonce = crypto.randomUUID();
        sentAtRef.current.set(nonce, performance.now());
        try {
            await api.post('/api/system-check/ping', { nonce });
        } catch {
            setError('Gagal mengirim ping.');
        }
    }

    return (
        <Card withBorder padding="lg">
            <Group mb="sm">
                <IconBroadcast size={20} />
                <Text fw={600}>Realtime (Pusher)</Text>
                <Badge ml="auto" color="grape" variant="light">
                    AC #3
                </Badge>
            </Group>
            {error ? (
                <Alert color="yellow">{error}</Alert>
            ) : (
                <Stack gap="sm">
                    <Button onClick={sendPing} disabled={!subscribed} variant="light">
                        Kirim ping
                    </Button>
                    {latency !== null && (
                        <Alert color={latency < 2000 ? 'teal' : 'orange'}>
                            Pulang-pergi dalam {latency} ms {latency < 2000 ? '(< 2 dtk ✔)' : ''}
                        </Alert>
                    )}
                </Stack>
            )}
        </Card>
    );
}

function QStashCheck() {
    return (
        <Card withBorder padding="lg">
            <Group mb="sm">
                <IconBolt size={20} />
                <Text fw={600}>Jobs (QStash)</Text>
                <Badge ml="auto" color="orange" variant="light">
                    AC #2
                </Badge>
            </Group>
            <Text size="sm" c="dimmed" mb="xs">
                Dipicu lewat endpoint cron bersecret (bukan dari browser). Jalankan:
            </Text>
            <Code block>node scripts/verify-qstash.mjs &lt;preview-url&gt; &lt;CRON_SECRET&gt;</Code>
            <Text size="sm" c="dimmed" mt="xs">
                Skrip akan meng-enqueue job <b>sample</b> dan menunjukkan percobaan gagal (1x)
                lalu sukses saat retry.
            </Text>
        </Card>
    );
}
