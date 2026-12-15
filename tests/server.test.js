import { describe, it, expect, beforeEach } from 'vitest';
import { LocalServer } from '../src/api/local/server.js';
import { createDbStore, memoryStorage } from '../src/api/local/storage.js';
import { periodRange, dayKey } from '../src/utils/time.js';
import { mul, sum, formatSom } from '../src/utils/money.js';

function bus() {
  const events = [];
  return { events, emit: (e, d) => events.push([e, d]), on: () => () => {} };
}

// 2026-12-15 12:00 Бишкек убактысы = 06:00 UTC
let now = Date.UTC(2026, 11, 15, 6, 0, 0);
let srv, b, tok;

const login = async (l) => (await srv.login({ login: l, password: l + '123' })).token;
const order = (extra = {}) => ({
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

  it('аты жана телефону милдеттүү, «Кафеде» үчүн стол керек', async () => {
    await expect(srv.createOrder(order({ customer_name: '' }))).rejects.toMatchObject({ status: 400 });
    await expect(srv.createOrder(order({ type: 'dine_in' }))).rejects.toMatchObject({ status: 400 });
    const o = await srv.createOrder(order({ type: 'dine_in', table_number: 3 }));
    expect(o.table_number).toBe(3);
  });

  it('төлөм сменасыз болбойт; накталай сдача эсептелет; чек түзүлөт; кухняга кетет', async () => {
    const o = await srv.createOrder(order());
    await expect(srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 1000 })).rejects.toMatchObject({ code: 'shift_not_open' });
    await srv.openShift(tok.cashier, { opening_cash: 500 });
    await expect(srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 100 })).rejects.toMatchObject({ code: 'insufficient_cash' });
    const r = await srv.payOrder(tok.cashier, o.id, { method: 'cash', received_amount: 1000 });
    expect(r.payment.change_amount).toBe(340);
    expect(r.receipt.receipt_number).toBe('000001');
    expect(r.order.status).toBe('paid');
    expect(b.events.map((e) => e[0])).toContain('order:paid');

    // ашпозчу баасыз көрөт
    const kitchen = await srv.listOrders(tok.cook, { status: 'paid,cooking' });
    expect(kitchen).toHaveLength(1);
    expect(kitchen[0].total_amount).toBeUndefined();
    expect(kitchen[0].items[0].unit_price).toBeUndefined();

    await srv.setOrderStatus(tok.cook, o.id, 'cooking');
    await srv.setOrderStatus(tok.cook, o.id, 'ready');
    await expect(srv.setOrderStatus(tok.cook, o.id, 'served')).rejects.toMatchObject({ status: 409 });
    await srv.setOrderStatus(tok.cashier, o.id, 'served');
    expect((await srv.getOrderStatus(o.id)).status).toBe('served');
  });

  it('жокко чыгаруу: себеби милдеттүү, төлөнгөнүн жокко чыгарууга болбойт', async () => {
    const o = await srv.createOrder(order());
    await expect(srv.cancelOrder(tok.cashier, o.id, { reason: '' })).rejects.toMatchObject({ status: 400 });
    await srv.cancelOrder(tok.cashier, o.id, { reason: 'Кардар келген жок' });
    expect((await srv.getOrderStatus(o.id)).status).toBe('cancelled');
    const log = await srv.auditLog(tok.admin);
    expect(log[0].action).toBe('order_cancel');
  });

  it('кайтарууну кассир жасай албайт, админ/ээси жасайт', async () => {
    await srv.openShift(tok.cashier, { opening_cash: 0 });
    const o = await srv.createOrder(order());
    await srv.payOrder(tok.cashier, o.id, { method: 'card' });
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
    await srv.payOrder(tok.cashier, a.id, { method: 'cash', received_amount: 700 });
    await srv.payOrder(tok.cashier, c.id, { method: 'card' });
    await srv.payOrder(tok.cashier, q.id, { method: 'qr' });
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
    await srv.payOrder(tok.cashier, a.id, { method: 'card' });
    await srv.payOrder(tok.cashier, b2.id, { method: 'card' });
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
    expect(shifts.every((s) => s.z_report.difference === 0)).toBe(true);
  });
});
