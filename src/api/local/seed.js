import menuJson from '../../data/menu.json';
import { hashPassword, randomToken } from './hash.js';

export const DEMO_USERS = [
  { name: 'Ээси (Owner)', login: 'owner', password: 'owner123', role: 'owner' },
  { name: 'Админ', login: 'admin', password: 'admin123', role: 'admin' },
  { name: 'Айгүл (кассир)', login: 'cashier', password: 'cashier123', role: 'cashier' },
  { name: 'Нурлан (ашпозчу)', login: 'cook', password: 'cook123', role: 'cook' },
];

export async function createInitialDb(now = Date.now(), menu = menuJson) {
  const users = [];
  let id = 1;
  for (const u of DEMO_USERS) {
    users.push({
      id: id++,
      name: u.name,
      login: u.login,
      password_hash: await hashPassword(u.password),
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
  const menu_items = menu.items.map((i) => ({
    id: i.id,
    category_id: i.category_id,
    name: i.name,
    description: i.description || '',
    price: i.price,
    image_url: null,
    emoji: i.emoji || '🍽️',
    weight: i.weight || '',
    is_available: true,
    is_archived: false,
  }));
  const tables = Array.from({ length: 10 }, (_, k) => ({
    id: k + 1,
    number: k + 1,
    qr_token: randomToken(6),
  }));
  return {
    version: 1,
    settings: {
      ...menu.settings,
      accepting_orders: true,
      hide_unavailable: false,
      kitchen_alert_minutes: 15,
      day_start_hour: 0,
      payment_qr_image: null,
      payment_qr_text: 'DEMO-QR-PAYMENT: Ала-Тоо Кафе, MBank 0555 000 000',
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
