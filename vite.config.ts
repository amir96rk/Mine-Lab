import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // The app is served at /textminer/ (on amirrezakalantari.dev and on its own workers.dev address).
  base: '/textminer/',
  plugins: [svelte()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, outDir: 'dist/textminer', emptyOutDir: true },
  worker: { format: 'es' },
});
