import bcrypt from 'bcrypt';
import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { dec } from '../lib/serialize.js';
import { mul, sum, sub } from '../../../shared/money.js';
import { dayKey } from '../../../shared/time.js';
import { portionPrice, withPortion } from '../../../shared/portions.js';
import { isOpenAt } from '../../../shared/hours.js';
import { getSettings } from './settings.js';
import { ORDER_INCLUDE, statusView, kitchenView, fullView } from './views.js';

const num = (d) => (d === null || d === undefined ? d : Number(d));
// Жабыла элек статустар
const UNPAID = ['pending', 'accepted', 'cooking', 'ready', 'served'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findOrder(id, tx = prisma) {
  if (!UUID_RE.test(String(id))) throw new ApiError(404, 'order_not_found');
  const o = await tx.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!o) throw new ApiError(404, 'order_not_found');
  return o;
}

/** Заказды кулпулап окуйт: төлөм, статус жана жокко чыгаруу бири-бирин күтөт. */
async function lockOrder(tx, id) {
  if (!UUID_RE.test(String(id))) throw new ApiError(404, 'order_not_found');
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  return findOrder(id, tx);
}

export async function openShiftOf(cashierId, tx = prisma) {
  return tx.shift.findFirst({ where: { cashier_id: cashierId, closed_at: null } });
}

/**
 * Статусту атомардык түрдө алмаштырат: мурунку статус күтүлгөндөй болбосо — 409.
 * Ушундай эле заказды эки кассир бир убакта төлөй албайт.
 */
async function transition(tx, id, from, to, extra = {}, errorCode = 'invalid_status_transition') {
  const r = await tx.order.updateMany({
    where: { id, status: { in: [].concat(from) } },
    data: { status: to, ...extra },
  });
  if (r.count !== 1) throw new ApiError(409, errorCode);
  await tx.orderStatusHistory.create({ data: { order_id: id, status: to } });
}

/** POST /orders — баа жана сумма серверде гана эсептелет. */
export async function createOrder(data, staff, bus) {
  const order = await prisma.$transaction(async (tx) => {
    const settings = await getSettings(tx);
    if (!staff) {
      if (!settings.accepting_orders) throw new ApiError(409, 'not_accepting_orders');
      if (!isOpenAt(settings.hours, Date.now())) throw new ApiError(409, 'cafe_closed');
    }
    // Смена ачык болбосо заказды алып, акчасын ала турган киши жок
    if (staff?.role === 'cashier') {
      if (!(await openShiftOf(staff.id, tx))) throw new ApiError(409, 'shift_not_open');
    } else if (!(await tx.shift.count({ where: { closed_at: null } })))
      throw new ApiError(409, staff ? 'shift_not_open' : 'no_open_shift');

    let tableNumber = null;
    if (data.type === 'dine_in') {
      const t = !staff
        ? await tx.cafeTable.findUnique({ where: { qr_token: data.table_token } })
        : await tx.cafeTable.findUnique({ where: { number: data.table_number } });
      if (!t) throw new ApiError(400, 'table_not_found');
      tableNumber = t.number;
    }

    const qty = new Map();
    // Бир тамактын ар башка порциясы — өзүнчө сап
    for (const it of data.items) {
      const key = `${it.menu_item_id}:${it.portion}`;
      const line = qty.get(key) || {
        menuItemId: it.menu_item_id,
        portion: it.portion,
        quantity: 0,
      };
      line.quantity += it.quantity;
      qty.set(key, line);
    }
    const ids = [...new Set(data.items.map((i) => i.menu_item_id))];
    const menu = await tx.menuItem.findMany({ where: { id: { in: ids } } });
    const byId = new Map(menu.map((m) => [m.id, m]));
    const items = [];
    for (const { menuItemId, portion, quantity } of qty.values()) {
      const mi = byId.get(menuItemId);
      if (!mi || mi.is_archived)
        throw new ApiError(400, 'item_not_found', { menu_item_id: menuItemId });
      if (!mi.is_available) throw new ApiError(409, 'item_unavailable', { name: mi.name });
      const price = portionPrice(mi, portion);
      if (price === null) throw new ApiError(409, 'portion_unavailable', { name: mi.name });
      items.push({
        menu_item_id: mi.id,
        category_id: mi.category_id,
        item_name: withPortion(mi.name, portion),
        item_name_ru: withPortion(mi.name_ru, portion),
        portion: portion.toFixed(1),
        unit_price: dec(price),
        quantity,
        line_total: dec(mul(price, quantity)),
      });
    }
    // Сайттан «Алып кетүү»: кассир ырастамайынча кухняга кетпейт
    const status = !staff && data.type === 'takeaway' ? 'pending' : 'accepted';
    const total = sum(items.map((i) => Number(i.line_total)));

    const day = dayKey(Date.now(), settings.day_start_hour);
    const [{ number }] = await tx.$queryRaw`
      INSERT INTO order_counters (day, number) VALUES (${day}, 1)
      ON CONFLICT (day) DO UPDATE SET number = order_counters.number + 1
      RETURNING number`;

    return tx.order.create({
      data: {
        order_number: String(number).padStart(3, '0'),
        order_day: day,
        type: data.type,
        table_number: tableNumber,
        customer_name: data.customer_name || '',
        customer_phone: data.customer_phone || '',
        comment: data.comment || '',
        payment_method: data.payment_method,
        status,
        total_amount: dec(total),
        source: staff ? 'cashier' : 'site',
        created_by: staff?.id ?? null,
        items: { create: items },
        status_history: { create: [{ status }] },
      },
      include: ORDER_INCLUDE,
    });
  });
  bus.emit('order:new', {
    id: order.id,
    order_number: order.order_number,
    status: order.status,
  });
  return statusView(order);
}

