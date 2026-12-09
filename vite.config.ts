import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5175,
    open: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3002',
        changeOrigin: true,
        ws: true,
      },
      '/relay': {
        target: 'http://127.0.0.1:3002',
        ws: true,
      },
    },
  },
  preview: {
    host: true,
    port: 5175,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3002',
        changeOrigin: true,
        ws: true,
      },
      '/relay': {
        target: 'http://127.0.0.1:3002',
        ws: true,
      },
    },
  },
});
