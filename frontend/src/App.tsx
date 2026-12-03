import { Navigate, Route, Routes } from 'react-router-dom';
import { Center, Loader } from '@mantine/core';
import { useAuth } from './auth/AuthContext';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ChatsPage } from './pages/ChatsPage';
import { ContactsPage } from './pages/ContactsPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { AiAgentPage } from './pages/AiAgentPage';
import { SystemCheckPage } from './pages/SystemCheckPage';

export function App() {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <Center h="100vh">
                <Loader />
            </Center>
        );
    }

    if (!user) {
        return (
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    }

    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/chats" element={<ChatsPage />} />
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/templates" element={<TemplatesPage />} />
                <Route path="/channels" element={<ChannelsPage />} />
                <Route path="/ai-agent" element={<AiAgentPage />} />
                <Route path="/system-check" element={<SystemCheckPage />} />
            </Route>
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