export async function getStatus(id) {
  return statusView(await findOrder(id));
}

/** GET /orders?status=&date= */
export async function listOrders(user, { status, date, from, to } = {}) {
  const where = {};
  if (status) where.status = { in: String(status).split(',').filter(Boolean) };
  // Кассир ырастай элек заказ кухняга көрүнбөйт
  if (user.role === 'cook') where.NOT = { status: 'pending' };
  if (date) where.order_day = String(date);
  if (from || to)
    where.created_at = {
      ...(from && { gte: new Date(Number(from)) }),
      ...(to && { lte: new Date(Number(to)) }),
    };
  const list = await prisma.order.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: { created_at: 'asc' },
    take: 2000,
  });
  return user.role === 'cook' ? list.map(kitchenView) : list.map(fullView);
}

/**
 * POST /orders/:id/pay — төлөм жана чек.
 * Берилген заказ төлөнүп жабылат. Андан мурун төлөнсө (алдын ала), заказ кухнядагы жолун улантат
 * жана берилгенде өзү жабылат. Ырасталбаган заказ төлөм менен кошо ырасталат.
 */
export async function payOrder(user, id, { method, received_amount }, bus) {
  const res = await prisma.$transaction(async (tx) => {
    // closeShift() менен бир кулпу: смена жабылып жатканда төлөм ага жабышпайт,
    // Z-отчёт төлөмдөн кийин гана эсептелет (же төлөм shift_not_open алат).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${user.id})`;
    const shift = await openShiftOf(user.id, tx);
    if (!shift) throw new ApiError(409, 'shift_not_open');
    const o = await lockOrder(tx, id);
    if (o.paid_at || !UNPAID.includes(o.status)) throw new ApiError(409, 'order_not_payable');
    const total = num(o.total_amount);
    let received = total;
    let change = 0;
    if (method === 'cash') {
      received = received_amount ?? total;
      if (received < total) throw new ApiError(400, 'insufficient_cash');
      change = sub(received, total);
    }
    const now = new Date();
    const payment = await tx.payment.create({
      data: {
        order_id: o.id,
        method,
        amount: dec(total),
        received_amount: dec(received),
        change_amount: dec(change),
        cashier_id: user.id,
        shift_id: shift.id,
        paid_at: now,
      },
    });
    // Чектин номери — базанын ырааттуулугунан (кайталанбайт)
    const receipt = await tx.receipt.create({
      data: { order_id: o.id, payment_id: payment.id, receipt_number: 'tmp-' + payment.id },
    });
    const receiptNumber = String(receipt.id).padStart(6, '0');
    const r2 = await tx.receipt.update({
      where: { id: receipt.id },
      data: { receipt_number: receiptNumber },
    });
    const paid = { payment_method: method, paid_at: now, receipt_number: receiptNumber };
    const next = { served: 'paid', pending: 'accepted' }[o.status];
    if (next) await transition(tx, o.id, o.status, next, paid, 'order_not_payable');
    else await tx.order.update({ where: { id: o.id }, data: paid });
    return { order: fullView(await findOrder(o.id, tx)), payment, receipt: r2 };
  });
  bus.emit('order:paid', { id: res.order.id, order_number: res.order.order_number });
  bus.emit('order:status', {
    id: res.order.id,
    order_number: res.order.order_number,
    status: res.order.status,
  });
  return res;
}

