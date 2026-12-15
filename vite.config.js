import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// base: './' — GitHub Pages'те каалаган репозиторий жолунда иштейт (hash-роутер менен)
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: { chunkSizeWarningLimit: 1200 },
  test: { environment: 'node' },
});
