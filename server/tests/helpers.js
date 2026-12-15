import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { prisma } from '../src/db.js';
import { seed } from '../prisma/seed.js';

export { prisma };

export async function resetDb() {
  // Коргоо: таблицалар тест базасында гана тазаланат
  const [{ db }] = await prisma.$queryRaw`SELECT current_database() AS db`;
  if (!db.endsWith('_test')) throw new Error(`resetDb: "${db}" тест базасы эмес`);
  await prisma.$executeRawUnsafe(`TRUNCATE audit_log, refunds, receipts, payments, order_status_history, order_items, orders,
    shifts, menu_items, categories, tables, users, settings, order_counters RESTART IDENTITY CASCADE`);
  await seed(prisma);
}

export function makeApp(overrides = {}) {
  const events = [];
  const bus = { emit: (e, d) => events.push([e, d]) };
  const cfg = {
    ...config,
    ...overrides,
    rateLimit: {
      loginPerMinute: 1000,
      ordersPer10Min: 1000,
      apiPerMinute: 100000,
      ...overrides.rateLimit,
    },
  };
  const app = createApp({ bus, config: cfg });
  return { app, events, http: request(app) };
}

export async function login(http, l) {
  const res = await http.post('/api/v1/auth/login').send({ login: l, password: l + '123' });
  if (res.status !== 200) throw new Error('login failed ' + res.status);
  return res.body.token;
}

export const auth = (t) => ({ Authorization: 'Bearer ' + t });

export const orderBody = (extra = {}) => ({
  type: 'takeaway',
  customer_name: 'Асан',
  customer_phone: '+996 555 123 456',
  payment_method: 'cash',
  items: [
    { menu_item_id: 1, quantity: 2 },
    { menu_item_id: 10, quantity: 1 },
  ],
  ...extra,
});
