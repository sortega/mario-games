import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// One HTML entry per game. Add new games here so `npm run build` picks them up.
export default defineConfig({
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        drone: resolve(import.meta.dirname, 'games/drone/index.html'),
        letras: resolve(import.meta.dirname, 'games/letras/index.html'),
      },
    },
  },
});
