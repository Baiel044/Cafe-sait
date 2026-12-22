// Отчеттор — SQL агрегаттар менен. Оборотко төлөнгөн заказдар гана кирет:
// жокко чыгарылган жана кайтарылгандар кирбейт. Убакыт зонасы Asia/Bishkek.
import { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { periodRange, dayKey, addDays, startOfDayTs } from '../../../shared/time.js';
import { round2, sub, sum } from '../../../shared/money.js';
import { getSettings } from './settings.js';

export function pctChange(cur, prev) {
  if (!prev) return cur ? null : 0; // мурунку 0 болсо пайыз эсептелбейт
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

const n = (x) => (x === null || x === undefined ? 0 : Number(x));
const TZ = 'Asia/Bishkek';
const paidJoin = (from, to) => Prisma.sql`
  FROM payments p JOIN orders o ON o.id = p.order_id
  WHERE p.paid_at BETWEEN ${new Date(from)} AND ${new Date(to)}
    AND o.status NOT IN ('cancelled', 'refunded')`;

export async function summary(from, to, db = prisma) {
  const rows =
    await db.$queryRaw`SELECT p.method::text AS method, COUNT(*)::int AS cnt, COALESCE(SUM(p.amount), 0) AS total ${paidJoin(from, to)} GROUP BY p.method`;
  const byMethod = { cash: 0, card: 0, qr: 0 };
  let count = 0;
  for (const r of rows) {
    byMethod[r.method] = n(r.total);
    count += r.cnt;
  }
  const turnover = sum(Object.values(byMethod));
  // Сайттан өзү заказ бергендер жана кассадан алынгандар
  const [src] =
    await db.$queryRaw`SELECT COALESCE(SUM(p.amount) FILTER (WHERE o.source = 'site'), 0) AS site ${paidJoin(from, to)}`;
  const [c] =
    await db.$queryRaw`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(total_amount), 0) AS total FROM orders
    WHERE status = 'cancelled' AND cancelled_at BETWEEN ${new Date(from)} AND ${new Date(to)}`;
  const [r] =
    await db.$queryRaw`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(amount), 0) AS total FROM refunds
    WHERE created_at BETWEEN ${new Date(from)} AND ${new Date(to)}`;
  return {
    turnover,
    orders: count,
    average: count ? round2(turnover / count) : 0,
    by_method: byMethod,
    by_source: { site: n(src.site), cashier: sub(turnover, n(src.site)) },
    cancelled: { count: c.cnt, amount: n(c.total) },
    refunded: { count: r.cnt, amount: n(r.total) },
  };
}

export async function byHour(from, to) {
  const rows =
    await prisma.$queryRaw`SELECT EXTRACT(HOUR FROM p.paid_at AT TIME ZONE ${TZ})::int AS hour, COUNT(*)::int AS cnt, SUM(p.amount) AS total
    ${paidJoin(from, to)} GROUP BY 1`;
  const map = new Map(rows.map((r) => [r.hour, r]));
  return Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    total: n(map.get(h)?.total),
    orders: map.get(h)?.cnt || 0,
  }));
}

export async function byDay(from, to, dayStartHour = 0) {
  const rows =
    await prisma.$queryRaw`SELECT to_char((p.paid_at AT TIME ZONE ${TZ}) - make_interval(hours => ${dayStartHour}::int), 'YYYY-MM-DD') AS day,
    COUNT(*)::int AS cnt, SUM(p.amount) AS total ${paidJoin(from, to)} GROUP BY 1`;
  const map = new Map(rows.map((r) => [r.day, r]));
  const out = [];
  let key = dayKey(from, dayStartHour);
  const last = dayKey(to, dayStartHour);
  for (let i = 0; i < 400 && key <= last; i++, key = addDays(key, 1)) {
    out.push({ date: key, total: n(map.get(key)?.total), orders: map.get(key)?.cnt || 0 });
  }
  return out;
}

export async function topItems(from, to, limit = 10) {
  const rows =
    await prisma.$queryRaw`SELECT i.menu_item_id, MAX(i.item_name) AS name, SUM(i.quantity)::int AS quantity, SUM(i.line_total) AS total
    FROM order_items i JOIN payments p ON p.order_id = i.order_id JOIN orders o ON o.id = i.order_id
    WHERE p.paid_at BETWEEN ${new Date(from)} AND ${new Date(to)} AND o.status NOT IN ('cancelled', 'refunded')
    GROUP BY i.menu_item_id ORDER BY quantity DESC, total DESC LIMIT ${limit}`;
  return rows.map((r) => ({
    menu_item_id: r.menu_item_id,
    name: r.name,
    quantity: r.quantity,
    total: n(r.total),
  }));
}

export async function byCategory(from, to, lang = 'ky') {
  const rows =
    await prisma.$queryRaw`SELECT COALESCE(c.name_ky, '—') AS ky, COALESCE(c.name_ru, '—') AS ru, SUM(i.line_total) AS total
    FROM order_items i JOIN payments p ON p.order_id = i.order_id JOIN orders o ON o.id = i.order_id
    LEFT JOIN categories c ON c.id = i.category_id
    WHERE p.paid_at BETWEEN ${new Date(from)} AND ${new Date(to)} AND o.status NOT IN ('cancelled', 'refunded')
    GROUP BY c.id, c.name_ky, c.name_ru ORDER BY total DESC`;
  const total = sum(rows.map((r) => n(r.total)));
  return rows.map((r) => ({
    category: lang === 'ru' ? r.ru : r.ky,
    total: n(r.total),
    share: total ? Math.round((n(r.total) / total) * 1000) / 10 : 0,
  }));
}

