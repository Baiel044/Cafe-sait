// Басып чыгаруу: жашыруун iframe + window.print. Термопринтер үчүн @page өлчөмү 58/80 мм.
// Браузердин «PDF катары сактоо» аркылуу PDF алса болот.
import { formatSom } from './money.js';
import { formatDateTime } from './time.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export { esc };

export function printHtml(html, { title = 'print', css = '' } = {}) {
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${html}</body></html>`);
  doc.close();
  const go = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => iframe.remove(), 1000);
  };
  const imgs = [...doc.images];
  if (imgs.length) Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r))))).then(go);
  else setTimeout(go, 50);
}

const receiptCss = (w) => `
  @page { size: ${w}mm auto; margin: 2mm; }
  body { font-family: 'Courier New', monospace; font-size: ${w === 58 ? 10 : 12}px; width: ${w - 4}mm; margin: 0; color: #000; }
  h1 { font-size: 1.3em; text-align: center; margin: 0 0 2px; }
  .c { text-align: center; } .r { text-align: right; } hr { border: 0; border-top: 1px dashed #000; margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; } td { vertical-align: top; padding: 1px 0; }
  .big { font-size: 1.25em; font-weight: bold; }
`;

const METHOD = { cash: 'Накталай / Наличные', card: 'Карта', qr: 'QR' };

export function receiptHtml(r) {
  const { cafe, receipt, payment, order, cashier } = r;
  const rows = order.items
    .map(
      (i) => `<tr><td colspan="2">${esc(i.item_name)}</td></tr>
      <tr><td>${i.quantity} × ${formatSom(i.unit_price, false)}</td><td class="r">${formatSom(i.line_total, false)}</td></tr>`,
    )
    .join('');
  const cash =
    payment.method === 'cash'
      ? `<tr><td>Алынды / Получено</td><td class="r">${formatSom(payment.received_amount, false)}</td></tr>
         <tr><td>Сдача</td><td class="r">${formatSom(payment.change_amount, false)}</td></tr>`
      : '';
  return `
    <h1>${esc(cafe.name)}</h1>
    <div class="c">${esc(cafe.address)}<br>${esc(cafe.phone)}</div><hr>
    <table>
      <tr><td>Чек №</td><td class="r">${esc(receipt.receipt_number)}</td></tr>
      <tr><td>Заказ №</td><td class="r">${esc(order.order_number)}</td></tr>
      <tr><td>Күнү / Дата</td><td class="r">${formatDateTime(payment.paid_at)}</td></tr>
      <tr><td>Кассир</td><td class="r">${esc(cashier)}</td></tr>
      <tr><td>${order.type === 'dine_in' ? 'Стол №' + esc(order.table_number) : 'Алып кетүү / С собой'}</td><td></td></tr>
    </table><hr>
    <table>${rows}</table><hr>
    <table>
      <tr class="big"><td>ЖАЛПЫ / ИТОГО</td><td class="r">${formatSom(order.total_amount, false)}</td></tr>
      <tr><td>Төлөм / Оплата</td><td class="r">${METHOD[payment.method]}</td></tr>
      ${cash}
    </table><hr>
    <div class="c">Рахмат! / Спасибо!<br><small>Демо чек — фискалдык эмес</small></div>`;
}

export function printReceipt(r, width = Number(localStorage.getItem('cafe-printer-width') || 80)) {
  printHtml(receiptHtml(r), { title: 'Чек ' + r.receipt.receipt_number, css: receiptCss(width) });
}

export function printZReport(shift, cafeName, width = Number(localStorage.getItem('cafe-printer-width') || 80)) {
  const z = shift.z_report || shift.totals;
  const html = `
    <h1>${esc(cafeName)}</h1><div class="c big">Z-ОТЧЁТ</div><hr>
    <table>
      <tr><td>Смена №</td><td class="r">${shift.id}</td></tr>
      <tr><td>Кассир</td><td class="r">${esc(shift.cashier_name)}</td></tr>
      <tr><td>Ачылды</td><td class="r">${formatDateTime(shift.opened_at)}</td></tr>
      <tr><td>Жабылды</td><td class="r">${formatDateTime(shift.closed_at)}</td></tr>
    </table><hr>
    <table>
      <tr><td>Чектер / Чеков</td><td class="r">${z.orders}</td></tr>
      <tr class="big"><td>ЖАЛПЫ</td><td class="r">${formatSom(z.total, false)}</td></tr>
      <tr><td>Накталай</td><td class="r">${formatSom(z.total_cash, false)}</td></tr>
      <tr><td>Карта</td><td class="r">${formatSom(z.total_card, false)}</td></tr>
      <tr><td>QR</td><td class="r">${formatSom(z.total_qr, false)}</td></tr>
      <tr><td>Жокко чыг. (${z.cancelled.count})</td><td class="r">${formatSom(z.cancelled.amount, false)}</td></tr>
      <tr><td>Кайтаруу (${z.refunds.count})</td><td class="r">${formatSom(z.refunds.amount, false)}</td></tr>
    </table><hr>
    <table>
      <tr><td>Баштапкы накталай</td><td class="r">${formatSom(shift.opening_cash, false)}</td></tr>
      <tr><td>Болушу керек</td><td class="r">${formatSom(z.expected_cash, false)}</td></tr>
      <tr><td>Иш жүзүндө</td><td class="r">${formatSom(shift.closing_cash, false)}</td></tr>
      <tr class="big"><td>Айырма</td><td class="r">${formatSom(z.difference ?? 0, false)}</td></tr>
    </table>`;
  printHtml(html, { title: 'Z-отчёт ' + shift.id, css: receiptCss(width) });
}
