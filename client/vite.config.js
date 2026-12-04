import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // En desarrollo, /api va al servidor de Express
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
