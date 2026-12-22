// Отчетторду көрсөтүү үчүн демо тарых (ENABLE_DEMO=true болгондо гана). Заказдар is_demo белгиси менен.
import crypto from 'node:crypto';
import { prisma } from '../db.js';
import { audit } from '../lib/audit.js';
import { dec } from '../lib/serialize.js';
import { mul, sum, sub } from '../../../shared/money.js';
import { dayKey, addDays, startOfDayTs, HOUR } from '../../../shared/time.js';
import { getSettings } from './settings.js';
import { shiftTotals } from './reports.js';

export async function generateDemoHistory(user, days = 60) {
  let seed = 42;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const s = await getSettings();
  const cashier =
    (await prisma.user.findFirst({ where: { role: 'cashier', is_active: true } })) || user;
  const items = (await prisma.menuItem.findMany({ where: { is_archived: false } })).map((i) => ({
    ...i,
    price: Number(i.price),
  }));
  const tables = await prisma.cafeTable.count();
  const today = dayKey(Date.now(), s.day_start_hour);
  const weights = [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 4, 8, 10, 7, 4, 3, 4, 7, 9, 8, 5, 3, 0];
  const wsum = weights.reduce((a, b) => a + b, 0);

  for (let d = days; d >= 1; d--) {
    const key = addDays(today, -d);
    const base = startOfDayTs(key, 0);
    const weekday = new Date(base + 6 * HOUR).getUTCDay();
    const n = Math.round((20 + rnd() * 15) * (weekday === 0 || weekday === 6 ? 1.4 : 1));
    await prisma.$transaction(
      async (tx) => {
        const shift = await tx.shift.create({
          data: {
            cashier_id: cashier.id,
            opened_at: new Date(base + 9 * HOUR - 600_000),
            opening_cash: '2000.00',
          },
        });
        const orders = [];
        const lines = [];
        const pays = [];
        for (let k = 0; k < n; k++) {
          let r = rnd() * wsum;
          let hour = 9;
          for (let h = 0; h < 24; h++) {
            r -= weights[h];
            if (r <= 0) {
              hour = h;
              break;
            }
          }
          const created = base + hour * HOUR + Math.floor(rnd() * 55) * 60_000;
          const id = crypto.randomUUID();
          const ol = [];
          for (let j = 0, cnt = 1 + Math.floor(rnd() * 4); j < cnt; j++) {
            const mi = items[Math.floor(rnd() * rnd() * items.length)];
            if (ol.some((l) => l.menu_item_id === mi.id)) continue;
            const q = 1 + Math.floor(rnd() * 2);
            ol.push({
              order_id: id,
              menu_item_id: mi.id,
              category_id: mi.category_id,
              item_name: mi.name,
              unit_price: dec(mi.price),
              quantity: q,
              line_total: dec(mul(mi.price, q)),
            });
          }
          const total = sum(ol.map((l) => Number(l.line_total)));
          const mr = rnd();
          const method = mr < 0.45 ? 'cash' : mr < 0.75 ? 'qr' : 'card';
          const cancelled = rnd() < 0.04;
          const dineIn = rnd() < 0.7;
          orders.push({
            id,
            order_number: `D${String(k + 1).padStart(3, '0')}`,
            order_day: key,
            type: dineIn ? 'dine_in' : 'takeaway',
            table_number: dineIn && tables ? 1 + Math.floor(rnd() * tables) : null,
            customer_name: 'Демо',
            customer_phone: '+996 700 000 000',
            payment_method: method,
            status: cancelled ? 'cancelled' : 'paid',
            total_amount: dec(total),
            source: k % 5 < 2 ? 'site' : 'cashier',
            is_demo: true,
            created_at: new Date(created),
            updated_at: new Date(created + 20 * 60_000),
            ...(cancelled
              ? {
                  cancel_reason: 'Кардар баш тартты',
                  cancelled_by: cashier.id,
                  cancelled_at: new Date(created + 120_000),
                  cancel_shift_id: shift.id,
                }
              : { paid_at: new Date(created + 180_000) }),
          });
          lines.push(...ol);
          if (!cancelled) {
            const received = method === 'cash' ? Math.ceil(total / 100) * 100 : total;
            pays.push({
              order_id: id,
              method,
              amount: dec(total),
              received_amount: dec(received),
              change_amount: dec(sub(received, total)),
              cashier_id: cashier.id,
              shift_id: shift.id,
              paid_at: new Date(created + 180_000),
            });
          }
        }
        await tx.order.createMany({ data: orders });
        await tx.orderItem.createMany({ data: lines });
        await tx.payment.createMany({ data: pays });
        const t = await shiftTotals(shift, tx);
        await tx.shift.update({
          where: { id: shift.id },
          data: {
            closed_at: new Date(base + 23 * HOUR + 300_000),
            closing_cash: dec(t.expected_cash),
            total_cash: dec(t.total_cash),
            total_card: dec(t.total_card),
            total_qr: dec(t.total_qr),
            z_report: { ...t, closing_cash: t.expected_cash, difference: 0 },
          },
        });
      },
      { timeout: 30_000 },
    );
  }
  await audit(prisma, user, 'demo_history', 'system', null, null, { days });
}
