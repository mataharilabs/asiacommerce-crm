import { Badge, Card, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

interface PageStubProps {
    title: string;
    phase: string;
    children?: ReactNode;
}

/**
 * Placeholder for pages whose full UI arrives in a later phase. The sidebar,
 * theming and routing are real (Fase 0 scope); the content is stubbed.
 */
export function PageStub({ title, phase, children }: PageStubProps) {
    return (
        <Stack>
            <div>
                <Title order={2}>{title}</Title>
                <Badge mt={4} variant="light" color="gray">
                    {phase}
                </Badge>
            </div>
            <Card withBorder padding="xl">
                {children ?? (
                    <Text c="dimmed">
                        Kerangka halaman ini sudah ada. Fungsinya dibangun pada {phase}.
                    </Text>
                )}
            </Card>
        </Stack>
    );
}
