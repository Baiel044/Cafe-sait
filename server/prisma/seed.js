// Баштапкы маалымат: жөндөөлөр, меню (src/data/menu.json), 10 стол жана кызматкерлер.
// Базада колдонуучу болсо эч нерсе кылбайт (кайра иштетүүгө коопсуз).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

const prisma = new PrismaClient();
const menu = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL('../../src/data/menu.json', import.meta.url)), 'utf8'),
);

// Өндүрүштө сырсөздөрдү SEED_*_PASSWORD өзгөрмөлөрү менен бериңиз
const USERS = [
  {
    name: 'Ээси',
    login: 'owner',
    role: 'owner',
    password: process.env.SEED_OWNER_PASSWORD || 'owner123',
  },
  {
    name: 'Админ',
    login: 'admin',
    role: 'admin',
    password: process.env.SEED_ADMIN_PASSWORD || 'admin123',
    // Өндүрүштө демейки PIN жок: берилбесе, админ панелден коюлат
    pin: process.env.SEED_ADMIN_PIN || (process.env.NODE_ENV === 'production' ? '' : '1234'),
  },
  {
    name: 'Кассир',
    login: 'cashier',
    role: 'cashier',
    password: process.env.SEED_CASHIER_PASSWORD || 'cashier123',
  },
  {
    name: 'Ашпозчу',
    login: 'cook',
    role: 'cook',
    password: process.env.SEED_COOK_PASSWORD || 'cook123',
  },
];

export async function seed(db = prisma, { withMenu = true } = {}) {
  if (await db.user.count()) {
    console.log('seed: база толтурулган, өткөрүп жиберилди');
    return false;
  }
  // Жаңы кафе: аты жана байланышы .env аркылуу берилет (кийин админ панелден өзгөрөт)
  const env = process.env;
  const sample = menu.settings;
  const cafe = {
    ...sample,
    name: env.CAFE_NAME || sample.name,
    hours: env.CAFE_HOURS || sample.hours,
    // Чыныгы кафеде үлгү дарек менен үлгү номер көрүнбөсүн
    address: env.CAFE_ADDRESS || (env.CAFE_NAME ? '' : sample.address),
    phone: env.CAFE_PHONE || (env.CAFE_NAME ? '' : sample.phone),
  };
  await db.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ...cafe, payment_qr_text: `${cafe.name}: QR-төлөм` },
  });
  for (const u of USERS) {
    await db.user.create({
      data: {
        name: u.name,
        login: u.login,
        role: u.role,
        password_hash: await bcrypt.hash(u.password, 10),
        pin_hash: u.pin ? await bcrypt.hash(u.pin, 10) : null,
      },
    });
  }
  if (withMenu) {
    // id'лер menu.json'догудай (демо жана сервер бирдей), андан кийин sequence'тер оңдолот
    await db.category.createMany({
      data: menu.categories.map((c) => ({
        id: c.id,
        name_ky: c.name.ky,
        name_ru: c.name.ru,
        sort_order: c.sort_order,
      })),
    });
    await db.menuItem.createMany({
      data: menu.items.map((i) => ({
        id: i.id,
        category_id: i.category_id,
        name: i.name,
        name_ru: i.name_ru,
        description: i.description,
        description_ru: i.description_ru,
        weight: i.weight,
        weight_ru: i.weight_ru,
        price: i.price.toFixed(2),
        price_05: i.price_05?.toFixed(2) ?? null,
        price_07: i.price_07?.toFixed(2) ?? null,
        emoji: i.emoji,
        image_url: i.image_url,
      })),
    });
    for (const t of ['categories', 'menu_items'])
      await db.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`,
      );
  }
  await db.cafeTable.createMany({
    data: Array.from({ length: 10 }, (_, k) => ({
      number: k + 1,
      qr_token: crypto.randomBytes(6).toString('hex'),
    })),
  });
  if (process.env.NODE_ENV === 'production' && !process.env.SEED_OWNER_PASSWORD) {
    console.warn('⚠ Демо сырсөздөр колдонулду — дароо алмаштырыңыз!');
  }
  if (process.env.NODE_ENV !== 'test') console.log('seed: даяр');
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
