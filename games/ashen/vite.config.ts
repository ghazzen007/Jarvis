import { defineConfig } from 'vite';

// base './' so the built game runs from any folder (artifact, itch.io, file server)
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
