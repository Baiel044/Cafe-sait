import { Prisma } from '@prisma/client';

// Decimal → number (сом, 2 белги), Date → миллисекунд. Фронтенд ушул форматты күтөт.
export function plain(v) {
  if (v === null || v === undefined) return v;
  if (v instanceof Prisma.Decimal) return Number(v.toFixed(2));
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'bigint') return Number(v);
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = plain(x);
    return out;
  }
  return v;
}

export const send = (res, data, status = 200) => res.status(status).json(plain(data));

// number → NUMERIC үчүн сап (тыйын тактыгы менен)
export const dec = (x) => (Math.round(Number(x) * 100) / 100).toFixed(2);
