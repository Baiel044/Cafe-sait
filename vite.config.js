import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import menu from './src/data/menu.json' with { type: 'json' };

const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:3000';
// Жаңы кафе үчүн кодду өзгөртүүнүн кереги жок: аты жана сайттын дареги ушул өзгөрмөлөр менен берилет
const CAFE_NAME = process.env.CAFE_NAME || menu.settings.name;
// WhatsApp сүрөттү толук дарек (https://…) менен гана көрсөтөт
const SITE_URL = process.env.SITE_URL ? process.env.SITE_URL.replace(/\/*$/, '/') : './';

const escHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const manifest = () =>
  JSON.stringify({
    name: `${CAFE_NAME} — онлайн заказ`,
    short_name: CAFE_NAME,
    description: `${CAFE_NAME}: меню, заказ жана анын абалы`,
    lang: 'ky',
    start_url: './#/',
    scope: './',
    display: 'standalone',
    background_color: '#f3f4f8',
    theme_color: '#1c2038',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });

/** Кафенин атын HTML'ге жана тиркеменин манифестине коёт. */
const branding = () => ({
  name: 'cafe-branding',
  transformIndexHtml: (html) => html.replaceAll('%CAFE_NAME%', escHtml(CAFE_NAME)).replaceAll('%SITE_URL%', escHtml(SITE_URL)),
  configureServer(server) {
    server.middlewares.use('/manifest.webmanifest', (req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json');
      res.end(manifest());
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() });
  },
});

// base: './' — GitHub Pages'те каалаган репозиторий жолунда иштейт (hash-роутер менен)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [vue(), branding()],
  define: { __CAFE_NAME__: JSON.stringify(CAFE_NAME) },
  build: {
    chunkSizeWarningLimit: 1200,
    target: 'es2022',
    // system.html — системаны сатуу барагы. Кафеге орнотулган версияга (http) кирбейт
    rollupOptions: { input: mode === 'http' ? ['index.html'] : ['index.html', 'system.html'] },
  },
  // http режиминде иштеп чыгууда сурамдар Express серверине өтөт
  server: {
    proxy: {
      '/api': API_TARGET,
      '/uploads': API_TARGET,
      '/socket.io': { target: API_TARGET, ws: true },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
}));
