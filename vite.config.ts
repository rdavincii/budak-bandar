import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Each model file is asked for by its content hash, so an update can never pair new code with an old cached model.
const models = ['people', 'solids'].map((n) => `models/${n}.bin?v=${createHash('sha1').update(readFileSync(`public/models/${n}.bin`)).digest('hex').slice(0, 10)}`);

// Relative base so the same build works on GitHub Pages sub-paths and any static host.
export default defineConfig({
  base: './',
  define: { __MODELS__: JSON.stringify(models) },
  plugins: [{ name: 'preload-models', transformIndexHtml: (_, c) => c.path.includes('maghrib') ? [] : models.map((m) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href: `./${m}` }, injectTo: 'head' as const })) }],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rollupOptions: { input: ['index.html', 'maghrib.html'] } },
});
