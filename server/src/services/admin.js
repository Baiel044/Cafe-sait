import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { dec } from '../lib/serialize.js';
import { publicUser } from '../lib/auth.js';
import { imageRefSchema } from '../../../shared/schemas.js';
import { portionPrice, withPortion } from '../../../shared/portions.js';
import { getSettings } from './settings.js';

const num = (d) => Number(d);
export const catView = (c) => ({
  id: c.id,
  name: { ky: c.name_ky, ru: c.name_ru },
  sort_order: c.sort_order,
  is_active: c.is_active,
});
export const BCRYPT_ROUNDS = 10;
const PIN_ROLES = ['admin', 'owner'];

/** GET /menu — кардар үчүн */
export async function publicMenu() {
  const s = await getSettings();
  const shiftOpen = (await prisma.shift.count({ where: { closed_at: null } })) > 0;
  const categories = await prisma.category.findMany({
    where: { is_active: true },
    orderBy: [{ sort_order: 'asc' }, { id: 'asc' }],
  });
  const items = await prisma.menuItem.findMany({
    where: {
      is_archived: false,
      category_id: { in: categories.map((c) => c.id) },
      ...(s.hide_unavailable && { is_available: true }),
    },
    orderBy: { id: 'asc' },
  });
  return {
    cafe: {
      name: s.name,
      address: s.address,
      hours: s.hours,
      phone: s.phone,
      logo: s.logo,
      accepting_orders: s.accepting_orders,
      shift_open: shiftOpen,
      payment_qr_image: s.payment_qr_image,
      payment_qr_text: s.payment_qr_text,
    },
    categories: categories.map(catView),
    items,
  };
}

export async function tableByToken(token) {
  const t = await prisma.cafeTable.findUnique({ where: { qr_token: String(token).slice(0, 64) } });
  if (!t) throw new ApiError(404, 'table_not_found');
  return { number: t.number };
}

export async function adminData(user) {
  const [settings, categories, menu_items, tables, users] = await Promise.all([
    getSettings(),
    prisma.category.findMany({ orderBy: [{ sort_order: 'asc' }, { id: 'asc' }] }),
    prisma.menuItem.findMany({ orderBy: { id: 'asc' } }),
    prisma.cafeTable.findMany({ orderBy: { number: 'asc' } }),
    prisma.user.findMany({ orderBy: { id: 'asc' } }),
  ]);
  return {
    settings,
    categories: categories.map(catView),
    menu_items,
    tables,
    users: users.map(publicUser),
    me: publicUser(user),
  };
}

// ---- категориялар ----
export async function saveCategory(user, id, data) {
  return prisma.$transaction(async (tx) => {
    const fields = {
      name_ky: data.name_ky,
      name_ru: data.name_ru || data.name_ky,
      is_active: data.is_active,
    };
    if (id) {
      const c = await tx.category.findUnique({ where: { id } });
      if (!c) throw new ApiError(404, 'not_found');
      const updated = await tx.category.update({ where: { id }, data: fields });
      await audit(tx, user, 'category_update', 'category', id, catView(c), catView(updated));
      return catView(updated);
    }
    const max = await tx.category.aggregate({ _max: { sort_order: true } });
    const c = await tx.category.create({
      data: { ...fields, sort_order: (max._max.sort_order || 0) + 1 },
    });
    await audit(tx, user, 'category_create', 'category', c.id, null, catView(c));
    return catView(c);
  });
}

export async function reorderCategories(user, ids) {
  await prisma.$transaction([
    ...ids.map((id, idx) =>
      prisma.category.updateMany({ where: { id }, data: { sort_order: idx + 1 } }),
    ),
    prisma.auditLog.create({
      data: { user_id: user.id, action: 'category_reorder', entity: 'category', new_value: ids },
    }),
  ]);
}

