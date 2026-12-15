// Убакыт зонасы — Asia/Bishkek (UTC+6, жайкы убакыт жок).
export const TZ = 'Asia/Bishkek';
export const TZ_OFFSET_MS = 6 * 3600 * 1000;
export const HOUR = 3600 * 1000;
export const DAY = 24 * HOUR;

// dayStartHour — кафе түн ортосунан кийин иштесе, «күн» ушул сааттан башталат.
export function dayKey(ts, dayStartHour = 0) {
  return new Date(ts + TZ_OFFSET_MS - dayStartHour * HOUR).toISOString().slice(0, 10);
}

export function startOfDayTs(key, dayStartHour = 0) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - TZ_OFFSET_MS + dayStartHour * HOUR;
}

export function hourOf(ts) {
  return new Date(ts + TZ_OFFSET_MS).getUTCHours();
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * Мезгилдин чектери жана салыштыруу үчүн мурунку мезгил.
 * day   — бүгүн 00:00 → азыр; мурунку: кечээ ошол эле убакытка чейин
 * week  — акыркы 7 күн; мурунку: андан мурунку 7 күн (ошол эле узундук)
 * month — ушул айдын 1-күнү → азыр; мурунку: өткөн айдын ошол эле бөлүгү
 */
export function periodRange(period, now = Date.now(), dayStartHour = 0) {
  const today = dayKey(now, dayStartHour);
  const today0 = startOfDayTs(today, dayStartHour);
  if (period === 'day') {
    return { from: today0, to: now, prevFrom: today0 - DAY, prevTo: now - DAY };
  }
  if (period === 'week') {
    const from = today0 - 6 * DAY;
    return { from, to: now, prevFrom: from - 7 * DAY, prevTo: now - 7 * DAY };
  }
  if (period === 'month') {
    const [y, m] = today.split('-').map(Number);
    const monthKey = `${y}-${String(m).padStart(2, '0')}-01`;
    const from = startOfDayTs(monthKey, dayStartHour);
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const prevFrom = startOfDayTs(`${py}-${String(pm).padStart(2, '0')}-01`, dayStartHour);
    const prevTo = Math.min(prevFrom + (now - from), from);
    return { from, to: now, prevFrom, prevTo };
  }
  throw new Error('Unknown period: ' + period);
}

const dtf = (opts) => new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, ...opts });
const fDateTime = dtf({
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const fTime = dtf({ hour: '2-digit', minute: '2-digit' });
const fDate = dtf({ day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatDateTime = (ts) => (ts ? fDateTime.format(new Date(ts)) : '—');
export const formatTime = (ts) => (ts ? fTime.format(new Date(ts)) : '—');
export const formatDate = (ts) => (ts ? fDate.format(new Date(ts)) : '—');

export function formatDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