export async function byCashier(from, to) {
  const rows =
    await prisma.$queryRaw`SELECT p.cashier_id, u.name AS cashier, COUNT(*)::int AS orders, SUM(p.amount) AS total
    FROM payments p JOIN orders o ON o.id = p.order_id JOIN users u ON u.id = p.cashier_id
    WHERE p.paid_at BETWEEN ${new Date(from)} AND ${new Date(to)} AND o.status NOT IN ('cancelled', 'refunded')
    GROUP BY p.cashier_id, u.name ORDER BY total DESC`;
  return rows.map((r) => ({ ...r, total: n(r.total) }));
}

export async function reportSummary(period) {
  const s = await getSettings();
  const r = periodRange(period, Date.now(), s.day_start_hour);
  const [cur, prev] = await Promise.all([summary(r.from, r.to), summary(r.prevFrom, r.prevTo)]);
  return {
    period,
    range: r,
    current: cur,
    previous: prev,
    change: {
      turnover: pctChange(cur.turnover, prev.turnover),
      orders: pctChange(cur.orders, prev.orders),
      average: pctChange(cur.average, prev.average),
    },
  };
}

export function rangeFromDates(fromKey, toKey, dayStartHour = 0) {
  return {
    from: startOfDayTs(fromKey, dayStartHour),
    to: startOfDayTs(addDays(toKey, 1), dayStartHour) - 1,
  };
}

export async function reportRange(fromKey, toKey, lang = 'ky') {
  const s = await getSettings();
  const { from, to } = rangeFromDates(fromKey, toKey, s.day_start_hour);
  const [sm, bh, bd, top, cat, cas] = await Promise.all([
    summary(from, to),
    byHour(from, to),
    byDay(from, to, s.day_start_hour),
    topItems(from, to, 10),
    byCategory(from, to, lang),
    byCashier(from, to),
  ]);
  return {
    from,
    to,
    summary: sm,
    by_hour: bh,
    by_day: bd,
    top_items: top,
    by_category: cat,
    by_cashier: cas,
  };
}

export async function reportOrders({ from, to, status, cashier_id, method }) {
  const orders = await prisma.order.findMany({
    where: {
      created_at: { gte: new Date(Number(from)), lte: new Date(Number(to)) },
      ...(status && { status }),
      ...(method && { payments: { some: { method } } }),
      ...(cashier_id && {
        OR: [
          { payments: { some: { cashier_id: Number(cashier_id) } } },
          { cancelled_by: Number(cashier_id) },
        ],
      }),
    },
    include: { items: true, payments: { include: { cashier: { select: { name: true } } } } },
    orderBy: { created_at: 'desc' },
    take: 5000,
  });
  const users = new Map(
    (await prisma.user.findMany({ select: { id: true, name: true } })).map((u) => [u.id, u.name]),
  );
  return orders.map((o) => {
    const p = o.payments[0];
    return {
      ...o,
      payments: undefined,
      order_day: undefined,
      cashier_id: p?.cashier_id ?? o.cancelled_by ?? null,
      cashier: p?.cashier?.name ?? users.get(o.cancelled_by) ?? '—',
      paid_method: p?.method ?? null,
    };
  });
}

/** Смена боюнча жыйынтык (X/Z-отчёт). */
export async function shiftTotals(shift, db = prisma) {
  const pays =
    await db.$queryRaw`SELECT method::text AS method, COUNT(*)::int AS cnt, SUM(amount) AS total FROM payments WHERE shift_id = ${shift.id} GROUP BY method`;
  const totals = { cash: 0, card: 0, qr: 0 };
  let count = 0;
  for (const r of pays) {
    totals[r.method] = n(r.total);
    count += r.cnt;
  }
  const [c] =
    await db.$queryRaw`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE status = 'cancelled' AND cancel_shift_id = ${shift.id}`;
  const [r] = await db.$queryRaw`SELECT COUNT(*)::int AS cnt, COALESCE(SUM(amount), 0) AS total,
    COALESCE(SUM(amount) FILTER (WHERE method = 'cash'), 0) AS cash FROM refunds WHERE shift_id = ${shift.id}`;
  const receipts =
    await db.$queryRaw`SELECT o.receipt_number FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.shift_id = ${shift.id} ORDER BY p.id`;
  return {
    orders: count,
    total: sum(Object.values(totals)),
    total_cash: totals.cash,
    total_card: totals.card,
    total_qr: totals.qr,
    cancelled: { count: c.cnt, amount: n(c.total) },
    refunds: { count: r.cnt, amount: n(r.total), cash: n(r.cash) },
    receipts: receipts.map((x) => x.receipt_number).filter(Boolean),
    expected_cash: round2(sum([n(shift.opening_cash), totals.cash]) - n(r.cash)),
  };
}
