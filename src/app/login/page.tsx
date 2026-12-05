'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Button,
  Card,
  Center,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    setLoading(false);

    if (res.ok) {
      router.push('/dashboard');
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(data.message ?? 'Gagal masuk.');
  }

  return (
    <Center mih="100vh" p="md">
      <Card withBorder shadow="sm" radius="md" padding="xl" w={400} maw="100%">
        <Stack gap="md">
          <div>
            <Title order={3}>AsiaCommerce CRM</Title>
            <Text c="dimmed" size="sm">
              Masuk untuk melanjutkan
            </Text>
          </div>

          {error && (
            <Alert color="red" variant="light">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <Stack gap="sm">
              <TextInput
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.currentTarget.value)}
              />
              <PasswordInput
                label="Kata sandi"
                required
                value={password}
                onChange={(e) => setPassword(e.currentTarget.value)}
              />
              <Button type="submit" loading={loading} fullWidth mt="sm">
                Masuk
              </Button>
            </Stack>
          </form>
        </Stack>
      </Card>
    </Center>
  );
}
