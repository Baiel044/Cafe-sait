import http from 'node:http';
import { prisma, resetDb, makeApp, login, auth, orderBody, TABLE_TOKEN } from './helpers.js';
import { createTelegram } from '../src/services/telegram.js';

const API = '/api/v1';
let tgServer, apiUrl, sent, updates, fail, h, events, tok, tg;

// Жалган Telegram API
beforeAll(async () => {
  tgServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      const method = req.url.split('/').pop();
      const body = JSON.parse(raw || '{}');
      const reply = (code, data) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
      };
      if (!req.url.startsWith('/botTEST/')) return reply(401, { ok: false });
      if (method === 'getMe') return reply(200, { ok: true, result: { username: 'cafe_bot' } });
      if (method === 'getUpdates') return reply(200, { ok: true, result: updates });
      if (fail.length) return reply(fail.shift(), { ok: false, description: 'x' });
      sent.push(body);
      reply(200, { ok: true, result: {} });
    });
  });
  await new Promise((r) => tgServer.listen(0, r));
  apiUrl = `http://localhost:${tgServer.address().port}`;
});
afterAll(async () => {
  await new Promise((r) => tgServer.close(r));
  await prisma.$disconnect();
});
beforeEach(async () => {
  await resetDb();
  sent = [];
  updates = [];
  fail = [];
  tg = createTelegram({ token: 'TEST', apiUrl, retryMs: 5 });
  ({ http: h, events } = makeApp({ telegram: tg }));
  tok = {};
  for (const r of ['owner', 'admin', 'cashier', 'cook']) tok[r] = await login(h, r);
});

const post = (path, body, role) => {
  const r = h.post(API + path);
  return (role ? r.set(auth(tok[role])) : r).send(body);
};
const until = async (fn) => {
  for (let i = 0; i < 100 && !fn(); i++) await new Promise((r) => setTimeout(r, 20));
  expect(fn()).toBeTruthy();
};
async function connect(target, chatId) {
  const { url } = (await post('/telegram/link', { target }, 'owner')).body;
  const code = url.split('=')[1];
  updates.push({ message: { text: `/start@cafe_bot ${code}`, chat: { id: chatId } } });
  const r = await post('/telegram/check', { target }, 'owner');
  sent.length = 0;
  return { url, r };
}

test('чакыруу: стол QR’ы менен гана, кайталанбайт, касса жабат, официанттар тобуна барат', async () => {
  await connect('staff', -100);
  expect((await post('/calls', { table_token: 'жалган', kind: 'waiter' })).status).toBe(404);
  expect((await post('/calls', { table_token: TABLE_TOKEN, kind: 'pizza' })).status).toBe(400);
  const rs = await Promise.all(
    [1, 2, 3].map(() => post('/calls', { table_token: TABLE_TOKEN, kind: 'waiter' })),
  );
  expect(new Set(rs.map((r) => r.body.id)).size).toBe(1);
  await post('/calls', { table_token: TABLE_TOKEN, kind: 'bill' }).expect(201);
  expect(events.filter((e) => e[0] === 'table:call')).toHaveLength(2);
  await until(() => sent.length === 2);
  expect(sent.map((m) => m.text).sort()).toEqual([
    '🔔 Стол 1: официантты чакырып жатат',
    '🧾 Стол 1: эсепти сурап жатат',
  ]);

  expect((await h.get(API + '/calls')).status).toBe(401);
  expect((await h.get(API + '/calls').set(auth(tok.cook))).status).toBe(403);
  const list = (await h.get(API + '/calls').set(auth(tok.cashier))).body;
  expect(list.map((c) => [c.table_number, c.kind])).toEqual([
    [1, 'waiter'],
    [1, 'bill'],
  ]);
  await post(`/calls/${list[0].id}/done`, {}, 'cashier').expect(204);
  await post('/calls/999/done', {}, 'cashier').expect(404);
  const mine = (await h.get(`${API}/calls/table/${TABLE_TOKEN}`)).body;
  expect(mine.map((c) => c.kind)).toEqual(['bill']);
  // жооп берилгенден кийин кайра чакырса болот
  const again = await post('/calls', { table_token: TABLE_TOKEN, kind: 'waiter' });
  expect(again.body.id).not.toBe(list[0].id);
});

test('смена жок болсо, чакыруу алынбайт', async () => {
  await prisma.shift.updateMany({ data: { closed_at: new Date() } });
  const r = await post('/calls', { table_token: TABLE_TOKEN, kind: 'waiter' });
  expect(r.body.error).toBe('no_open_shift');
});

