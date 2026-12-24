// Иш убактысы: «09:00 – 23:00». Сайт көрсөтүү үчүн, сервер заказды текшерүү үчүн ушул эле эрежени колдонот.
import { TZ_OFFSET_MS } from './time.js';

const RANGE = /(\d{1,2}):(\d{2})\s*[-–—−]\s*(\d{1,2}):(\d{2})/g;

/**
 * Текстте так бир аралык болсо — {from, to, start, length} (мүнөт менен), болбосо null.
 * Бир нече аралык (мисалы, күндөр боюнча) жазылса, кайсынысы бүгүнкү экени белгисиз, ошондуктан null.
 */
export function parseHours(text) {
  const all = [...String(text || '').matchAll(RANGE)];
  if (all.length !== 1) return null;
  const [h1, m1, h2, m2] = all[0].slice(1).map(Number);
  if (h1 > 24 || h2 > 24 || m1 > 59 || m2 > 59) return null;
  const start = h1 * 60 + m1;
  // Түн ортосунан ашса да (18:00 – 02:00) туура; бирдей убакыт — тегерек саат
  const length = (h2 * 60 + m2 - start + 1440) % 1440 || 1440;
  return { from: `${all[0][1]}:${all[0][2]}`, to: `${all[0][3]}:${all[0][4]}`, start, length };
}

const minuteOfDay = (ts) => Math.floor((ts + TZ_OFFSET_MS) / 60_000) % 1440;

/** Ачылгандан бери канча мүнөт өттү (Бишкек убактысы). */
export const minutesSinceOpen = (h, ts) => (minuteOfDay(ts) - h.start + 1440) % 1440;

/** Кафе ушул убакта ачыкпы. Убакыт окулбаса, чектөө жок. */
export function isOpenAt(text, ts = Date.now()) {
  const h = parseHours(text);
  return !h || minutesSinceOpen(h, ts) < h.length;
}