export async function deleteCategory(user, id) {
  await prisma.$transaction(async (tx) => {
    const c = await tx.category.findUnique({ where: { id } });
    if (!c) throw new ApiError(404, 'not_found');
    if (await tx.menuItem.count({ where: { category_id: id, is_archived: false } }))
      throw new ApiError(409, 'category_not_empty');
    // Колдонулган категория отчеттор бузулбашы үчүн өчүрүлбөй, жашырылат
    const used =
      (await tx.menuItem.count({ where: { category_id: id } })) ||
      (await tx.orderItem.count({ where: { category_id: id } }));
    if (used) await tx.category.update({ where: { id }, data: { is_active: false } });
    else await tx.category.delete({ where: { id } });
    await audit(tx, user, 'category_delete', 'category', id, catView(c), null);
  });
}

// ---- позициялар ----
function checkImage(url) {
  if (url && !imageRefSchema.safeParse(url).success)
    throw new ApiError(400, 'validation', [{ path: 'image_url', message: 'image' }]);
}

export async function saveMenuItem(user, id, data) {
  checkImage(data.image_url);
  return prisma.$transaction(async (tx) => {
    if (!(await tx.category.findUnique({ where: { id: data.category_id } })))
      throw new ApiError(400, 'category_not_found');
    const fields = {
      category_id: data.category_id,
      name: data.name,
      name_ru: data.name_ru,
      description: data.description,
      description_ru: data.description_ru,
      price: dec(data.price),
      price_05: data.price_05 === null ? null : dec(data.price_05),
      price_07: data.price_07 === null ? null : dec(data.price_07),
      weight: data.weight,
      weight_ru: data.weight_ru,
      emoji: data.emoji,
      is_available: data.is_available,
      ...(data.image_url !== undefined && { image_url: data.image_url }),
    };
    if (id) {
      const it = await tx.menuItem.findUnique({ where: { id } });
      if (!it) throw new ApiError(404, 'not_found');
      // Баа өзгөрсө эски заказдар өзгөрбөйт (order_items'та баа көчүрүлгөн), журналга жазылат
      if (num(it.price) !== Number(data.price))
        await audit(
          tx,
          user,
          'price_change',
          'menu_item',
          it.name,
          num(it.price),
          Number(data.price),
        );
      for (const [k, portion] of [
        ['price_07', 0.7],
        ['price_05', 0.5],
      ]) {
        const was = portionPrice(it, portion);
        if (was !== data[k])
          await audit(
            tx,
            user,
            'price_change',
            'menu_item',
            withPortion(it.name, portion),
            was,
            data[k],
          );
      }
      const upd = await tx.menuItem.update({ where: { id }, data: fields });
      await audit(
        tx,
        user,
        'menu_item_update',
        'menu_item',
        upd.name,
        { name: it.name, category_id: it.category_id, is_available: it.is_available },
        { name: upd.name, category_id: upd.category_id, is_available: upd.is_available },
      );
      return upd;
    }
    const it = await tx.menuItem.create({ data: fields });
    await audit(tx, user, 'menu_item_create', 'menu_item', it.name, null, {
      price: Number(data.price),
    });
    return it;
  });
}

export async function setItemFlags(user, id, flags) {
  return prisma.$transaction(async (tx) => {
    const it = await tx.menuItem.findUnique({ where: { id } });
    if (!it) throw new ApiError(404, 'not_found');
    const data = {};
    for (const k of ['is_available', 'is_archived']) {
      if (typeof flags[k] === 'boolean' && flags[k] !== it[k]) {
        data[k] = flags[k];
        await audit(
          tx,
          user,
          k === 'is_archived' ? 'menu_item_archive' : 'menu_item_availability',
          'menu_item',
          it.name,
          it[k],
          flags[k],
        );
      }
    }
    return tx.menuItem.update({ where: { id }, data });
  });
}

// ---- столдор ----
const qrToken = () => crypto.randomBytes(6).toString('hex');

export async function addTable(user) {
  return prisma.$transaction(async (tx) => {
    const max = await tx.cafeTable.aggregate({ _max: { number: true } });
    const t = await tx.cafeTable.create({
      data: { number: (max._max.number || 0) + 1, qr_token: qrToken() },
    });
    await audit(tx, user, 'table_create', 'table', t.number);
    return t;
  });
}

