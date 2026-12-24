import { describe, it, expect, beforeEach } from 'vitest';
import { LocalServer } from '../src/api/local/server.js';
import { createDbStore, memoryStorage } from '../src/api/local/storage.js';
import { periodRange, dayKey } from '../src/utils/time.js';
import { isOpenAt, parseHours } from '../shared/hours.js';
import { portionWeight } from '../shared/portions.js';
import { reportDay, dailyText } from '../shared/telegram.js';
import { matcher } from '../src/utils/search.js';
import menu from '../src/data/menu.json';
import { mul, sum, formatSom } from '../src/utils/money.js';

function bus() {
  const events = [];
  return { events, emit: (e, d) => events.push([e, d]), on: () => () => {} };
}

// 2026-12-15 12:00 Бишкек убактысы = 06:00 UTC
let now = Date.UTC(2026, 11, 15, 6, 0, 0);
let srv, b, tok, tableToken;

const login = async (l) => (await srv.login({ login: l, password: l + '123' })).token;
const order = (extra = {}) => ({
  type: 'dine_in',
  table_token: tableToken,
  customer_name: 'Асан',
  customer_phone: '+996 555 123 456',
  payment_method: 'cash',
  items: [
    { menu_item_id: 1, quantity: 2 },
    { menu_item_id: 10, quantity: 1 },
  ],
  ...extra,
});

// Кухня даярдайт, кассир берет — андан кийин гана төлөм
async function cookAndServe(id) {
  await srv.setOrderStatus(tok.cook, id, 'cooking');
  await srv.setOrderStatus(tok.cook, id, 'ready');
  await srv.setOrderStatus(tok.cashier, id, 'served');
}
const payServed = async (id, body) => {
  await cookAndServe(id);
  return srv.payOrder(tok.cashier, id, body);
};

beforeEach(async () => {
  now = Date.UTC(2026, 11, 15, 6, 0, 0);
  b = bus();
  srv = new LocalServer({ store: createDbStore(memoryStorage()), bus: b, now: () => now });
  await srv.ready;
  tok = {
    owner: await login('owner'),
    admin: await login('admin'),
    cashier: await login('cashier'),
    cook: await login('cook'),
  };
  tableToken = (await srv.adminData(tok.admin)).tables[2].qr_token;
  // Кардар заказ бере алышы үчүн башка кассирдин сменасы ачык
  await srv.createUser(tok.admin, { name: 'Экинчи', login: 'cashier2', password: 'cashier2123', role: 'cashier' });
  tok.cashier2 = await login('cashier2');
  await srv.openShift(tok.cashier2, { opening_cash: 0 });
});

describe('money', () => {
  it('float катасыз эсептейт', () => {
    expect(mul(0.1, 3)).toBe(0.3);
    expect(sum([0.1, 0.2])).toBe(0.3);
    expect(formatSom(1250)).toBe('1 250 сом');
    expect(formatSom(12.5)).toBe('12,50 сом');
  });
});

describe('time', () => {
  it('Бишкек убактысы боюнча күн', () => {
    // 2026-12-15 23:30 Бишкек = 17:30 UTC
    expect(dayKey(Date.UTC(2026, 11, 15, 17, 30))).toBe('2026-12-15');
    // 2026-12-16 00:30 Бишкек = 18:30 UTC
    expect(dayKey(Date.UTC(2026, 11, 15, 18, 30))).toBe('2026-12-16');
    // күндүн башталышы 04:00 болсо 00:30 мурунку күнгө кирет
    expect(dayKey(Date.UTC(2026, 11, 15, 18, 30), 4)).toBe('2026-12-15');
  });
  it('мезгилдер', () => {
    const r = periodRange('day', now);
    expect(r.from).toBe(Date.UTC(2026, 11, 14, 18, 0));
    const m = periodRange('month', now);
    expect(dayKey(m.from)).toBe('2026-12-01');
    expect(dayKey(m.prevFrom)).toBe('2026-11-01');
  });
});

