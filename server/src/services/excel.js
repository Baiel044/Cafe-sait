import ExcelJS from 'exceljs';
import { formatDateTime } from '../../../shared/time.js';

const ST = {
  accepted: 'Кабыл алынды',
  paid: 'Төлөндү',
  cooking: 'Даярдалууда',
  ready: 'Даяр',
  served: 'Берилди',
  cancelled: 'Жокко чыгарылды',
  refunded: 'Кайтарылды',
};

/** Отчет .xlsx: жыйынтык, күндөр, сааттар, ТОП, категориялар, кассирлер, заказдар. */
export async function reportXlsx(fromKey, toKey, r, orders) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Cafe';
  wb.created = new Date();
  const sheet = (name, columns, rows) => {
    const ws = wb.addWorksheet(name);
    ws.columns = columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width || 16,
      style: c.money ? { numFmt: '#,##0.00' } : {},
    }));
    ws.getRow(1).font = { bold: true };
    rows.forEach((x) => ws.addRow(x));
  };
  const s = r.summary;
  sheet(
    'Жыйынтык',
    [
      { header: 'Көрсөткүч', key: 'k', width: 34 },
      { header: 'Маани', key: 'v', width: 18, money: true },
    ],
    [
      { k: `Мезгил: ${fromKey} — ${toKey}`, v: null },
      { k: 'Оборот', v: s.turnover },
      { k: 'Заказдар', v: s.orders },
      { k: 'Орточо чек', v: s.average },
      { k: 'Накталай', v: s.by_method.cash },
      { k: 'Карта', v: s.by_method.card },
      { k: 'QR', v: s.by_method.qr },
      { k: `Жокко чыгарылган (${s.cancelled.count})`, v: s.cancelled.amount },
      { k: `Кайтарылган (${s.refunded.count})`, v: s.refunded.amount },
    ],
  );
  sheet(
    'Күндөр',
    [
      { header: 'Күнү', key: 'date', width: 14 },
      { header: 'Заказ', key: 'orders' },
      { header: 'Оборот', key: 'total', money: true },
    ],
    r.by_day,
  );
  sheet(
    'Сааттар',
    [
      { header: 'Саат', key: 'hour' },
      { header: 'Заказ', key: 'orders' },
      { header: 'Оборот', key: 'total', money: true },
    ],
    r.by_hour,
  );
  sheet(
    'ТОП позициялар',
    [
      { header: 'Аты', key: 'name', width: 28 },
      { header: 'Саны', key: 'quantity' },
      { header: 'Суммасы', key: 'total', money: true },
    ],
    r.top_items,
  );
  sheet(
    'Категориялар',
    [
      { header: 'Категория', key: 'category', width: 24 },
      { header: 'Суммасы', key: 'total', money: true },
      { header: '%', key: 'share' },
    ],
    r.by_category,
  );
  sheet(
    'Кассирлер',
    [
      { header: 'Кассир', key: 'cashier', width: 24 },
      { header: 'Заказ', key: 'orders' },
      { header: 'Суммасы', key: 'total', money: true },
    ],
    r.by_cashier,
  );
  sheet(
    'Заказдар',
    [
      { header: 'Күнү', key: 'date', width: 18 },
      { header: '№', key: 'order_number' },
      { header: 'Статус', key: 'status', width: 16 },
      { header: 'Кассир', key: 'cashier', width: 20 },
      { header: 'Ыкма', key: 'paid_method' },
      { header: 'Позициялар', key: 'items', width: 40 },
      { header: 'Сумма', key: 'total', money: true },
    ],
    orders.map((o) => ({
      date: formatDateTime(o.created_at.getTime()),
      order_number: o.order_number,
      status: ST[o.status],
      cashier: o.cashier,
      paid_method: o.paid_method || '',
      items: o.items.map((i) => `${i.item_name}×${i.quantity}`).join(', '),
      total: Number(o.total_amount),
    })),
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
