import { defineConfig } from 'vite';

// Relative base so the built game works from any GitHub Pages subpath.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: false },
  preview: { port: 4173, strictPort: false },
  build: {
    copyPublicDir: false,
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
});