describe('заказдын жолу', () => {
  it('баа серверде эсептелет, кардар жиберген баа эске алынбайт', async () => {
    const o = await srv.createOrder({ ...order(), total_amount: 1 });
    expect(o.total_amount).toBe(280 * 2 + 100);
    expect(o.order_number).toBe('001');
    expect(o.status).toBe('accepted');
    expect(b.events.map((e) => e[0])).toContain('order:new');
  });

  it('«Алып кетүүгө» аты жана телефону милдеттүү, «Кафеде» — столдун QR’ы менен гана', async () => {
    await expect(srv.createOrder(order({ type: 'takeaway', customer_name: '' }))).rejects.toMatchObject({ status: 400 });
    await expect(srv.createOrder(order({ table_token: null, table_number: 3 }))).rejects.toMatchObject({ status: 400 });
    const o = await srv.createOrder(order({ customer_name: '', customer_phone: '' }));
    expect(o.table_number).toBe(3);
  });

  it('жол: кабыл алынды → кухня → даяр → берилди → төлөм; сменасыз төлөм жок; сдача; чек', async () => {
    const o = await srv.createOrder(order());
    // заказ ошол замат кухняда, баасыз
    const kitchen = await srv.listOrders(tok.cook, { status: 'accepted,cooking' });
    expect(kitchen).toHaveLength(1);
    expect(kitchen[0].total_amount).toBeUndefined();
    expect(kitchen[0].items[0].unit_price).toBeUndefined();

    await srv.openShift(tok.cashier, { opening_cash: 500 });
    await srv.setOrderStatus(tok.cook, o.id, 'cooking');
    await srv.setOrderStatus(tok.cook, o.id, 'ready');
    await expect(srv.setOrderStatus(tok.cook, o.id, 'served')).rejects.toMatchObject({ status: 409 });
    await srv.setOrderStatus(tok.cashier, o.id, 'served');
    expect((await srv.getOrderStatus(o.id)).status).toBe('served');

    await srv.closeShift(tok.cashier, { closing_cash: 500 });
    await expect(srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 1000 })).rejects.toMatchObject({ code: 'shift_not_open' });
    await srv.openShift(tok.cashier, { opening_cash: 500 });
    await expect(srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 100 })).rejects.toMatchObject({ code: 'insufficient_cash' });
    const r = await srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 1000 });
    expect(r.payment.change_amount).toBe(340);
    expect(r.receipt.receipt_number).toBe('000001');
    expect(r.order.status).toBe('paid');
    expect((await srv.getOrderStatus(o.id)).status_history.map((h) => h.status)).toEqual(['accepted', 'cooking', 'ready', 'served', 'paid']);
    expect(b.events.map((e) => e[0])).toContain('order:paid');
    // төлөнгөндөн кийин жокко чыгарууга болбойт
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason: 'Кеч калды' })).rejects.toMatchObject({ code: 'only_unpaid_can_be_cancelled' });
  });

  it('жокко чыгаруу: себеби милдеттүү, төлөнгөнүн жокко чыгарууга болбойт', async () => {
    const o = await srv.createOrder(order());
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason: '' })).rejects.toMatchObject({ status: 400 });
    // төлөнө элек заказды кухняда болсо да жокко чыгарса болот
    await srv.setOrderStatus(tok.cook, o.id, 'cooking');
    await srv.cancelOrder(tok.cashier, o.id, { reason: 'Кардар келген жок' });
    expect((await srv.getOrderStatus(o.id)).status).toBe('cancelled');
    const log = await srv.auditLog(tok.admin);
    expect(log.some((l) => l.action === 'order_cancel')).toBe(true);
  });

  it('кайтарууну кассир жасай албайт, админ/ээси жасайт', async () => {
    await srv.openShift(tok.cashier, { opening_cash: 0 });
    const o = await srv.createOrder(order());
    await expect(srv.refundOrder(tok.admin, o.id, { reason: 'Тамак муздак' })).rejects.toMatchObject({ code: 'order_not_refundable' });
    await payServed(o.id, { method: 'card' });
    await expect(srv.refundOrder(tok.cashier, o.id, { reason: 'Тамак муздак' })).rejects.toMatchObject({ status: 403 });
    await srv.refundOrder(tok.owner, o.id, { reason: 'Тамак муздак' });
    expect((await srv.getOrderStatus(o.id)).status).toBe('refunded');
  });
});

