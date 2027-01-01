import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // In development the page and the API are different servers; the proxy makes them one origin,
  // so the session cookie works as it will in production.
  server: { proxy: { '/api': 'http://localhost:3001' } },
  // The browser tests serve the built app with `vite preview`, which needs the same forwarding.
  preview: { port: 4173, proxy: { '/api': 'http://localhost:3001' } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    // Tests type into forms that redraw a chart on every key, which is slow on a busy or older
    // computer; the default 5 seconds is too tight there and makes good tests look broken.
    testTimeout: 60_000,
  },
});