/** POST /orders/:id/claim — кардар QR менен которгонун билдирет, кассир текшерип ырастайт. */
export async function claimPayment(id, bus) {
  const { o, isNew } = await prisma.$transaction(async (tx) => {
    const o = await lockOrder(tx, id);
    if (o.paid_at || !UNPAID.includes(o.status)) throw new ApiError(409, 'order_not_payable');
    if (o.payment_claimed_at) return { o, isNew: false };
    await tx.order.update({
      where: { id },
      data: { payment_claimed_at: new Date(), payment_method: 'qr' },
    });
    return { o: await findOrder(id, tx), isNew: true };
  });
  if (isNew) bus.emit('order:claim', { id: o.id, order_number: o.order_number });
  return statusView(o);
}

// PIN'ди тандап табууга каршы: бир кассир 10 мүнөттө 5 жолу гана жаңылыша алат
const PIN_TRIES = 5;
const PIN_WINDOW_MS = 10 * 60_000;
const pinTries = new Map();

async function approverByPin(user, order, pin) {
  if (!pin) throw new ApiError(403, 'admin_pin_required');
  const since = Date.now() - PIN_WINDOW_MS;
  const tries = (pinTries.get(user.id) || []).filter((t) => t > since);
  if (tries.length >= PIN_TRIES) throw new ApiError(429, 'too_many_requests');
  // Аракет салыштырууга чейин саналат: параллель сурамдар чектен өтпөйт
  pinTries.set(user.id, [...tries, Date.now()]);
  const admins = await prisma.user.findMany({
    where: { role: { in: ['admin', 'owner'] }, is_active: true, pin_hash: { not: null } },
  });
  for (const a of admins)
    if (await bcrypt.compare(pin, a.pin_hash)) {
      pinTries.delete(user.id);
      return a;
    }
  await audit(prisma, user, 'pin_failed', 'order', order.order_number);
  throw new ApiError(403, 'invalid_pin');
}

/**
 * POST /orders/:id/cancel — төлөнө элек заказ, себеби милдеттүү.
 * Тамак даяр же берилген болсо, кассирге админдин PIN'и керек.
 */
export async function cancelOrder(user, id, { reason, pin }, bus, telegram) {
  const needsPin = (o) => user.role === 'cashier' && ['ready', 'served'].includes(o.status);
  const cur = await findOrder(id);
  if (cur.paid_at || !UNPAID.includes(cur.status))
    throw new ApiError(409, 'only_unpaid_can_be_cancelled');
  const approver = needsPin(cur) ? await approverByPin(user, cur, pin) : null;
  let was;
  const o = await prisma.$transaction(async (tx) => {
    const o = await lockOrder(tx, id);
    if (o.paid_at) throw new ApiError(409, 'only_unpaid_can_be_cancelled');
    // PIN'сиз сурам менен катар ашпозчу «Даяр» басып жиберсе
    if (needsPin(o) && !approver) throw new ApiError(403, 'admin_pin_required');
    was = o.status;
    const shift = await openShiftOf(user.id, tx);
    await transition(
      tx,
      o.id,
      UNPAID,
      'cancelled',
      {
        cancel_reason: reason,
        cancelled_by: user.id,
        cancelled_at: new Date(),
        cancel_shift_id: shift?.id ?? null,
      },
      'only_unpaid_can_be_cancelled',
    );
    await audit(tx, user, 'order_cancel', 'order', o.order_number, null, {
      reason,
      amount: num(o.total_amount),
      status: o.status,
      ...(approver && { approved_by: approver.name }),
    });
    return findOrder(o.id, tx);
  });
  bus.emit('order:status', { id: o.id, order_number: o.order_number, status: o.status });
  // Күтпөйбүз: Telegram жай болсо, кассир кармалбайт
  telegram?.orderCancelled({ order: o, was, reason, by: user.name, approver: approver?.name });
  return fullView(o);
}

