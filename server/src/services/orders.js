import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { dec } from '../lib/serialize.js';
import { mul, sum, sub } from '../../../shared/money.js';
import { dayKey } from '../../../shared/time.js';
import { getSettings } from './settings.js';
import { ORDER_INCLUDE, statusView, kitchenView, fullView } from './views.js';

const num = (d) => (d === null || d === undefined ? d : Number(d));
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findOrder(id, tx = prisma) {
  if (!UUID_RE.test(String(id))) throw new ApiError(404, 'order_not_found');
  const o = await tx.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!o) throw new ApiError(404, 'order_not_found');
  return o;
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
    if (!staff && !settings.accepting_orders) throw new ApiError(409, 'not_accepting_orders');

    let tableNumber = null;
    if (data.type === 'dine_in') {
      const t = data.table_token
        ? await tx.cafeTable.findUnique({ where: { qr_token: data.table_token } })
        : await tx.cafeTable.findUnique({ where: { number: data.table_number } });
      if (!t) throw new ApiError(400, 'table_not_found');
      tableNumber = t.number;
    }

    const qty = new Map();
    for (const it of data.items)
      qty.set(it.menu_item_id, (qty.get(it.menu_item_id) || 0) + it.quantity);
    const menu = await tx.menuItem.findMany({ where: { id: { in: [...qty.keys()] } } });
    const byId = new Map(menu.map((m) => [m.id, m]));
    const items = [];
    for (const [menuItemId, quantity] of qty) {
      const mi = byId.get(menuItemId);
      if (!mi || mi.is_archived)
        throw new ApiError(400, 'item_not_found', { menu_item_id: menuItemId });
      if (!mi.is_available) throw new ApiError(409, 'item_unavailable', { name: mi.name });
      const price = num(mi.price);
      items.push({
        menu_item_id: mi.id,
        category_id: mi.category_id,
        item_name: mi.name,
        unit_price: dec(price),
        quantity,
        line_total: dec(mul(price, quantity)),
      });
    }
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
        total_amount: dec(total),
        source: staff ? 'cashier' : 'site',
        created_by: staff?.id ?? null,
        items: { create: items },
        status_history: { create: [{ status: 'accepted' }] },
      },
      include: ORDER_INCLUDE,
    });
  });
  bus.emit('order:new', { id: order.id, order_number: order.order_number });
  return statusView(order);
}

export async function getStatus(id) {
  return statusView(await findOrder(id));
}

/** GET /orders?status=&date= */
export async function listOrders(user, { status, date, from, to } = {}) {
  const where = {};
  if (status) where.status = { in: String(status).split(',').filter(Boolean) };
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

/** POST /orders/:id/pay — төлөм, чек, заказ кухняга кетет. */
export async function payOrder(user, id, { method, received_amount }, bus) {
  const res = await prisma.$transaction(async (tx) => {
    // closeShift() менен бир кулпу: смена жабылып жатканда төлөм ага жабышпайт,
    // Z-отчёт төлөмдөн кийин гана эсептелет (же төлөм shift_not_open алат).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${user.id})`;
    const shift = await openShiftOf(user.id, tx);
    if (!shift) throw new ApiError(409, 'shift_not_open');
    const o = await findOrder(id, tx);
    // Төлөм акырында: тамак берилгенден кийин гана
    if (o.status !== 'served') throw new ApiError(409, 'order_not_payable');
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
    await transition(
      tx,
      o.id,
      'served',
      'paid',
      { payment_method: method, paid_at: now, receipt_number: receiptNumber },
      'order_not_payable',
    );
    return { order: fullView(await findOrder(o.id, tx)), payment, receipt: r2 };
  });
  bus.emit('order:paid', { id: res.order.id, order_number: res.order.order_number });
  bus.emit('order:status', {
    id: res.order.id,
    order_number: res.order.order_number,
    status: 'paid',
  });
  return res;
}

/** POST /orders/:id/cancel — төлөнө элек заказ, себеби милдеттүү. */
export async function cancelOrder(user, id, reason, bus) {
  const o = await prisma.$transaction(async (tx) => {
    const o = await findOrder(id, tx);
    const shift = await openShiftOf(user.id, tx);
    await transition(
      tx,
      o.id,
      ['accepted', 'cooking', 'ready', 'served'],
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
    });
    return findOrder(o.id, tx);
  });
  bus.emit('order:status', { id: o.id, order_number: o.order_number, status: o.status });
  return fullView(o);
}

/** POST /orders/:id/refund — админ же ээси гана. */
export async function refundOrder(user, id, reason, bus) {
  const o = await prisma.$transaction(async (tx) => {
    const o = await findOrder(id, tx);
    const payment = await tx.payment.findUnique({ where: { order_id: o.id } });
    await transition(tx, o.id, 'paid', 'refunded', {}, 'order_not_refundable');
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
  return fullView(o);
}

const RULES = {
  cook: { accepted: ['cooking', 'ready'], cooking: ['ready'] },
  cashier: { ready: ['served'] },
};

/** PATCH /orders/:id/status */
export async function setStatus(user, id, status, bus) {
  const o = await prisma.$transaction(async (tx) => {
    const o = await findOrder(id, tx);
    const rules = user.role === 'owner' ? { ...RULES.cook, ...RULES.cashier } : RULES[user.role];
    if (!rules?.[o.status]?.includes(status)) throw new ApiError(409, 'invalid_status_transition');
    await transition(tx, o.id, o.status, status);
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
