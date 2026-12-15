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
  await db.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ...menu.settings, payment_qr_text: `${menu.settings.name}: QR-төлөм` },
  });
  for (const u of USERS) {
    await db.user.create({
      data: {
        name: u.name,
        login: u.login,
        role: u.role,
        password_hash: await bcrypt.hash(u.password, 10),
      },
    });
  }
  if (withMenu) {
    for (const c of menu.categories) {
      const cat = await db.category.create({
        data: { name_ky: c.name.ky, name_ru: c.name.ru, sort_order: c.sort_order },
      });
      const items = menu.items.filter((i) => i.category_id === c.id);
      await db.menuItem.createMany({
        data: items.map((i) => ({
          category_id: cat.id,
          name: i.name,
          description: i.description,
          weight: i.weight,
          price: i.price.toFixed(2),
          emoji: i.emoji,
        })),
      });
    }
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