describe('смена жана отчеттор', () => {
  it('Z-отчеттун суммасы чектердин суммасына дал келет', async () => {
    await srv.openShift(tok.cashier, { opening_cash: 1000 });
    const a = await srv.createOrder(order());
    const c = await srv.createOrder(order({ payment_method: 'card' }));
    const q = await srv.createOrder(order({ payment_method: 'qr' }));
    const x = await srv.createOrder(order());
    await payServed(a.id, { method: 'cash', received_amount: 700 });
    await payServed(c.id, { method: 'card' });
    await payServed(q.id, { method: 'qr' });
    await srv.cancelOrder(tok.cashier, x.id, { reason: 'Ката заказ' });
    const z = await srv.closeShift(tok.cashier, { closing_cash: 1660 });
    expect(z.z_report.total).toBe(660 * 3);
    expect(z.z_report.total_cash).toBe(660);
    expect(z.z_report.total_card).toBe(660);
    expect(z.z_report.total_qr).toBe(660);
    expect(z.z_report.expected_cash).toBe(1660);
    expect(z.z_report.difference).toBe(0);
    expect(z.z_report.cancelled.count).toBe(1);

    const s = await srv.reportSummary(tok.owner, 'day');
    expect(s.current.turnover).toBe(1980);
    expect(s.current.orders).toBe(3);
    expect(s.current.average).toBe(660);
    expect(s.current.cancelled.count).toBe(1);
  });

  it('кайтарылган заказ оборотко кирбейт; меню баасы өзгөрсө эски заказ өзгөрбөйт', async () => {
    await srv.openShift(tok.cashier, { opening_cash: 0 });
    const a = await srv.createOrder(order());
    const b2 = await srv.createOrder(order());
    await payServed(a.id, { method: 'card' });
    await payServed(b2.id, { method: 'card' });
    await srv.refundOrder(tok.admin, b2.id, { reason: 'Кайтаруу' });
    const data = await srv.adminData(tok.admin);
    const lagman = data.menu_items.find((i) => i.id === 1);
    await srv.saveMenuItem(tok.admin, 1, { ...lagman, price: 999 });
    const st = await srv.getOrderStatus(a.id);
    expect(st.total_amount).toBe(660);
    const rep = await srv.reportRange(tok.owner, '2026-12-15', '2026-12-15');
    expect(rep.summary.turnover).toBe(660);
    expect(rep.summary.refunded.count).toBe(1);
    expect(rep.top_items[0].name).toBe('Лагман');
    expect(rep.by_hour[12].total).toBe(660);
    expect((await srv.auditLog(tok.admin)).some((l) => l.action === 'price_change')).toBe(true);
  });

  it('ролдор бөлүнгөн', async () => {
    await expect(srv.reportSummary(tok.cashier, 'day')).rejects.toMatchObject({ status: 403 });
    await expect(srv.adminData(tok.cook)).rejects.toMatchObject({ status: 403 });
    await expect(srv.listOrders(null)).rejects.toMatchObject({ status: 401 });
    await expect(srv.adminData(tok.owner)).resolves.toBeTruthy();
    now += 13 * 3600 * 1000; // 12 сааттан кийин токен эскирет
    await expect(srv.adminData(tok.admin)).rejects.toMatchObject({ code: 'token_expired' });
  });

  it('жок позицияга заказ берилбейт; заказ кабыл алуу токтотулса кардар заказ бере албайт', async () => {
    await srv.setItemFlags(tok.admin, 1, { is_available: false });
    await expect(srv.createOrder(order())).rejects.toMatchObject({ code: 'item_unavailable' });
    await srv.saveSettings(tok.admin, { accepting_orders: false });
    await expect(srv.createOrder(order({ items: [{ menu_item_id: 2, quantity: 1 }] }))).rejects.toMatchObject({ code: 'not_accepting_orders' });
  });

  it('демо тарых отчетторду толтурат', async () => {
    await srv.generateDemoHistory(tok.owner, 40);
    const m = await srv.reportSummary(tok.owner, 'week');
    expect(m.current.orders).toBeGreaterThan(50);
    expect(m.previous.turnover).toBeGreaterThan(0);
    const shifts = await srv.listShifts(tok.owner);
    expect(shifts.filter((s) => s.closed_at).every((s) => s.z_report.difference === 0)).toBe(true);
  });
});

