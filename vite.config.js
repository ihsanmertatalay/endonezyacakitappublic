import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.join(root, 'client'),
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    fs: { allow: [root] },
    proxy: { '/api': 'http://localhost:' + (process.env.PORT || 3001) },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
