import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const API_URL = 'http://127.0.0.1:3333';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': API_URL, '/uploads': API_URL } },
  // Nada embutido como data: para respeitar a política de segurança de conteúdo da API.
  build: { assetsInlineLimit: 0 },
});