describe('браузердеги эски демо базаны жаңыртуу', () => {
  it('v1 → v2: аталыш, жаңы тамактар, мурун төлөнгөн заказдар', async () => {
    const { createInitialDb, migrateDb, DB_VERSION } = await import('../src/api/local/seed.js');
    const db = await createInitialDb(now);
    db.version = 1;
    db.settings.name = 'Ала-Тоо Кафе';
    db.menu_items = db.menu_items.slice(0, 16);
    db.seq.menu_items = 17; // админ мурун бир позиция кошкон
    db.menu_items.push({ ...db.menu_items[0], id: 17, name: 'Админдин тамагы' });
    db.orders = [
      { id: 'a', status: 'accepted' },
      { id: 'b', status: 'cooking', paid_at: now },
      { id: 'c', status: 'served', paid_at: now },
    ];
    expect(migrateDb(db)).toBe(true);
    expect(db.version).toBe(DB_VERSION);
    expect(db.settings.name).toBe('Байэл');
    expect(db.menu_items.find((i) => i.name === 'Бешбармак')).toBeTruthy();
    expect(db.menu_items.find((i) => i.name === 'Админдин тамагы').id).toBe(17);
    expect(new Set(db.menu_items.map((i) => i.id)).size).toBe(db.menu_items.length);
    expect(db.orders.map((o) => o.status)).toEqual(['accepted', 'paid', 'paid']);
    expect(migrateDb(db)).toBe(false);
  });

  it('v2 → v3: сүрөтү жок тамактарга сүрөт, админдики сакталат', async () => {
    const { createInitialDb, migrateDb } = await import('../src/api/local/seed.js');
    const db = await createInitialDb(now);
    expect(db.menu_items.every((i) => !i.image_url?.includes('wikimedia'))).toBe(true);
    db.version = 2;
    for (const i of db.menu_items) i.image_url = null;
    db.menu_items[0].image_url = 'data:image/webp;base64,AAAA';
    expect(migrateDb(db)).toBe(true);
    expect(db.menu_items[0].image_url).toBe('data:image/webp;base64,AAAA');
    expect(db.menu_items[2].image_url).toMatch(/^dishes\//);
  });

  it('эски базада админге демо PIN коюлат', async () => {
    const { createInitialDb } = await import('../src/api/local/seed.js');
    const db = await createInitialDb(now);
    db.version = 3;
    for (const u of db.users) delete u.pin_hash;
    const store = createDbStore(memoryStorage());
    store.save(db);
    const old = new LocalServer({ store, bus: bus(), now: () => now });
    await old.ready;
    expect(store.load().users.filter((u) => u.pin_hash).map((u) => u.login)).toEqual(['admin']);
  });

  it('v3 → v4: орусчасы кошулат, админ өзгөрткөн сүрөттөмө которулбайт', async () => {
    const { createInitialDb, migrateDb } = await import('../src/api/local/seed.js');
    const db = await createInitialDb(now);
    db.version = 3;
    for (const i of db.menu_items) {
      delete i.name_ru;
      delete i.description_ru;
      delete i.weight_ru;
      i.image_url = 'https://thumb.wikimedia.org/x.jpg';
    }
    db.menu_items[1].description = 'Өзгөргөн';
    migrateDb(db);
    expect(db.menu_items[2]).toMatchObject({ name_ru: 'Манты', weight_ru: '5 шт.' });
    expect(db.menu_items[1]).toMatchObject({ name_ru: 'Плов', description_ru: '' });
    expect(db.menu_items.some((i) => i.image_url?.includes('wikimedia'))).toBe(false);
  });
});

describe('заказ кабыл алуунун эрежелери', () => {
  const away = (extra) => srv.createOrder(order({ type: 'takeaway', table_token: null, ...extra }));

  it('түнкү 3төгү жана сменасыз заказ алынбайт', async () => {
    now = Date.UTC(2026, 11, 14, 21, 0); // 15-декабрь 03:00 Бишкек
    await expect(srv.createOrder(order())).rejects.toMatchObject({ code: 'cafe_closed' });
    now = Date.UTC(2026, 11, 15, 6, 0);
    await srv.closeShift(tok.cashier2, { closing_cash: 0 });
    expect((await srv.getMenu()).cafe.shift_open).toBe(false);
    await expect(srv.createOrder(order())).rejects.toMatchObject({ code: 'no_open_shift' });
    await srv.openShift(tok.cashier, { opening_cash: 0 });
    await expect(srv.createOrder(order())).resolves.toBeTruthy();
  });

  it('«Алып кетүүнү» кассир ырастамайынча кухня көрбөйт', async () => {
    const o = await away();
    expect(o.status).toBe('pending');
    expect(await srv.listOrders(tok.cook)).toHaveLength(0);
    await srv.setOrderStatus(tok.cashier, o.id, 'accepted');
    expect(await srv.listOrders(tok.cook)).toHaveLength(1);
  });

  it('«Төлөдүм», алдын ала төлөм, берилгенде жабылат', async () => {
    await srv.openShift(tok.cashier, { opening_cash: 0 });
    const o = await away();
    const c = await srv.claimPayment(o.id);
    await srv.claimPayment(o.id);
    expect(c.payment_claimed_at).toBe(now);
    expect(b.events.filter((e) => e[0] === 'order:claim')).toHaveLength(1);
    const r = await srv.payOrder(tok.cashier, o.id, { method: 'qr' });
    expect(r.order.status).toBe('accepted');
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason: 'Ката заказ' })).rejects.toMatchObject({ code: 'only_unpaid_can_be_cancelled' });
    await srv.setOrderStatus(tok.cook, o.id, 'ready');
    expect((await srv.setOrderStatus(tok.cashier, o.id, 'served')).status).toBe('paid');
  });

  it('берилген заказды админдин PIN’и менен гана жокко чыгарууга болот', async () => {
    const o = await srv.createOrder(order());
    await cookAndServe(o.id);
    const reason = 'Кардар кетип калды';
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason })).rejects.toMatchObject({ code: 'admin_pin_required' });
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason, pin: '9999' })).rejects.toMatchObject({ code: 'invalid_pin' });
    await srv.cancelOrder(tok.cashier, o.id, { reason, pin: '1234' });
    const log = await srv.auditLog(tok.admin);
    expect(log.find((l) => l.action === 'order_cancel').new_value.approved_by).toBe('Админ');
  });
});

