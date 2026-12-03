import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    ActionIcon,
    AppShell,
    Group,
    NavLink,
    ScrollArea,
    Stack,
    Text,
    Tooltip,
    useMantineColorScheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
    IconActivity,
    IconAddressBook,
    IconLayoutDashboard,
    IconLogout,
    IconMessage,
    IconMoon,
    IconRobot,
    IconSun,
    IconTemplate,
    IconDeviceMobile,
} from '@tabler/icons-react';
import { useAuth } from '../auth/AuthContext';

interface NavItem {
    label: string;
    to: string;
    icon: typeof IconMessage;
}

const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', to: '/', icon: IconLayoutDashboard },
    { label: 'Chats', to: '/chats', icon: IconMessage },
    { label: 'Kontak', to: '/contacts', icon: IconAddressBook },
    { label: 'Template', to: '/templates', icon: IconTemplate },
    { label: 'Nomor', to: '/channels', icon: IconDeviceMobile },
    { label: 'AI Agent', to: '/ai-agent', icon: IconRobot },
    { label: 'System Check', to: '/system-check', icon: IconActivity },
];

export function AppLayout() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { colorScheme, toggleColorScheme } = useMantineColorScheme();
    const isMobile = useMediaQuery('(max-width: 48em)');

    const isActive = (to: string) =>
        to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

    async function handleLogout() {
        await logout();
        navigate('/login');
    }

    return (
        <AppShell
            header={{ height: 56 }}
            navbar={{
                width: 240,
                breakpoint: 'sm',
                collapsed: { mobile: true, desktop: false },
            }}
            padding="md"
        >
            <AppShell.Header>
                <Group h="100%" px="md" justify="space-between">
                    <Text fw={700} c="teal">
                        AsiaCommerce CRM
                    </Text>
                    <Group gap="xs">
                        <Text size="sm" visibleFrom="sm" c="dimmed">
                            {user?.name} · {user?.role}
                        </Text>
                        <Tooltip label="Ganti tema">
                            <ActionIcon variant="default" onClick={toggleColorScheme} aria-label="Ganti tema">
                                {colorScheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
                            </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Keluar">
                            <ActionIcon variant="default" onClick={handleLogout} aria-label="Keluar">
                                <IconLogout size={18} />
                            </ActionIcon>
                        </Tooltip>
                    </Group>
                </Group>
            </AppShell.Header>

            <AppShell.Navbar p="xs">
                <ScrollArea>
                    <Stack gap={2}>
                        {NAV_ITEMS.map((item) => (
                            <NavLink
                                key={item.to}
                                component={Link}
                                to={item.to}
                                label={item.label}
                                leftSection={<item.icon size={18} />}
                                active={isActive(item.to)}
                            />
                        ))}
                    </Stack>
                </ScrollArea>
            </AppShell.Navbar>

            <AppShell.Main pb={isMobile ? 72 : undefined}>
                <Outlet />
            </AppShell.Main>

            {isMobile && <MobileBottomNav isActive={isActive} />}
        </AppShell>
    );
}

function MobileBottomNav({ isActive }: { isActive: (to: string) => boolean }) {
    return (
        <Group
            justify="space-around"
            gap={0}
            style={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                height: 64,
                borderTop: '1px solid var(--mantine-color-default-border)',
                background: 'var(--mantine-color-body)',
                zIndex: 200,
            }}
        >
            {NAV_ITEMS.slice(0, 5).map((item) => (
                <ActionIcon
                    key={item.to}
                    component={Link}
                    to={item.to}
                    size="xl"
                    variant={isActive(item.to) ? 'light' : 'subtle'}
                    color={isActive(item.to) ? 'teal' : 'gray'}
                    aria-label={item.label}
                >
                    <item.icon size={22} />
                </ActionIcon>
            ))}
        </Group>
    );
}
