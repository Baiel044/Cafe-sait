// PDFKit: чек (58/80 мм термолента), Z-отчёт жана мезгил боюнча отчет (A4). Кириллица үчүн DejaVu шрифти.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { formatSom } from '../../../shared/money.js';
import { formatDateTime } from '../../../shared/time.js';

const require = createRequire(import.meta.url);
const FONT_DIR = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf');
const MONO = path.join(FONT_DIR, 'DejaVuSansMono.ttf');
const MONO_B = path.join(FONT_DIR, 'DejaVuSansMono-Bold.ttf');
const SANS = path.join(FONT_DIR, 'DejaVuSans.ttf');
const SANS_B = path.join(FONT_DIR, 'DejaVuSans-Bold.ttf');

const MM = 72 / 25.4;
const METHOD = { cash: 'Накталай', card: 'Карта', qr: 'QR' };
const som = (x) => formatSom(x, false);

const toBuffer = (doc) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });

/** Термолента: туурасы 58/80 мм, бийиктиги мазмунга жараша. */
function tape(width, lines) {
  const w = width * MM;
  const fs_ = width === 58 ? 7.5 : 9;
  const lh = fs_ * 1.45;
  const h = 10 * MM + lines * lh;
  const doc = new PDFDocument({
    size: [w, h],
    margins: { top: 4 * MM, bottom: 2 * MM, left: 2.5 * MM, right: 2.5 * MM },
  });
  doc.registerFont('m', MONO).registerFont('mb', MONO_B).font('m').fontSize(fs_);
  const inner = w - 5 * MM;
  const api = {
    doc,
    center: (t, bold = false) =>
      doc
        .font(bold ? 'mb' : 'm')
        .text(t, { width: inner, align: 'center' })
        .font('m'),
    row: (l, r, bold = false) => {
      const y = doc.y;
      doc.font(bold ? 'mb' : 'm').text(l, doc.page.margins.left, y, { width: inner * 0.62 });
      const y2 = doc.y;
      doc.text(r, doc.page.margins.left, y, { width: inner, align: 'right' });
      doc.y = Math.max(y2, doc.y);
      doc.font('m');
    },
    line: () => {
      doc.moveDown(0.2);
      const y = doc.y;
      doc
        .moveTo(doc.page.margins.left, y)
        .lineTo(w - doc.page.margins.right, y)
        .dash(2, { space: 2 })
        .stroke()
        .undash();
      doc.moveDown(0.3);
    },
  };
  return api;
}

export function receiptPdf(r, width = 80) {
  const { cafe, receipt, payment, order, cashier } = r;
  const lines = 18 + order.items.length * 2 + (payment.method === 'cash' ? 2 : 0);
  const t = tape(width, lines);
  t.center(cafe.name, true);
  t.center(cafe.address);
  t.center(cafe.phone);
  t.line();
  t.row('Чек №', receipt.receipt_number);
  t.row('Заказ №', order.order_number);
  t.row('Күнү', formatDateTime(payment.paid_at));
  t.row('Кассир', cashier);
  t.row(order.type === 'dine_in' ? `Стол №${order.table_number}` : 'Алып кетүү', '');
  t.line();
  for (const i of order.items) {
    t.row(i.item_name, '');
    t.row(`  ${i.quantity} × ${som(i.unit_price)}`, som(i.line_total));
  }
  t.line();
  t.row('ЖАЛПЫ', som(order.total_amount), true);
  t.row('Төлөм', METHOD[payment.method]);
  if (payment.method === 'cash') {
    t.row('Алынды', som(payment.received_amount));
    t.row('Сдача', som(payment.change_amount));
  }
  t.line();
  t.center('Рахмат! / Спасибо!');
  t.center('Фискалдык чек эмес');
  return toBuffer(t.doc);
}

export function zReportPdf(shift, cafeName, width = 80) {
  const z = shift.z_report || shift.totals;
  const t = tape(width, 28);
  t.center(cafeName, true);
  t.center('Z-ОТЧЁТ', true);
  t.line();
  t.row('Смена №', String(shift.id));
  t.row('Кассир', shift.cashier_name);
  t.row('Ачылды', formatDateTime(shift.opened_at));
  t.row('Жабылды', formatDateTime(shift.closed_at));
  t.line();
  t.row('Чектер', String(z.orders));
  t.row('ЖАЛПЫ', som(z.total), true);
  t.row('Накталай', som(z.total_cash));
  t.row('Карта', som(z.total_card));
  t.row('QR', som(z.total_qr));
  t.row(`Жокко чыг. (${z.cancelled.count})`, som(z.cancelled.amount));
  t.row(`Кайтаруу (${z.refunds.count})`, som(z.refunds.amount));
  t.line();
  t.row('Баштапкы накталай', som(shift.opening_cash));
  t.row('Болушу керек', som(z.expected_cash));
  t.row('Иш жүзүндө', som(shift.closing_cash ?? 0));
  t.row('Айырма', som(z.difference ?? 0), true);
  return toBuffer(t.doc);
}

/** Мезгил боюнча отчет, A4 */
export function reportPdf(cafeName, fromKey, toKey, r) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.registerFont('s', SANS).registerFont('sb', SANS_B).font('s');
  const W = doc.page.width - 80;
  const h = (t) =>
    doc.moveDown(0.6).font('sb').fontSize(12).text(t).font('s').fontSize(10).moveDown(0.2);
  const row = (l, v) => {
    if (doc.y > doc.page.height - 60) doc.addPage();
    const y = doc.y;
    doc.text(String(l), 40, y, { width: W * 0.65 });
    const y2 = doc.y;
    doc.text(String(v), 40, y, { width: W, align: 'right' });
    doc.y = Math.max(y2, doc.y) + 2;
  };
  doc
    .font('sb')
    .fontSize(16)
    .text(`${cafeName} — отчет`)
    .font('s')
    .fontSize(10)
    .text(`${fromKey} — ${toKey}`);
  const s = r.summary;
  h('Жыйынтык');
  row('Оборот', formatSom(s.turnover));
  row('Заказдар', s.orders);
  row('Орточо чек', formatSom(s.average));
  row('Накталай', formatSom(s.by_method.cash));
  row('Карта', formatSom(s.by_method.card));
  row('QR', formatSom(s.by_method.qr));
  row(`Жокко чыгарылган (${s.cancelled.count})`, formatSom(s.cancelled.amount));
  row(`Кайтарылган (${s.refunded.count})`, formatSom(s.refunded.amount));
  h('Күн боюнча');
  for (const d of r.by_day) row(d.date, `${d.orders} · ${formatSom(d.total)}`);
  h('ТОП-10 позиция');
  r.top_items.forEach((x, i) =>
    row(`${i + 1}. ${x.name}`, `${x.quantity} · ${formatSom(x.total)}`),
  );
  h('Категориялар');
  for (const x of r.by_category) row(x.category, `${x.share}% · ${formatSom(x.total)}`);
  h('Кассирлер');
  for (const x of r.by_cashier) row(x.cashier, `${x.orders} · ${formatSom(x.total)}`);
  return toBuffer(doc);
}

export async function saveFile(dir, name, buf) {
  await fs.promises.mkdir(dir, { recursive: true });
  const p = path.join(dir, name);
  await fs.promises.writeFile(p, buf);
  return p;
}
