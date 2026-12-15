// Акча менен иштөө: float катасы болбошу үчүн эсептөө тыйындарда (бүтүн сан) жүрөт.
// Сервердик версияда бул NUMERIC(10,2) болот.

export const toCents = (x) => Math.round(Number(x || 0) * 100);
export const fromCents = (c) => c / 100;

export const mul = (price, qty) => fromCents(toCents(price) * qty);
export const sum = (values) => fromCents(values.reduce((acc, v) => acc + toCents(v), 0));
export const sub = (a, b) => fromCents(toCents(a) - toCents(b));
export const round2 = (x) => fromCents(toCents(x));

export function formatSom(x, withCurrency = true) {
  const c = toCents(x);
  const neg = c < 0;
  const abs = Math.abs(c);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const frac = abs % 100;
  const s = (neg ? '−' : '') + whole + (frac ? ',' + String(frac).padStart(2, '0') : '');
  return withCurrency ? `${s} сом` : s;
}
