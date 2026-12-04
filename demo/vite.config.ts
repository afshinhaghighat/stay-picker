import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Served from https://afshinhaghighat.github.io/stay-picker/
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: process.env.DEMO_BASE ?? '/stay-picker/',
  plugins: [react()],
  resolve: {
    alias: {
      'stay-picker/styles.css': fileURLToPath(new URL('../src/react/styles.css', import.meta.url)),
      'stay-picker': fileURLToPath(new URL('../src/index.ts', import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('../demo-dist', import.meta.url)),
    emptyOutDir: false,
  },
});
