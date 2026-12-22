// Тестовые данные кафе. Чтобы подключить настоящие, замените createStore():
// остальной код берёт цифры только из summarize() и store.orders.

const CLIENTS = [
  'Айгерим Сапарова', 'Данияр Ахметов', 'Мадина Оспанова', 'Ерлан Жумабеков', 'Ольга Ким',
  'Нурлан Касымов', 'Асель Нурланова', 'Тимур Абдрахманов', 'Динара Есенова', 'Сергей Павлов',
  'Жанна Токтарова', 'Арман Сейтказы', 'Камила Рахимова', 'Бауыржан Омаров', 'Елена Цой',
  'Самат Ибраев', 'Гульнара Бекова', 'Руслан Мусин', 'Алия Кенжебаева', 'Виктор Ли',
];

const OPEN = 9; // часы работы кафе
const CLOSE = 23;
const DAYS = 800; // хватает на год и сравнение с прошлым годом

// Генератор с фиксированным зерном: цифры не меняются при перезагрузке
function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const orderTotal = (rand) => Math.round((2200 + rand() * rand() * 11000) / 50) * 50;

function makeDay(date, share) {
  const rand = rng(Math.round(date.getTime() / 864e5) * 7919);
  const age = (Date.now() - date.getTime()) / 864e5;
  const growth = 1 - age * 0.0005; // заказов постепенно больше
  const weekday = [1.22, 0.86, 0.88, 0.92, 0.98, 1.2, 1.34][date.getDay()];
  const load = growth * weekday * (0.9 + rand() * 0.2) * share;

  const onlineOrders = Math.round(38 * load);
  const offlineOrders = Math.round(56 * load);
  // посетителей сайта прибавляется быстрее, чем заказов, поэтому конверсия снижается
  const conversion = 0.052 + age * 0.00004 + (rand() - 0.5) * 0.006;
  const check = 4900 - age * 0.9;
  return {
    date,
    onlineOrders,
    offlineOrders,
    visits: Math.round(onlineOrders / conversion),
    online: Math.round((onlineOrders * check * (1.02 + rand() * 0.1)) / 50) * 50,
    offline: Math.round((offlineOrders * check * (0.9 + rand() * 0.1)) / 50) * 50,
  };
}

function makeOrders(now, count) {
  const rand = rng(2026);
  const orders = [];
  let t = new Date(now);
  while (orders.length < count) {
    t = new Date(t.getTime() - (3 + rand() * 14) * 60_000);
    if (t.getHours() < OPEN) t = new Date(addDays(t, -1).setHours(CLOSE - 1, 50 - Math.floor(rand() * 20)));
    else if (t.getHours() >= CLOSE) t = new Date(new Date(t).setHours(CLOSE - 1, 55 - Math.floor(rand() * 10)));
    orders.push({
      id: `seed-${orders.length}`,
      client: CLIENTS[Math.floor(rand() * CLIENTS.length)],
      date: t,
      total: orderTotal(rand),
    });
  }
  return orders;
}

/** Какая часть рабочего дня прошла: 0…1 */
const dayShare = (now) => Math.min(1, Math.max(0, (now.getHours() + now.getMinutes() / 60 - OPEN) / (CLOSE - OPEN)));

export function createStore(now = new Date()) {
  const today = startOfDay(now);
  const share = dayShare(now);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const date = addDays(today, i - DAYS + 1);
    return makeDay(date, i === DAYS - 1 ? share : 1);
  });
  return { days, orders: makeOrders(now, 40), updatedAt: now };
}

/** «Обновить»: приходит новый онлайн-заказ, он сразу попадает и в список, и в итоги дня. */
export function refreshStore(store) {
  const now = new Date();
  if (startOfDay(now).getTime() !== store.days.at(-1).date.getTime()) return createStore(now);
  if (now.getHours() < OPEN || now.getHours() >= CLOSE) return { ...store, updatedAt: now };

  const total = orderTotal(Math.random);
  const client = CLIENTS[Math.floor(Math.random() * CLIENTS.length)];
  const last = store.days.at(-1);
  return {
    days: [
      ...store.days.slice(0, -1),
      { ...last, online: last.online + total, onlineOrders: last.onlineOrders + 1, visits: last.visits + 18 },
    ],
    orders: [{ id: crypto.randomUUID(), client, date: now, total }, ...store.orders],
    updatedAt: now,
  };
}

export const PERIODS = [
  { id: '7d', label: '7 дней', title: 'Доход за неделю', chart: 'Выручка по дням', previous: 'к предыдущим 7 дням' },
  { id: '30d', label: '30 дней', title: 'Доход за месяц', chart: 'Выручка по дням', previous: 'к предыдущим 30 дням' },
  { id: 'year', label: 'Год', title: 'Доход за год', chart: 'Выручка по месяцам', previous: 'к тому же периоду год назад' },
];

function total(days) {
  const s = { online: 0, offline: 0, onlineOrders: 0, offlineOrders: 0, visits: 0 };
  for (const d of days) for (const k in s) s[k] += d[k];
  const revenue = s.online + s.offline;
  const orders = s.onlineOrders + s.offlineOrders;
  return {
    revenue,
    orders,
    online: s.online,
    offline: s.offline,
    conversion: s.visits ? (s.onlineOrders / s.visits) * 100 : 0,
    check: orders ? revenue / orders : 0,
  };
}

function byMonth(days) {
  const months = new Map();
  for (const d of days) {
    const key = `${d.date.getFullYear()}-${d.date.getMonth()}`;
    const m = months.get(key) ?? { date: d.date, revenue: 0 };
    m.revenue += d.online + d.offline;
    months.set(key, m);
  }
  return [...months.values()];
}

export function summarize({ days, updatedAt }, periodId) {
  const to = days.at(-1).date;
  let from, prevFrom, prevTo;
  if (periodId === 'year') {
    from = new Date(to.getFullYear(), to.getMonth() - 11, 1);
    prevFrom = new Date(from.getFullYear() - 1, from.getMonth(), 1);
    prevTo = new Date(to.getFullYear() - 1, to.getMonth(), to.getDate());
  } else {
    const n = periodId === '7d' ? 7 : 30;
    from = addDays(to, 1 - n);
    prevFrom = addDays(from, -n);
    prevTo = addDays(from, -1);
  }
  const between = (a, b) => days.filter((d) => d.date >= a && d.date <= b);
  const current = between(from, to);
  const points = periodId === 'year' ? byMonth(current) : current.map((d) => ({ date: d.date, revenue: d.online + d.offline }));
  // Сегодня ещё не закончилось, поэтому последний день прошлого периода берём до того же времени
  const previous = between(prevFrom, prevTo);
  const share = dayShare(updatedAt);
  const lastDay = Object.fromEntries(
    Object.entries(previous.at(-1)).map(([k, v]) => [k, k === 'date' ? v : Math.round(v * share)]),
  );
  return { from, to, now: total(current), before: total([...previous.slice(0, -1), lastDay]), points };
}
