// Telegram билдирүүлөрүнүн тексти. Демо ушул эле текстти үлгү катары көрсөтөт.
import { formatSom } from './money.js';
import { dayKey, startOfDayTs, addDays, HOUR } from './time.js';

const STATUS = {
  pending: 'ырастала элек',
  accepted: 'кабыл алынган',
  cooking: 'даярдалып жаткан',
  ready: 'даяр болгон',
  served: 'берилген',
};

/** Кайсы күндүн отчету жөнөтүлөт: күн башталганына 12 саат боло элек болсо — кечээки толук күн. */
export function reportDay(now, dayStartHour = 0) {
  const today = dayKey(now, dayStartHour);
  return now - startOfDayTs(today, dayStartHour) < 12 * HOUR ? addDays(today, -1) : today;
}

export function dailyText({ cafe, day, summary: s, top_items: top = [], open_shifts: open = 0 }) {
  const lines = [
    `📊 ${cafe}: ${day.split('-').reverse().join('.')}`,
    '',
    `Киреше: ${formatSom(s.turnover)}`,
    `Заказдар: ${s.orders}, орточо чек ${formatSom(s.average)}`,
    `💵 Накталай ${formatSom(s.by_method.cash)}`,
    `💳 Карта ${formatSom(s.by_method.card)}`,
    `📱 QR ${formatSom(s.by_method.qr)}`,
  ];
  if (s.cancelled.count)
    lines.push('', `❌ Жокко чыгарылды: ${s.cancelled.count}, ${formatSom(s.cancelled.amount)}`);
  if (s.refunded.count)
    lines.push(`↩️ Кайтарылды: ${s.refunded.count}, ${formatSom(s.refunded.amount)}`);
  if (top.length) {
    lines.push('', 'Көп сатылганы:');
    top.slice(0, 3).forEach((i, k) => lines.push(`${k + 1}. ${i.name} × ${i.quantity}`));
  }
  if (open) lines.push('', `⚠️ Жабыла элек смена: ${open}`);
  return lines.join('\n');
}

const place = (o) => (o.type === 'dine_in' ? `стол ${o.table_number}` : 'алып кетүү');
const items = (o) => o.items.map((i) => `${i.item_name} × ${i.quantity}`).join(', ');

export const cancelText = ({ order: o, was, reason, by, approver }) =>
  [
    `❌ Заказ №${o.order_number} жокко чыгарылды: ${formatSom(o.total_amount)}`,
    `${items(o)} (${place(o)}, ${STATUS[was] || was})`,
    `Себеби: ${reason}`,
    `Ким: ${by}${approver ? `, PIN менен ырастаган: ${approver}` : ''}`,
  ].join('\n');

export const refundText = ({ order: o, reason, by }) =>
  [
    `↩️ Заказ №${o.order_number} боюнча акча кайтарылды: ${formatSom(o.total_amount)}`,
    `${items(o)} (${place(o)})`,
    `Себеби: ${reason}`,
    `Ким: ${by}`,
  ].join('\n');

export const callText = ({ table_number, kind }) =>
  kind === 'bill'
    ? `🧾 Стол ${table_number}: эсепти сурап жатат`
    : `🔔 Стол ${table_number}: официантты чакырып жатат`;
