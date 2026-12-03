import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Button,
    Card,
    Center,
    PasswordInput,
    Stack,
    Text,
    TextInput,
    Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useAuth } from '../auth/AuthContext';
import { isAxiosError } from 'axios';

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState('admin@asiacommerce.net');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        setSubmitting(true);
        try {
            await login(email, password);
            navigate('/');
        } catch (error) {
            const message = isAxiosError(error)
                ? (error.response?.data?.message ?? 'Gagal masuk. Periksa email dan kata sandi.')
                : 'Terjadi kesalahan.';
            notifications.show({ color: 'red', title: 'Gagal masuk', message });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Center h="100vh" p="md">
            <Card withBorder shadow="sm" padding="xl" w={360} maw="100%">
                <Stack>
                    <div>
                        <Title order={3} c="teal">
                            AsiaCommerce CRM
                        </Title>
                        <Text size="sm" c="dimmed">
                            Masuk untuk melanjutkan
                        </Text>
                    </div>
                    <form onSubmit={handleSubmit}>
                        <Stack>
                            <TextInput
                                label="Email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.currentTarget.value)}
                                required
                            />
                            <PasswordInput
                                label="Kata sandi"
                                value={password}
                                onChange={(e) => setPassword(e.currentTarget.value)}
                                required
                            />
                            <Button type="submit" loading={submitting} fullWidth>
                                Masuk
                            </Button>
                        </Stack>
                    </form>
                </Stack>
            </Card>
        </Center>
    );
}
