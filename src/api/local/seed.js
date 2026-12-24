import menuJson from '../../data/menu.json';
import { hashPassword, randomToken } from './hash.js';

export const DEMO_USERS = [
  { name: 'Ээси (Owner)', login: 'owner', password: 'owner123', role: 'owner' },
  { name: 'Админ', login: 'admin', password: 'admin123', role: 'admin' },
  { name: 'Айгүл (кассир)', login: 'cashier', password: 'cashier123', role: 'cashier' },
  { name: 'Нурлан (ашпозчу)', login: 'cook', password: 'cook123', role: 'cook' },
];

export const DB_VERSION = 6;

// Демодо админдин PIN'и — 1234 (кассир берилген заказды жокко чыгарганда суралат)
export const DEMO_PIN = '1234';

const menuItemFrom = (i, id = i.id) => ({
  id,
  category_id: i.category_id,
  name: i.name,
  name_ru: i.name_ru || '',
  description: i.description || '',
  description_ru: i.description_ru || '',
  price: i.price,
  price_05: i.price_05 ?? null,
  price_07: i.price_07 ?? null,
  image_url: i.image_url || null,
  emoji: i.emoji || '🍽️',
  weight: i.weight || '',
  weight_ru: i.weight_ru || '',
  is_available: true,
  is_archived: false,
});

/**
 * Браузерде мурунку версиядан калган демо базаны жаңыртат. Өзгөрсө true кайтарат.
 * v2: «Байэл» аталышы; жаңы тамактар; төлөм акырында (мурун төлөнгөн заказдар — 'paid').
 * v3: сүрөтү жок баштапкы тамактарга сүрөт (админ жүктөгөн сүрөткө тийбейт).
 * v4: менюнун орусчасы; Википедиядагы сүрөттөрдүн ордуна сайттын өз сүрөттөрү.
 * v5: 0,5 жана 0,7 порциянын баалары.
 * v6: столдордун чакыруулары.
 */
export function migrateDb(db, menu = menuJson) {
  if ((db.version || 1) >= DB_VERSION) return false;
  if (db.settings?.name === 'Ала-Тоо Кафе') {
    db.settings.name = menu.settings.name;
    if (typeof db.settings.payment_qr_text === 'string')
      db.settings.payment_qr_text = db.settings.payment_qr_text.replace('Ала-Тоо Кафе', menu.settings.name);
  }
  const names = new Set(db.menu_items.map((i) => i.name));
  const cats = new Set(db.categories.map((c) => c.id));
  for (const i of menu.items) {
    if (names.has(i.name) || !cats.has(i.category_id)) continue;
    db.seq.menu_items = Math.max(db.seq.menu_items, ...db.menu_items.map((x) => x.id)) + 1;
    db.menu_items.push(menuItemFrom(i, db.seq.menu_items));
  }
  const base = new Map(menu.items.map((i) => [i.name, i]));
  for (const i of db.menu_items) {
    const b = base.get(i.name);
    if (b && (!i.image_url || i.image_url.includes('wikimedia.org'))) i.image_url = b.image_url;
    i.name_ru ??= b?.name_ru || '';
    // Админ толук бааны өзгөрткөн болсо, порциянын үлгү баасы туура келбейт
    if (i.price_05 === undefined) i.price_05 = (b?.price === i.price && b.price_05) || null;
    if (i.price_07 === undefined) i.price_07 = (b?.price === i.price && b.price_07) || null;
    // Админ кыргызчасын өзгөрткөн болсо, эски котормо туура келбейт
    i.description_ru ??= (b?.description === i.description && b?.description_ru) || '';
    i.weight_ru ??= (b?.weight === i.weight && b?.weight_ru) || '';
  }
  // Эски жолдо 'paid','cooking','ready','served' заказдар төлөнүп бүткөн — эми алардын акыркы статусу 'paid'
  for (const o of db.orders) if (['cooking', 'ready', 'served'].includes(o.status) && o.paid_at) o.status = 'paid';
  db.table_calls ??= [];
  db.version = DB_VERSION;
  return true;
}

export async function createInitialDb(now = Date.now(), menu = menuJson) {
  const users = [];
  let id = 1;
  for (const u of DEMO_USERS) {
    users.push({
      id: id++,
      name: u.name,
      login: u.login,
      password_hash: await hashPassword(u.password),
      pin_hash: u.role === 'admin' ? await hashPassword(DEMO_PIN) : null,
      role: u.role,
      is_active: true,
      created_at: now,
    });
  }
  const categories = menu.categories.map((c) => ({
    id: c.id,
    name: c.name,
    sort_order: c.sort_order,
    is_active: true,
  }));
  const menu_items = menu.items.map((i) => menuItemFrom(i));
  const tables = Array.from({ length: 10 }, (_, k) => ({
    id: k + 1,
    number: k + 1,
    qr_token: randomToken(6),
  }));
  return {
    version: DB_VERSION,
    settings: {
      ...menu.settings,
      accepting_orders: true,
      hide_unavailable: false,
      kitchen_alert_minutes: 15,
      day_start_hour: 0,
      payment_qr_image: null,
      payment_qr_text: `DEMO-QR-PAYMENT: ${menu.settings.name}, MBank 0555 000 000`,
    },
    users,
    categories,
    menu_items,
    tables,
    orders: [],
    payments: [],
    receipts: [],
    shifts: [],
    refunds: [],
    audit_log: [],
    table_calls: [],
    seq: {
      users: users.length,
      categories: categories.length,
      menu_items: menu_items.length,
      tables: tables.length,
      payments: 0,
      receipts: 0,
      shifts: 0,
      refunds: 0,
      audit_log: 0,
      order_day: null,
      order_number: 0,
    },
  };
}
