import { jest } from '@jest/globals';
import ExcelJS from 'exceljs';
import { prisma, resetDb, makeApp, login, auth, orderBody } from './helpers.js';

let http, events, tok;
const API = '/api/v1';

beforeEach(async () => {
  await resetDb();
  ({ http, events } = makeApp());
  tok = {
    owner: await login(http, 'owner'),
    admin: await login(http, 'admin'),
    cashier: await login(http, 'cashier'),
    cook: await login(http, 'cook'),
  };
});
afterAll(() => prisma.$disconnect());

const create = (body = orderBody()) => http.post(API + '/orders').send(body);
const openShift = (cash = 0) =>
  http
    .post(API + '/shifts/open')
    .set(auth(tok.cashier))
    .send({ opening_cash: cash });
const pay = (id, body) => http.post(`${API}/orders/${id}/pay`).set(auth(tok.cashier)).send(body);
const setSt = (id, role, status) =>
  http.patch(`${API}/orders/${id}/status`).set(auth(tok[role])).send({ status });
// Кухня даярдайт, кассир берет — андан кийин гана төлөм
async function serve(id) {
  await setSt(id, 'cook', 'cooking').expect(200);
  await setSt(id, 'cook', 'ready').expect(200);
  await setSt(id, 'cashier', 'served').expect(200);
}

describe('кирүү жана ролдор', () => {
  test('туура эмес сырсөз — 401, бөгөттөлгөн — 403', async () => {
    expect(
      (await http.post(API + '/auth/login').send({ login: 'owner', password: 'x' })).status,
    ).toBe(401);
    expect(
      (await http.post(API + '/auth/login').send({ login: 'nobody', password: 'x' })).body.error,
    ).toBe('invalid_credentials');
    const users = (await http.get(API + '/admin/data').set(auth(tok.admin))).body.users;
    const cook = users.find((u) => u.login === 'cook');
    await http
      .patch(`${API}/admin/users/${cook.id}`)
      .set(auth(tok.admin))
      .send({ is_active: false })
      .expect(200);
    expect(
      (await http.post(API + '/auth/login').send({ login: 'cook', password: 'cook123' })).status,
    ).toBe(403);
    // мурунку токен да дароо иштебей калат
    expect((await http.get(API + '/orders').set(auth(tok.cook))).status).toBe(401);
  });

  test('кассир отчетту, ашпозчу админди көрбөйт; ээси баарын көрөт', async () => {
    expect(
      (await http.get(API + '/reports/summary?period=day').set(auth(tok.cashier))).status,
    ).toBe(403);
    expect((await http.get(API + '/admin/data').set(auth(tok.cook))).status).toBe(403);
    expect((await http.get(API + '/orders')).status).toBe(401);
    expect((await http.get(API + '/orders').set(auth('garbage'))).status).toBe(401);
    expect((await http.get(API + '/admin/data').set(auth(tok.owner))).status).toBe(200);
    expect((await http.get(API + '/reports/summary?period=day').set(auth(tok.owner))).status).toBe(
      200,
    );
  });

  test('сырсөз хэши жооптордо жок', async () => {
    const res = await http.get(API + '/admin/data').set(auth(tok.admin));
    expect(JSON.stringify(res.body)).not.toMatch(/password_hash|\$2b\$/);
  });
});

