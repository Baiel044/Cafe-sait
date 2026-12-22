const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const short = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export const num = (n) => nf.format(n);
export const tenge = (n) => `${nf.format(n)}\u00a0₸`;
export const percent = (n) => `${nf1.format(n)}\u00a0%`;
export const decimal = (n) => nf1.format(n);

/** Подписи оси: 400 тыс., 1,2 млн */
export function compact(n) {
  if (n >= 1e6) return `${short.format(n / 1e6)}\u00a0млн`;
  if (n >= 1e3) return `${short.format(n / 1e3)}\u00a0тыс.`;
  return num(n);
}

export const time = (d) => d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export const dayMonth = (d) => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
export const dayMonthYear = (d) => `${dayMonth(d)} ${d.getFullYear()}`;

export function range(from, to) {
  const left = from.getFullYear() === to.getFullYear() ? dayMonth(from) : dayMonthYear(from);
  return `${left} – ${dayMonthYear(to)}`;
}

export function orderDate(d, now) {
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  const prefix = diff === 0 ? 'Сегодня' : diff === 1 ? 'Вчера' : dayMonth(d);
  return `${prefix}, ${time(d)}`;
}
