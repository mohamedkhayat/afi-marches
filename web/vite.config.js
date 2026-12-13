import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The build lands in afi/static so FastAPI serves the app with no extra server (SPEC: one Python service).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: { outDir: '../afi/static', emptyOutDir: false },  // B's agent-panel.js, chat.js and assistant.html also live in afi/static
  server: { fs: { allow: ['..'] }, port: 5173, proxy: { '/api': 'http://localhost:8000' } },
});