describe('иш убактысы', () => {
  const at = (h, m = 0) => Date.UTC(2026, 11, 15, h - 6, m); // Бишкек
  it('чектери, түн ортосунан ашкан жана окулбаган убакыт', () => {
    expect(isOpenAt('09:00 – 23:00', at(8, 59))).toBe(false);
    expect(isOpenAt('09:00 – 23:00', at(9))).toBe(true);
    expect(isOpenAt('09:00-23:00', at(23))).toBe(false);
    expect(isOpenAt('18:00 – 02:00', at(25))).toBe(true);
    expect(isOpenAt('18:00 – 02:00', at(26))).toBe(false);
    expect(isOpenAt('00:00 – 24:00', at(3))).toBe(true);
    expect(isOpenAt('Тегерек саат', at(3))).toBe(true);
    // күндөр боюнча ар башка убакытты болжолдобойбуз
    expect(parseHours('Дш–Жм 09:00–18:00, Иш 10:00–16:00')).toBe(null);
  });
});

describe('издөө', () => {
  const find = (q) => menu.items.filter(matcher(q)).map((i) => i.name);
  it('курамынан, орусчасынан жана ө/ү/ң тамгасыз табат', () => {
    expect(find('тоок')).toContain('Цезарь тоок менен');
    expect(find('гош')).toContain('Гөш-кесме');
    expect(find('уй эти')).toEqual(expect.arrayContaining(['Лагман', 'Самса (тандыр)']));
    expect(find('уй эти')).not.toContain('Плов');
    expect(find('курица')).toEqual(['Цезарь тоок менен']);
    expect(find('ЧЕРНЫЙ чай')).toEqual(['Кара чай (чайнек)']);
    expect(find('  ')).toHaveLength(menu.items.length);
    expect(find('пицца')).toEqual([]);
  });
});

