// Отчеттордун таза функциялары. Оборотко төлөнгөн заказдар гана кирет;
// жокко чыгарылган жана кайтарылгандар кирбейт.
import { sum, sub, toCents, fromCents, round2 } from '../../utils/money.js';
import { dayKey, hourOf, addDays, startOfDayTs } from '../../utils/time.js';

const EXCLUDED = new Set(['cancelled', 'refunded']);

export function paidInRange(db, from, to) {
  const byId = new Map(db.orders.map((o) => [o.id, o]));
  return db.payments
    .filter((p) => p.paid_at >= from && p.paid_at <= to)
    .map((p) => ({ payment: p, order: byId.get(p.order_id) }))
    .filter((x) => x.order && !EXCLUDED.has(x.order.status));
}

export function summary(db, from, to) {
  const rows = paidInRange(db, from, to);
  const turnover = sum(rows.map((r) => r.payment.amount));
  const count = rows.length;
  const byMethod = { cash: 0, card: 0, qr: 0 };
  for (const r of rows) byMethod[r.payment.method] = sum([byMethod[r.payment.method], r.payment.amount]);
  // Сайттан өзү заказ бергендер жана кассадан алынгандар
  const site = sum(rows.filter((r) => r.order.source === 'site').map((r) => r.payment.amount));
  const cancelled = db.orders.filter(
    (o) => o.status === 'cancelled' && o.cancelled_at >= from && o.cancelled_at <= to,
  );
  const refunds = db.refunds.filter((r) => r.created_at >= from && r.created_at <= to);
  return {
    turnover,
    orders: count,
    average: count ? round2(turnover / count) : 0,
    by_method: byMethod,
    by_source: { site, cashier: sub(turnover, site) },
    cancelled: { count: cancelled.length, amount: sum(cancelled.map((o) => o.total_amount)) },
    refunded: { count: refunds.length, amount: sum(refunds.map((r) => r.amount)) },
  };
}

export function pctChange(cur, prev) {
  if (!prev) return cur ? null : 0; // мурунку 0 болсо пайыз эсептелбейт
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export function byHour(db, from, to) {
  const cents = Array(24).fill(0);
  const counts = Array(24).fill(0);
  for (const { payment } of paidInRange(db, from, to)) {
    const h = hourOf(payment.paid_at);
    cents[h] += toCents(payment.amount);
    counts[h] += 1;
  }
  return cents.map((c, h) => ({ hour: h, total: fromCents(c), orders: counts[h] }));
}

export function byDay(db, from, to, dayStartHour = 0) {
  const map = new Map();
  let key = dayKey(from, dayStartHour);
  const last = dayKey(to, dayStartHour);
  for (let i = 0; i < 400 && key <= last; i++) {
    map.set(key, { date: key, total: 0, orders: 0 });
    key = addDays(key, 1);
  }
  for (const { payment } of paidInRange(db, from, to)) {
    const row = map.get(dayKey(payment.paid_at, dayStartHour));
    if (row) {
      row.total = sum([row.total, payment.amount]);
      row.orders += 1;
    }
  }
  return [...map.values()];
}

export function topItems(db, from, to, limit = 10) {
  const map = new Map();
  for (const { order } of paidInRange(db, from, to)) {
    for (const it of order.items) {
      const row = map.get(it.menu_item_id) || { menu_item_id: it.menu_item_id, name: it.item_name, quantity: 0, total: 0 };
      row.quantity += it.quantity;
      row.total = sum([row.total, it.line_total]);
      map.set(it.menu_item_id, row);
    }
  }
  return [...map.values()].sort((a, b) => b.quantity - a.quantity || b.total - a.total).slice(0, limit);
}

export function byCategory(db, from, to, lang = 'ky') {
  const cats = new Map(db.categories.map((c) => [c.id, c]));
  const map = new Map();
  for (const { order } of paidInRange(db, from, to)) {
    for (const it of order.items) {
      const c = cats.get(it.category_id);
      const name = c ? c.name[lang] || c.name.ky : '—';
      map.set(name, sum([map.get(name) || 0, it.line_total]));
    }
  }
  const total = sum([...map.values()]);
  return [...map.entries()]
    .map(([category, amount]) => ({
      category,
      total: amount,
      share: total ? Math.round((amount / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function byCashier(db, from, to) {
  const users = new Map(db.users.map((u) => [u.id, u]));
  const map = new Map();
  for (const { payment } of paidInRange(db, from, to)) {
    const row = map.get(payment.cashier_id) || {
      cashier_id: payment.cashier_id,
      cashier: users.get(payment.cashier_id)?.name || '—',
      orders: 0,
      total: 0,
    };
    row.orders += 1;
    row.total = sum([row.total, payment.amount]);
    map.set(payment.cashier_id, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** Смена боюнча жыйынтык (X-отчет — ачык смена үчүн, Z-отчет — жабууда). */
export function shiftTotals(db, shift) {
  const payments = db.payments.filter((p) => p.shift_id === shift.id);
  const byOrder = new Map(db.orders.map((o) => [o.id, o]));
  const totals = { cash: 0, card: 0, qr: 0 };
  for (const p of payments) totals[p.method] = sum([totals[p.method], p.amount]);
  const cancelled = db.orders.filter((o) => o.status === 'cancelled' && o.cancel_shift_id === shift.id);
  const refunds = db.refunds.filter((r) => r.shift_id === shift.id);
  const cashRefunds = sum(refunds.filter((r) => r.method === 'cash').map((r) => r.amount));
  const gross = sum(payments.map((p) => p.amount));
  return {
    orders: payments.length,
    total: gross,
    total_cash: totals.cash,
    total_card: totals.card,
    total_qr: totals.qr,
    cancelled: { count: cancelled.length, amount: sum(cancelled.map((o) => o.total_amount)) },
    refunds: { count: refunds.length, amount: sum(refunds.map((r) => r.amount)), cash: cashRefunds },
    receipts: payments.map((p) => byOrder.get(p.order_id)?.receipt_number).filter(Boolean),
    expected_cash: round2(sum([shift.opening_cash, totals.cash]) - cashRefunds),
  };
}

export function rangeFromDates(fromKey, toKey, dayStartHour = 0) {
  return {
    from: startOfDayTs(fromKey, dayStartHour),
    to: startOfDayTs(addDays(toKey, 1), dayStartHour) - 1,
  };
}
