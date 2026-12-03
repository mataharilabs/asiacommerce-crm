import axios from 'axios';

// Single axios instance for the Sanctum SPA. Cookies carry the session; the
// XSRF-TOKEN cookie is echoed back as the X-XSRF-TOKEN header automatically.
const baseURL = import.meta.env.VITE_API_URL ?? '';

export const api = axios.create({
    baseURL,
    withCredentials: true,
    withXSRFToken: true,
    headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    },
});

/**
 * Sanctum requires a CSRF cookie before any stateful POST. Call this once
 * before login.
 */
export async function ensureCsrfCookie(): Promise<void> {
    await api.get('/sanctum/csrf-cookie');
}
