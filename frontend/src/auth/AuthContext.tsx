import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ensureCsrfCookie } from '../api/client';

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: 'admin' | 'supervisor' | 'agent';
    team_id: string | null;
}

interface AuthContextValue {
    user: AuthUser | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    async function refresh() {
        try {
            const { data } = await api.get<{ user: AuthUser }>('/api/me');
            setUser(data.user);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }

    async function login(email: string, password: string) {
        await ensureCsrfCookie();
        const { data } = await api.post<{ user: AuthUser }>('/api/login', { email, password });
        setUser(data.user);
    }

    async function logout() {
        await api.post('/api/logout');
        setUser(null);
    }

    useEffect(() => {
        void refresh();
    }, []);

    const value = useMemo<AuthContextValue>(
        () => ({ user, loading, login, logout, refresh }),
        [user, loading],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return ctx;
}
