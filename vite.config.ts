import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages sub-paths and any static host.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
