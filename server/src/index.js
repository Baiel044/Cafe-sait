import http from 'node:http';
import { config } from './config.js';
import { createApp } from './app.js';
import { createRealtime } from './realtime.js';
import { prisma } from './db.js';

const bus = { emit() {} };
const app = createApp({ bus, config });
const server = http.createServer(app);
const rt = createRealtime(server, { corsOrigin: config.corsOrigin });
bus.emit = rt.emit;

server.listen(config.port, () => console.log(`Cafe API: http://localhost:${config.port}/api/v1`));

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
