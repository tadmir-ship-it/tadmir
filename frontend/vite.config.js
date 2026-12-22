import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true, proxy: { '/api': { target, changeOrigin: true } } },
  preview: { port: 3000, strictPort: true, proxy: { '/api': { target, changeOrigin: true } } },
});
