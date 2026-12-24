import http from 'node:http';
import { io as ioc } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { createRealtime } from '../src/realtime.js';
import { config } from '../src/config.js';
import { prisma, resetDb, login, orderBody, auth } from './helpers.js';
import request from 'supertest';

let server,
  rt,
  url,
  clients = [];
const API = '/api/v1';

beforeAll(async () => {
  await resetDb();
  const bus = { emit() {} };
  const app = createApp({
    bus,
    config: {
      ...config,
      rateLimit: { loginPerMinute: 1000, ordersPer10Min: 1000, apiPerMinute: 100000 },
    },
  });
  server = http.createServer(app);
  rt = createRealtime(server, { corsOrigin: '*' });
  bus.emit = rt.emit;
  await new Promise((r) => server.listen(0, r));
  url = `http://localhost:${server.address().port}`;
});
afterAll(async () => {
  clients.forEach((c) => c.close());
  rt.io.close();
  await new Promise((r) => server.close(r));
  await prisma.$disconnect();
});

const connect = (token) =>
  new Promise((resolve) => {
    const c = ioc(url, { auth: token ? { token } : {}, transports: ['websocket'] });
    clients.push(c);
    c.on('connect', () => setTimeout(() => resolve(c), 100));
  });
const collect = (c) => {
  const got = [];
  c.onAny((e, d) => got.push([e, d]));
  return got;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('окуялар туура бөлмөлөргө гана барат', async () => {
  const h = request(server);
  const tok = { cashier: await login(h, 'cashier'), cook: await login(h, 'cook') };
  const cashier = collect(await connect(tok.cashier));
  const cook = collect(await connect(tok.cook));
  const custSock = await connect();
  const cust = collect(custSock);
  const stranger = collect(await connect());

  // ырасталбаган «Алып кетүү» кассага гана барат, ырасталганда кухня билет
  const p = (await h.post(API + '/orders').send(orderBody({ type: 'takeaway' }))).body;
  await wait(150);
  expect(cashier.find((e) => e[0] === 'order:new')?.[1]).toMatchObject({
    id: p.id,
    status: 'pending',
  });
  expect(cook).toHaveLength(0);
  await h.post(`${API}/orders/${p.id}/claim`);
  await h.patch(`${API}/orders/${p.id}/status`).set(auth(tok.cashier)).send({ status: 'accepted' });
  await wait(150);
  expect(cashier.some((e) => e[0] === 'order:claim')).toBe(true);
  expect(cook).toEqual([['order:status', expect.objectContaining({ id: p.id })]]);
  cashier.length = cook.length = 0;

  const t0 = Date.now();
  const o = (await h.post(API + '/orders').send(orderBody())).body;
  custSock.emit('order:subscribe', o.id);
  await wait(150);
  expect(cashier.find((e) => e[0] === 'order:new')?.[1].id).toBe(o.id);
  expect(Date.now() - t0).toBeLessThan(2000); // кассага 2 секунд ичинде
  // заказ ошол замат кухняга да барат (төлөм акырында)
  expect(cook.find((e) => e[0] === 'order:new')?.[1].id).toBe(o.id);

  await h
    .post(API + '/shifts/open')
    .set(auth(tok.cashier))
    .send({ opening_cash: 0 });
  await h.patch(`${API}/orders/${o.id}/status`).set(auth(tok.cook)).send({ status: 'ready' });
  await h.patch(`${API}/orders/${o.id}/status`).set(auth(tok.cashier)).send({ status: 'served' });
  await h.post(`${API}/orders/${o.id}/pay`).set(auth(tok.cashier)).send({ method: 'card' });
  await wait(200);
  expect(cashier.some((e) => e[0] === 'order:paid')).toBe(true);
  expect(cook.some((e) => e[0] === 'order:paid')).toBe(false);
  expect(cust.filter((e) => e[0] === 'order:status').map((e) => e[1].status)).toEqual([
    'ready',
    'served',
    'paid',
  ]);
  expect(cust.some((e) => e[0] === 'order:new' || e[0] === 'order:paid')).toBe(false);
  expect(stranger.filter((e) => e[0] !== 'menu:updated').length).toBe(0); // башка кардар бөтөн заказдын статусун албайт
  expect(cashier.filter((e) => e[0] === 'order:status').length).toBe(3);
});