test('туташтыруу: туура код менен гана, ээси гана', async () => {
  expect((await post('/telegram/link', { target: 'owner' }, 'admin')).status).toBe(403);
  expect((await post('/telegram/check', { target: 'owner' }, 'owner')).body.error).toBe(
    'telegram_link_expired',
  );
  await post('/telegram/link', { target: 'owner' }, 'owner').expect(200);
  updates.push({ message: { text: '/start башкакод', chat: { id: 666 } } });
  expect((await post('/telegram/check', { target: 'owner' }, 'owner')).body.error).toBe(
    'telegram_not_started',
  );
  const { url, r } = await connect('owner', 42);
  expect(url).toMatch(/^https:\/\/t\.me\/cafe_bot\?start=[0-9a-f]{24}$/);
  expect(r.body).toEqual({
    enabled: true,
    owner_linked: true,
    staff_linked: false,
    report_at: '23:30',
  });
  expect((await post('/telegram/unlink', { target: 'owner' }, 'owner')).body.owner_linked).toBe(
    false,
  );
});

test('жокко чыгаруу жана кайтаруу ээсине барат, убактылуу ката кайталанат', async () => {
  await connect('owner', 42);
  await post('/shifts/open', { opening_cash: 0 }, 'cashier').expect(201);
  const status = (id, role, s) =>
    h.patch(`${API}/orders/${id}/status`).set(auth(tok[role])).send({ status: s }).expect(200);
  const a = (await post('/orders', orderBody())).body;
  await status(a.id, 'cook', 'ready');
  await status(a.id, 'cashier', 'served');
  fail = [500, 429];
  const cancel = { reason: 'Кардар кетип калды', pin: '1234' };
  await post(`/orders/${a.id}/cancel`, cancel, 'cashier').expect(200);
  await until(() => sent.length === 1);
  expect(sent[0]).toEqual({
    chat_id: '42',
    text: [
      '❌ Заказ №001 жокко чыгарылды: 660 сом',
      'Лагман × 2, Кара чай (чайнек) × 1 (стол 1, берилген)',
      'Себеби: Кардар кетип калды',
      'Ким: Кассир, PIN менен ырастаган: Админ',
    ].join('\n'),
  });
  const b = (await post('/orders', orderBody())).body;
  await post(`/orders/${b.id}/pay`, { method: 'card' }, 'cashier').expect(200);
  await post(`/orders/${b.id}/refund`, { reason: 'Муздак тамак' }, 'admin').expect(200);
  await until(() => sent.length === 2);
  expect(sent[1].text).toContain('↩️ Заказ №002 боюнча акча кайтарылды: 660 сом');
});

test('Telegram иштебесе да жокко чыгаруу өтөт', async () => {
  await connect('owner', 42);
  fail = [403];
  const o = (await post('/orders', orderBody())).body;
  const r = await post(`/orders/${o.id}/cancel`, { reason: 'Ката заказ' }, 'cashier');
  expect(r.body.status).toBe('cancelled');
});

test('күндүк отчет: убактысында, күнүнө бир жолу, ката болсо кайталанат', async () => {
  await connect('owner', 42);
  await post('/shifts/open', { opening_cash: 0 }, 'cashier');
  const o = (await post('/orders', orderBody())).body;
  await post(`/orders/${o.id}/pay`, { method: 'qr' }, 'cashier').expect(200);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek' }).format(new Date());
  const at = (hhmm) => Date.parse(`${day}T${hhmm}:00+06:00`);
  expect(await tg.tick(at('23:29'))).toBe(false);
  fail = [500];
  await expect(tg.tick(at('23:30'))).rejects.toMatchObject({ code: 'telegram_failed' });
  expect(await tg.tick(at('23:31'))).toBe(true);
  expect(await tg.tick(at('23:32'))).toBe(false);
  expect(sent).toHaveLength(1);
  expect(sent[0].text).toContain('Киреше: 660 сом');
  expect(sent[0].text).toContain('📱 QR 660 сом');
  expect(sent[0].text).toContain('1. Лагман × 2');
  expect(sent[0].text).toContain('⚠️ Жабыла элек смена: 2');

  // эртең мененки убакыт коюлса, кечээки толук күн жөнөтүлөт
  await h
    .patch(API + '/telegram')
    .set(auth(tok.owner))
    .send({ report_at: '09:00' })
    .expect(200);
  expect(
    (
      await h
        .patch(API + '/telegram')
        .set(auth(tok.owner))
        .send({ report_at: '25:00' })
    ).status,
  ).toBe(400);
  await tg.tick(at('09:00') + 24 * 3600_000);
  expect(sent[1].text).toContain('Киреше: 660 сом');
  expect(sent[1].text.split('\n')[0]).toContain(day.split('-').reverse().join('.'));
});

test('токен жок болсо, башка баары иштей берет', async () => {
  const { http: x } = makeApp({ telegram: createTelegram({ token: '', apiUrl }) });
  const st = await x.get(API + '/telegram').set(auth(tok.owner));
  expect(st.body.enabled).toBe(false);
  const r = await x
    .post(API + '/telegram/link')
    .set(auth(tok.owner))
    .send({ target: 'owner' });
  expect(r.body.error).toBe('telegram_no_token');
  await x
    .post(API + '/calls')
    .send({ table_token: TABLE_TOKEN, kind: 'bill' })
    .expect(201);
});