/** POST /orders/:id/refund — админ же ээси гана. */
export async function refundOrder(user, id, reason, bus, telegram) {
  const o = await prisma.$transaction(async (tx) => {
    const o = await lockOrder(tx, id);
    const payment = await tx.payment.findUnique({ where: { order_id: o.id } });
    // Алдын ала төлөнгөн, бирок бериле элек заказдын акчасы да кайтарылат
    if (!payment) throw new ApiError(409, 'order_not_refundable');
    await transition(tx, o.id, [...UNPAID, 'paid'], 'refunded', {}, 'order_not_refundable');
    const openShift = await tx.shift.findFirst({
      where: { closed_at: null },
      orderBy: { opened_at: 'desc' },
    });
    await tx.refund.create({
      data: {
        order_id: o.id,
        amount: o.total_amount,
        method: payment?.method ?? 'cash',
        reason,
        approved_by: user.id,
        shift_id: openShift?.id ?? null,
      },
    });
    await audit(tx, user, 'order_refund', 'order', o.order_number, null, {
      reason,
      amount: num(o.total_amount),
    });
    return findOrder(o.id, tx);
  });
  bus.emit('order:status', { id: o.id, order_number: o.order_number, status: o.status });
  telegram?.orderRefunded({ order: o, reason, by: user.name });
  return fullView(o);
}

const RULES = {
  cook: { accepted: ['cooking', 'ready'], cooking: ['ready'] },
  cashier: { pending: ['accepted'], ready: ['served'] },
};

/** PATCH /orders/:id/status */
export async function setStatus(user, id, status, bus) {
  const o = await prisma.$transaction(async (tx) => {
    const o = await lockOrder(tx, id);
    const rules = user.role === 'owner' ? { ...RULES.cook, ...RULES.cashier } : RULES[user.role];
    if (!rules?.[o.status]?.includes(status)) throw new ApiError(409, 'invalid_status_transition');
    await transition(tx, o.id, o.status, status);
    // Алдын ала төлөнгөн заказ берилгенде жабылат
    if (status === 'served' && o.paid_at) await transition(tx, o.id, 'served', 'paid');
    return findOrder(o.id, tx);
  });
  bus.emit('order:status', { id: o.id, order_number: o.order_number, status: o.status });
  return user.role === 'cook' ? kitchenView(o) : fullView(o);
}

/** GET /receipts/:orderId */
export async function getReceipt(id, { markPrinted = true } = {}) {
  const o = await findOrder(id);
  const receipt = await prisma.receipt.findFirst({
    where: { order_id: o.id },
    include: { payment: { include: { cashier: true } } },
  });
  if (!receipt) throw new ApiError(404, 'receipt_not_found');
  if (markPrinted && !receipt.printed_at)
    await prisma.receipt.update({ where: { id: receipt.id }, data: { printed_at: new Date() } });
  const s = await getSettings();
  const { payment } = receipt;
  return {
    cafe: { name: s.name, address: s.address, phone: s.phone },
    receipt: {
      id: receipt.id,
      order_id: receipt.order_id,
      payment_id: receipt.payment_id,
      receipt_number: receipt.receipt_number,
      printed_at: receipt.printed_at,
    },
    payment: { ...payment, cashier: undefined },
    order: fullView(o),
    cashier: payment.cashier?.name ?? '—',
  };
}
