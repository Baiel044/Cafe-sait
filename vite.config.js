import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:3000';

// base: './' — GitHub Pages'те каалаган репозиторий жолунда иштейт (hash-роутер менен)
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: { chunkSizeWarningLimit: 1200, target: 'es2022' },
  // http режиминде иштеп чыгууда сурамдар Express серверине өтөт
  server: {
    proxy: {
      '/api': API_TARGET,
      '/uploads': API_TARGET,
      '/socket.io': { target: API_TARGET, ws: true },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