describe('заказдын жолу', () => {
  test('баа серверде эсептелет, номер күн сайын 001ден', async () => {
    const res = await create({
      ...orderBody(),
      total_amount: 1,
      items: [
        { menu_item_id: 1, quantity: 2, price: 1 },
        { menu_item_id: 10, quantity: 1 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.total_amount).toBe(660);
    expect(res.body.order_number).toBe('001');
    expect(res.body.status).toBe('accepted');
    expect(res.body.customer_phone).toBeUndefined(); // кардардын барагына жеке маалымат кайтпайт
    expect((await create()).body.order_number).toBe('002');
    expect(events.map((e) => e[0])).toEqual(['order:new', 'order:new']);
  });

  test('текшерүү: аты/телефон милдеттүү, стол бар болушу керек, QR-токен', async () => {
    expect((await create(orderBody({ customer_name: '' }))).status).toBe(400);
    expect((await create(orderBody({ customer_phone: 'abc' }))).status).toBe(400);
    expect((await create(orderBody({ type: 'dine_in' }))).status).toBe(400);
    expect((await create(orderBody({ type: 'dine_in', table_number: 99 }))).body.error).toBe(
      'table_not_found',
    );
    expect((await create(orderBody({ items: [] }))).status).toBe(400);
    const t = await prisma.cafeTable.findFirst({ where: { number: 7 } });
    const tbl = await http.get(`${API}/tables/by-token/${t.qr_token}`);
    expect(tbl.body.number).toBe(7);
    const res = await create(orderBody({ type: 'dine_in', table_token: t.qr_token }));
    expect(res.body.table_number).toBe(7);
  });

  test('толук жол: кабыл алынды → кухня (баасыз) → даяр → берилди → төлөм → чек', async () => {
    const o = (await create()).body;
    // заказ ошол замат кухняда көрүнөт, баасыз
    const kitchen = await http.get(API + '/orders?status=accepted,cooking').set(auth(tok.cook));
    expect(kitchen.body).toHaveLength(1);
    expect(JSON.stringify(kitchen.body)).not.toMatch(
      /total_amount|unit_price|line_total|customer_phone/,
    );
    expect((await pay(o.id, { method: 'card' })).body.error).toBe('shift_not_open');
    await openShift(500).expect(201);
    // берилгенге чейин төлөнбөйт
    expect((await pay(o.id, { method: 'card' })).body.error).toBe('order_not_payable');

    expect((await setSt(o.id, 'cashier', 'cooking')).body.error).toBe('invalid_status_transition');
    await setSt(o.id, 'cook', 'cooking').expect(200);
    await setSt(o.id, 'cook', 'ready').expect(200);
    expect((await setSt(o.id, 'cook', 'served')).status).toBe(409);
    expect((await pay(o.id, { method: 'card' })).body.error).toBe('order_not_payable');
    await setSt(o.id, 'cashier', 'served').expect(200);

    expect((await pay(o.id, { method: 'cash', received_amount: 100 })).body.error).toBe(
      'insufficient_cash',
    );
    const paid = await pay(o.id, { method: 'cash', received_amount: 1000 });
    expect(paid.status).toBe(200);
    expect(paid.body.payment.change_amount).toBe(340);
    expect(paid.body.receipt.receipt_number).toBe('000001');
    expect(paid.body.order.status).toBe('paid');
    expect(events.map((e) => e[0])).toEqual(expect.arrayContaining(['order:paid', 'order:status']));
    // экинчи жолу төлөнбөйт
    expect((await pay(o.id, { method: 'card' })).body.error).toBe('order_not_payable');

    const status = await http.get(`${API}/orders/${o.id}/status`);
    expect(status.body.status).toBe('paid');
    expect(status.body.status_history.map((h) => h.status)).toEqual([
      'accepted',
      'cooking',
      'ready',
      'served',
      'paid',
    ]);

    const rc = await http.get(`${API}/receipts/${o.id}`).set(auth(tok.cashier));
    expect(rc.body.cashier).toBe('Кассир');
    expect(rc.body.payment.received_amount).toBe(1000);
    const pdf = await http
      .get(`${API}/receipts/${o.id}/pdf?width=58`)
      .set(auth(tok.cashier))
      .buffer(true);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  test('бир заказды эки жолу бир убакта төлөө мүмкүн эмес', async () => {
    await openShift();
    const o = (await create()).body;
    await serve(o.id);
    const rs = await Promise.all([
      pay(o.id, { method: 'card' }),
      pay(o.id, { method: 'card' }),
      pay(o.id, { method: 'qr' }),
    ]);
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await prisma.payment.count()).toBe(1);
  });

  test('смена жабылып жатканда төлөм жабык сменага жабышпайт (Z-отчёт толук)', async () => {
    await openShift();
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push((await create()).body.id);
    for (const id of ids) await serve(id);
    const [close, ...pays] = await Promise.all([
      http
        .post(API + '/shifts/close')
        .set(auth(tok.cashier))
        .send({ closing_cash: 0 }),
      ...ids.map((id) => pay(id, { method: 'card' })),
    ]);
    expect(close.status).toBe(200);
    const paidInShift = await prisma.payment.count({ where: { shift_id: close.body.id } });
    // Z-отчёттогу заказдар = ушул сменага жазылган бардык төлөмдөр
    expect(close.body.z_report.orders).toBe(paidInShift);
    // калган төлөмдөр смена жабык деп четке кагылган
    expect(pays.filter((r) => r.status === 409).length).toBe(ids.length - paidInShift);
  });

  test('жокко чыгаруу себеби менен; төлөнгөнүн жокко чыгарууга болбойт; кайтаруу админ/ээси гана', async () => {
    await openShift();
    const a = (await create()).body;
    expect(
      (await http.post(`${API}/orders/${a.id}/cancel`).set(auth(tok.cashier)).send({ reason: '' }))
        .status,
    ).toBe(400);
    await http
      .post(`${API}/orders/${a.id}/cancel`)
      .set(auth(tok.cashier))
      .send({ reason: 'Кардар келген жок' })
      .expect(200);
    const b = (await create()).body;
    expect(
      (
        await http
          .post(`${API}/orders/${b.id}/refund`)
          .set(auth(tok.owner))
          .send({ reason: 'Муздак' })
      ).body.error,
    ).toBe('order_not_refundable');
    await serve(b.id);
    await pay(b.id, { method: 'card' }).expect(200);
    expect(
      (
        await http
          .post(`${API}/orders/${b.id}/cancel`)
          .set(auth(tok.cashier))
          .send({ reason: 'Ката заказ' })
      ).body.error,
    ).toBe('only_unpaid_can_be_cancelled');
    expect(
      (
        await http
          .post(`${API}/orders/${b.id}/refund`)
          .set(auth(tok.cashier))
          .send({ reason: 'Муздак' })
      ).status,
    ).toBe(403);
    await http
      .post(`${API}/orders/${b.id}/refund`)
      .set(auth(tok.owner))
      .send({ reason: 'Муздак' })
      .expect(200);
    expect(
      (
        await http
          .post(`${API}/orders/${b.id}/refund`)
          .set(auth(tok.owner))
          .send({ reason: 'Кайра' })
      ).body.error,
    ).toBe('order_not_refundable');
    const log = (await http.get(API + '/admin/audit').set(auth(tok.admin))).body.map(
      (l) => l.action,
    );
    expect(log).toEqual(expect.arrayContaining(['order_cancel', 'order_refund']));
  });

  test('жок позиция жана заказ кабыл алуу токтотулганда', async () => {
    await http
      .patch(API + '/admin/menu-items/1')
      .set(auth(tok.admin))
      .send({ is_available: false })
      .expect(200);
    expect((await create()).body.error).toBe('item_unavailable');
    await http
      .put(API + '/admin/settings')
      .set(auth(tok.admin))
      .send({ accepting_orders: false })
      .expect(200);
    expect(
      (await create(orderBody({ items: [{ menu_item_id: 2, quantity: 1 }] }))).body.error,
    ).toBe('not_accepting_orders');
    // кассир кафеде заказды баары бир түзө алат
    const r = await http
      .post(API + '/orders')
      .set(auth(tok.cashier))
      .send({ type: 'takeaway', items: [{ menu_item_id: 2, quantity: 1 }] });
    expect(r.status).toBe(201);
    expect(events.some((e) => e[0] === 'menu:updated')).toBe(true);
  });
});

describe('смена жана отчеттор', () => {
  test('Z-отчёт чектердин суммасына дал келет, отчет оборот менен дал келет', async () => {
    await openShift(1000);
    const ids = [];
    for (const m of ['cash', 'card', 'qr'])
      ids.push([(await create(orderBody({ payment_method: m }))).body.id, m]);
    const x = (await create()).body;
    for (const [id, m] of ids) {
      await serve(id);
      await pay(id, { method: m, received_amount: m === 'cash' ? 700 : undefined }).expect(200);
    }
    await http
      .post(`${API}/orders/${x.id}/cancel`)
      .set(auth(tok.cashier))
      .send({ reason: 'Ката заказ' })
      .expect(200);

    const cur = await http.get(API + '/shifts/current').set(auth(tok.cashier));
    expect(cur.body.totals.total).toBe(1980);

    const z = (
      await http
        .post(API + '/shifts/close')
        .set(auth(tok.cashier))
        .send({ closing_cash: 1650 })
    ).body;
    expect(z.z_report).toMatchObject({
      total: 1980,
      total_cash: 660,
      total_card: 660,
      total_qr: 660,
      expected_cash: 1660,
      difference: -10,
      orders: 3,
    });
    expect(z.z_report.cancelled.count).toBe(1);
    expect(z.z_report.receipts).toEqual(['000001', '000002', '000003']);
    expect(
      (
        await http
          .post(API + '/shifts/close')
          .set(auth(tok.cashier))
          .send({ closing_cash: 0 })
      ).body.error,
    ).toBe('shift_not_open');

    const s = (await http.get(API + '/reports/summary?period=day').set(auth(tok.owner))).body;
    expect(s.current).toMatchObject({ turnover: 1980, orders: 3, average: 660 });
    expect(s.current.by_method).toEqual({ cash: 660, card: 660, qr: 660 });
    expect(s.current.by_source).toEqual({ site: 1980, cashier: 0 });
    for (const period of ['days30', 'year']) {
      const p = await http.get(`${API}/reports/summary?period=${period}`).set(auth(tok.owner));
      expect(p.status).toBe(200);
      expect(p.body.current.turnover).toBe(1980);
    }
    expect(s.current.cancelled).toEqual({ count: 1, amount: 660 });

    const zpdf = await http
      .get(`${API}/shifts/${z.id}/z-report.pdf`)
      .set(auth(tok.cashier))
      .buffer(true);
    expect(zpdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  test('кайтарылган оборотко кирбейт; баа өзгөрсө эски заказ өзгөрбөйт; ТОП жана саат', async () => {
    await openShift();
    const a = (await create()).body;
    const b = (await create()).body;
    await serve(a.id);
    await serve(b.id);
    await pay(a.id, { method: 'card' });
    await pay(b.id, { method: 'card' });
    await http
      .post(`${API}/orders/${b.id}/refund`)
      .set(auth(tok.admin))
      .send({ reason: 'Кайтаруу' })
      .expect(200);

    const item = (await http.get(API + '/admin/data').set(auth(tok.admin))).body.menu_items.find(
      (i) => i.id === 1,
    );
    await http
      .put(API + '/admin/menu-items/1')
      .set(auth(tok.admin))
      .send({ ...item, price: 999 })
      .expect(200);
    expect((await http.get(`${API}/orders/${a.id}/status`)).body.total_amount).toBe(660);
    expect((await http.get(API + '/menu')).body.items.find((i) => i.id === 1).price).toBe(999);

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bishkek' }).format(new Date());
    const rep = (
      await http.get(`${API}/reports/range?from=${today}&to=${today}`).set(auth(tok.owner))
    ).body;
    expect(rep.summary.turnover).toBe(660);
    expect(rep.summary.refunded).toEqual({ count: 1, amount: 660 });
    expect(rep.top_items[0]).toMatchObject({ name: 'Лагман', quantity: 2, total: 560 });
    expect(rep.by_hour.reduce((s, h) => s + h.total, 0)).toBe(660);
    expect(rep.by_day).toHaveLength(1);
    expect(rep.by_cashier).toEqual([
      expect.objectContaining({ cashier: 'Кассир', orders: 1, total: 660 }),
    ]);
    expect(rep.by_category.map((c) => c.category)).toEqual(['Ысык тамактар', 'Суусундуктар']);
    const log = (await http.get(API + '/admin/audit').set(auth(tok.admin))).body;
    expect(log.find((l) => l.action === 'price_change')).toMatchObject({
      old_value: 280,
      new_value: 999,
      user_name: 'Админ',
    });

    const orders = (
      await http
        .get(`${API}/reports/orders?from=0&to=${Date.now() + 1000}&status=refunded`)
        .set(auth(tok.owner))
    ).body;
    expect(orders).toHaveLength(1);

    const xlsx = await http
      .get(`${API}/reports/export?from=${today}&to=${today}&format=xlsx`)
      .set(auth(tok.owner))
      .buffer(true)
      .parse((res, cb) => {
        const c = [];
        res.on('data', (d) => c.push(d));
        res.on('end', () => cb(null, Buffer.concat(c)));
      });
    expect(xlsx.status).toBe(200);
    expect(xlsx.body.subarray(0, 2).toString()).toBe('PK');
    const orderSheetRows = async (query) => {
      const r = await http
        .get(`${API}/reports/export?from=${today}&to=${today}&format=xlsx${query}`)
        .set(auth(tok.owner))
        .buffer(true)
        .parse((res, cb) => {
          const c = [];
          res.on('data', (d) => c.push(d));
          res.on('end', () => cb(null, Buffer.concat(c)));
        });
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(r.body);
      return wb.getWorksheet('Заказдар').rowCount - 1; // баш сапсыз
    };
    expect(await orderSheetRows('')).toBe(2);
    // таблицадагы фильтрлер экспортко да колдонулат
    expect(await orderSheetRows('&status=refunded')).toBe(1);
    expect(await orderSheetRows('&method=qr')).toBe(0);
    const pdf = await http
      .get(`${API}/reports/export?from=${today}&to=${today}&format=pdf`)
      .set(auth(tok.owner))
      .buffer(true);
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });

  test('демо тарых', async () => {
    await http
      .post(API + '/dev/demo-history')
      .set(auth(tok.owner))
      .expect(204);
    const s = (await http.get(API + '/reports/summary?period=week').set(auth(tok.owner))).body;
    expect(s.current.orders).toBeGreaterThan(50);
    expect(s.previous.turnover).toBeGreaterThan(0);
    const shifts = (await http.get(API + '/shifts').set(auth(tok.owner))).body;
    expect(shifts.length).toBe(60);
    expect(shifts.every((x) => x.z_report.difference === 0)).toBe(true);
  });
});

describe('админ', () => {
  test('категория: тартип, жашыруу; позиция архивге', async () => {
    const c = (
      await http
        .post(API + '/admin/categories')
        .set(auth(tok.admin))
        .send({ name_ky: 'Шорполор', name_ru: 'Супы' })
    ).body;
    await http
      .put(API + '/admin/categories/order')
      .set(auth(tok.admin))
      .send({ ids: [c.id, 1, 2, 3, 4] })
      .expect(204);
    let menu = (await http.get(API + '/menu')).body;
    expect(menu.categories[0].name).toEqual({ ky: 'Шорполор', ru: 'Супы' });
    expect((await http.delete(API + '/admin/categories/1').set(auth(tok.admin))).body.error).toBe(
      'category_not_empty',
    );
    await http.delete(`${API}/admin/categories/${c.id}`).set(auth(tok.admin)).expect(204);
    await http
      .patch(API + '/admin/menu-items/2')
      .set(auth(tok.admin))
      .send({ is_archived: true })
      .expect(200);
    menu = (await http.get(API + '/menu')).body;
    expect(menu.items.some((i) => i.id === 2)).toBe(false);
    expect(menu.categories).toHaveLength(4);
  });

  test('кызматкерлер: админ ээсин түзө албайт, логин уникалдуу', async () => {
    const u = { name: 'Жаңы', login: 'kassa2', password: 'secret12', role: 'cashier' };
    await http
      .post(API + '/admin/users')
      .set(auth(tok.admin))
      .send(u)
      .expect(201);
    expect(
      (
        await http
          .post(API + '/admin/users')
          .set(auth(tok.admin))
          .send(u)
      ).body.error,
    ).toBe('login_taken');
    expect(
      (
        await http
          .post(API + '/admin/users')
          .set(auth(tok.admin))
          .send({ ...u, login: 'boss2', role: 'owner' })
      ).status,
    ).toBe(403);
    expect(
      (await http.post(API + '/auth/login').send({ login: 'kassa2', password: 'secret12' })).status,
    ).toBe(200);
  });

  test('сүрөт жүктөө: 2 МБ чейин, сүрөт гана', async () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
    const ok = await http
      .post(API + '/admin/upload')
      .set(auth(tok.admin))
      .attach('image', png, { filename: 'a.png', contentType: 'image/png' });
    expect(ok.status).toBe(201);
    expect(ok.body.url).toMatch(/^\/uploads\/[0-9a-f]+\.png$/);
    await http.get(ok.body.url).expect(200);
    const fake = await http
      .post(API + '/admin/upload')
      .set(auth(tok.admin))
      .attach('image', Buffer.from('<script>'), { filename: 'x.png', contentType: 'image/png' });
    expect(fake.body.error).toBe('invalid_file_type');
    const big = await http
      .post(API + '/admin/upload')
      .set(auth(tok.admin))
      .attach('image', Buffer.alloc(2 * 1024 * 1024 + 10), {
        filename: 'b.jpg',
        contentType: 'image/jpeg',
      });
    expect(big.body.error).toBe('file_too_large');
    // жалган шилтеме кабыл алынбайт
    const item = (await http.get(API + '/admin/data').set(auth(tok.admin))).body.menu_items[0];
    expect(
      (
        await http
          .put(API + '/admin/menu-items/1')
          .set(auth(tok.admin))
          .send({ ...item, image_url: 'javascript:alert(1)' })
      ).status,
    ).toBe(400);
  });
});

describe('rate limit', () => {
  test('кирүүгө чек бар', async () => {
    const { http: h } = makeApp({ rateLimit: { loginPerMinute: 3 } });
    const codes = [];
    for (let i = 0; i < 5; i++)
      codes.push(
        (await h.post(API + '/auth/login').send({ login: 'owner', password: 'bad' })).status,
      );
    expect(codes).toEqual([401, 401, 401, 429, 429]);
  });
});

jest.setTimeout(60000);
