import http from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';
import { createRealtime } from './realtime.js';
import { createTelegram } from './services/telegram.js';
import { prisma } from './db.js';

const bus = { emit() {} };
const telegram = createTelegram(config.telegram);
const app = createApp({ bus, config, telegram });
const server = http.createServer(app);
const rt = createRealtime(server, { corsOrigin: config.corsOrigin });
bus.emit = rt.emit;

server.listen(config.port, () => console.log(`Cafe API: http://localhost:${config.port}/api/v1`));

// Күндүк отчет ээсинин Telegram'ына
let ticking = false;
setInterval(async () => {
  if (ticking) return;
  ticking = true;
  await telegram.tick().catch((e) => console.error('telegram daily', e.code || e.message));
  ticking = false;
}, 60_000).unref();

async function shutdown() {
  console.log('shutting down…');
  rt.io.close();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
