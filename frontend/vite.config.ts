import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// SPA build. In dev, /api and /broadcasting are proxied to the Laravel backend
// so Sanctum cookie auth works on a single origin.
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/api': { target: 'http://localhost:8000', changeOrigin: true },
            '/broadcasting': { target: 'http://localhost:8000', changeOrigin: true },
            '/sanctum': { target: 'http://localhost:8000', changeOrigin: true },
        },
    },
    build: {
        outDir: 'dist',
    },
});
