import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { dec } from '../lib/serialize.js';
import { sub } from '../../../shared/money.js';
import { openShiftOf } from './orders.js';
import { shiftTotals } from './reports.js';

const withName = (s) => ({ ...s, cashier_name: s.cashier?.name ?? '—', cashier: undefined });

export async function currentShift(user) {
  const s = await prisma.shift.findFirst({
    where: { cashier_id: user.id, closed_at: null },
    include: { cashier: true },
  });
  return s ? { ...withName(s), totals: await shiftTotals(s) } : null;
}

export async function openShift(user, openingCash) {
  const s = await prisma.$transaction(async (tx) => {
    // Бир кассирге бир гана ачык смена (advisory lock — эки сурам бир убакта келсе да)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${user.id})`;
    if (await openShiftOf(user.id, tx)) throw new ApiError(409, 'shift_already_open');
    const s = await tx.shift.create({
      data: { cashier_id: user.id, opening_cash: dec(openingCash) },
      include: { cashier: true },
    });
    await audit(tx, user, 'shift_open', 'shift', s.id, null, { opening_cash: openingCash });
    return s;
  });
  return { ...withName(s), totals: await shiftTotals(s) };
}

/** Сменаны жабуу — Z-отчёт түзүлүп, базада сакталат. */
export async function closeShift(user, closingCash) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${user.id})`;
    const shift = await openShiftOf(user.id, tx);
    if (!shift) throw new ApiError(409, 'shift_not_open');
    const t = await shiftTotals(shift, tx);
    const z = { ...t, closing_cash: closingCash, difference: sub(closingCash, t.expected_cash) };
    const s = await tx.shift.update({
      where: { id: shift.id },
      data: {
        closed_at: new Date(),
        closing_cash: dec(closingCash),
        total_cash: dec(t.total_cash),
        total_card: dec(t.total_card),
        total_qr: dec(t.total_qr),
        z_report: z,
      },
      include: { cashier: true },
    });
    await audit(tx, user, 'shift_close', 'shift', s.id, null, {
      closing_cash: closingCash,
      expected: t.expected_cash,
    });
    return withName(s);
  });
}

export async function listShifts() {
  const list = await prisma.shift.findMany({
    include: { cashier: true },
    orderBy: { opened_at: 'desc' },
    take: 500,
  });
  return Promise.all(
    list.map(async (s) =>
      s.closed_at ? withName(s) : { ...withName(s), totals: await shiftTotals(s) },
    ),
  );
}