describe('порциялар', () => {
  it('0,5 жана 0,7 өз баасы менен, бир тамактын порциялары өзүнчө сап', async () => {
    const line = (portion, id = 1) => ({ menu_item_id: id, portion, quantity: 1 });
    const o = await srv.createOrder(order({ items: [line(0.5), line(0.7), line(0.5)] }));
    expect(o.items.map((i) => [i.item_name, i.quantity, i.line_total])).toEqual([['Лагман (0,5)', 2, 280], ['Лагман (0,7)', 1, 200]]);
    await expect(srv.createOrder(order({ items: [line(0.5, 10)] }))).rejects.toMatchObject({ code: 'portion_unavailable' });
    const it = (await srv.getMenu()).items[0];
    await srv.saveMenuItem(tok.admin, 1, { ...it, price_05: null });
    await expect(srv.createOrder(order({ items: [line(0.5)] }))).rejects.toMatchObject({ code: 'portion_unavailable' });
  });
  it('v4 → v5: үлгү баалар, админ баасын өзгөрткөн тамакка коюлбайт', async () => {
    const { createInitialDb, migrateDb } = await import('../src/api/local/seed.js');
    const db = await createInitialDb(now);
    db.version = 4;
    for (const i of db.menu_items) delete i.price_05, delete i.price_07;
    db.menu_items[1].price = 500;
    migrateDb(db);
    expect(db.menu_items[0]).toMatchObject({ price_05: 140, price_07: 200 });
    expect(db.menu_items[1]).toMatchObject({ price_05: null, price_07: null });
  });
  it('салмагы порцияга жараша', () => {
    expect(portionWeight('400 г', 0.5)).toBe('200 г');
    expect(portionWeight('5 даана', 0.5)).toBe('');
  });
});

describe('чакыруу жана Telegram тексти', () => {
  it('стол чакырат, кайталанбайт, касса жабат, 2 сааттан кийин эскирет', async () => {
    const call = (kind) => srv.createCall({ table_token: tableToken, kind });
    const a = await call('waiter');
    expect((await call('waiter')).id).toBe(a.id);
    await call('bill');
    expect(b.events.filter((e) => e[0] === 'table:call')).toHaveLength(2);
    await expect(srv.listCalls(tok.cook)).rejects.toMatchObject({ status: 403 });
    expect((await srv.listCalls(tok.cashier)).map((c) => c.table_number)).toEqual([3, 3]);
    await srv.finishCall(tok.cashier, a.id);
    expect((await srv.tableCalls(tableToken)).map((c) => c.kind)).toEqual(['bill']);
    now += 3 * 3600_000;
    expect(await srv.tableCalls(tableToken)).toEqual([]);
    await expect(srv.createCall({ table_token: 'жалган', kind: 'bill' })).rejects.toMatchObject({ status: 404 });
  });
  it('отчеттун күнү: кечинде бүгүнкү, эртең менен кечээки', () => {
    expect(reportDay(Date.UTC(2026, 11, 15, 17, 30))).toBe('2026-12-15'); // 23:30
    expect(reportDay(Date.UTC(2026, 11, 16, 3, 0))).toBe('2026-12-15'); // 09:00
    expect(reportDay(Date.UTC(2026, 11, 15, 20, 0), 6)).toBe('2026-12-15'); // 02:00, күн 06:00дө башталат
  });
  it('заказсыз күн', async () => {
    const rep = await srv.reportRange(tok.owner, '2026-12-15', '2026-12-15');
    expect(dailyText({ cafe: 'Кафе', day: '2026-12-15', ...rep })).toContain('Киреше: 0 сом');
  });
});