export async function deleteTable(user, id) {
  const t = await prisma.cafeTable.findUnique({ where: { id } });
  if (!t) throw new ApiError(404, 'not_found');
  await prisma.$transaction([
    prisma.cafeTable.delete({ where: { id } }),
    prisma.auditLog.create({
      data: {
        user_id: user.id,
        action: 'table_delete',
        entity: 'table',
        entity_id: String(t.number),
      },
    }),
  ]);
}

export async function regenerateTableQr(user, id) {
  const t = await prisma.cafeTable.findUnique({ where: { id } });
  if (!t) throw new ApiError(404, 'not_found');
  const [upd] = await prisma.$transaction([
    prisma.cafeTable.update({ where: { id }, data: { qr_token: qrToken() } }),
    prisma.auditLog.create({
      data: {
        user_id: user.id,
        action: 'table_qr_regenerate',
        entity: 'table',
        entity_id: String(t.number),
      },
    }),
  ]);
  return upd;
}

// ---- кызматкерлер ----
export async function createUser(user, data) {
  if (data.role === 'owner' && user.role !== 'owner') throw new ApiError(403, 'forbidden');
  const login = data.login.toLowerCase();
  if (await prisma.user.findUnique({ where: { login } })) throw new ApiError(409, 'login_taken');
  const hash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  return prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { name: data.name, login, password_hash: hash, role: data.role },
    });
    await audit(tx, user, 'user_create', 'user', u.login, null, { role: u.role });
    return publicUser(u);
  });
}

export async function updateUser(user, id, patch) {
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u) throw new ApiError(404, 'not_found');
  if ((u.role === 'owner' || patch.role === 'owner') && user.role !== 'owner')
    throw new ApiError(403, 'forbidden');
  if (u.id === user.id && (patch.is_active === false || (patch.role && patch.role !== u.role)))
    throw new ApiError(409, 'cannot_block_self');
  if (patch.pin && !PIN_ROLES.includes(patch.role || u.role)) throw new ApiError(400, 'pin_role');
  const hash = patch.password ? await bcrypt.hash(patch.password, BCRYPT_ROUNDS) : null;
  const pinHash = patch.pin ? await bcrypt.hash(patch.pin, BCRYPT_ROUNDS) : null;
  return prisma.$transaction(async (tx) => {
    const data = {};
    if (patch.role && patch.role !== u.role) {
      data.role = patch.role;
      await audit(tx, user, 'user_role', 'user', u.login, u.role, patch.role);
    }
    if (typeof patch.is_active === 'boolean' && patch.is_active !== u.is_active) {
      data.is_active = patch.is_active;
      await audit(tx, user, patch.is_active ? 'user_unblock' : 'user_block', 'user', u.login);
    }
    if (patch.name) data.name = patch.name;
    if (hash) {
      data.password_hash = hash;
      await audit(tx, user, 'user_password', 'user', u.login);
    }
    if (patch.pin !== undefined) {
      data.pin_hash = pinHash;
      await audit(tx, user, 'user_pin', 'user', u.login);
    }
    return publicUser(await tx.user.update({ where: { id }, data }));
  });
}

// ---- жөндөөлөр ----
export async function saveSettings(user, patch) {
  return prisma.$transaction(async (tx) => {
    const cur = await getSettings(tx);
    const old = {};
    const next = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined && cur[k] !== v) {
        old[k] = /image|logo/.test(k) && String(cur[k] ?? '').length > 40 ? '[image]' : cur[k];
        next[k] = /image|logo/.test(k) && String(v ?? '').length > 40 ? '[image]' : v;
      }
    }
    const s = await tx.settings.update({ where: { id: 1 }, data: patch });
    if (Object.keys(next).length)
      await audit(tx, user, 'settings_update', 'settings', null, old, next);
    return s;
  });
}

export async function auditLog() {
  const rows = await prisma.auditLog.findMany({
    orderBy: { id: 'desc' },
    take: 1000,
    include: { user: { select: { name: true } } },
  });
  return rows.map((r) => ({ ...r, user: undefined, user_name: r.user?.name ?? '—' }));
}
