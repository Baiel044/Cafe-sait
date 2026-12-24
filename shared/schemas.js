// Кирүүчү маалыматтарды текшерүү (Zod). Бул схемалар 1-этапта Express серверинде да колдонулат.
import { z } from 'zod';

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s\-()]{9,20}$/, 'phone');

export const orderItemSchema = z.object({
  menu_item_id: z.number().int().positive(),
  portion: z
    .union([z.literal(1), z.literal(0.7), z.literal(0.5)])
    .optional()
    .default(1),
  quantity: z.number().int().min(1).max(99),
});

// Кардардын заказы. Стол номери жиберилсе да эске алынбайт, QR'дын токени гана
export const customerOrderSchema = z
  .object({
    type: z.enum(['dine_in', 'takeaway']),
    table_token: z.string().max(64).nullable().optional(),
    customer_name: z.string().trim().max(60).optional().default(''),
    customer_phone: z
      .union([phone, z.literal('')])
      .optional()
      .default(''),
    comment: z.string().trim().max(300).optional().default(''),
    payment_method: z.enum(['cash', 'card', 'qr']),
    items: z.array(orderItemSchema).min(1).max(50),
  })
  // «Кафеде» — столдун QR'ы менен гана: номерин үйдөн жазып заказ берүүгө болбойт
  .refine((o) => o.type !== 'dine_in' || o.table_token, {
    message: 'table',
    path: ['table_token'],
  })
  // Аты жана телефону «Алып кетүү» үчүн гана керек: кассир чалып ырастайт
  .refine((o) => o.type === 'dine_in' || o.customer_name.length >= 2, {
    message: 'name',
    path: ['customer_name'],
  })
  .refine((o) => o.type === 'dine_in' || o.customer_phone, {
    message: 'phone',
    path: ['customer_phone'],
  });

// Кассир түзгөн заказда кардардын аты/телефону милдеттүү эмес
export const cashierOrderSchema = z
  .object({
    type: z.enum(['dine_in', 'takeaway']),
    table_number: z.number().int().positive().nullable().optional(),
    customer_name: z.string().trim().max(60).optional().default(''),
    customer_phone: z
      .union([phone, z.literal('')])
      .optional()
      .default(''),
    comment: z.string().trim().max(300).optional().default(''),
    payment_method: z.enum(['cash', 'card', 'qr']).optional().default('cash'),
    items: z.array(orderItemSchema).min(1).max(50),
  })
  .refine((o) => o.type !== 'dine_in' || o.table_number, {
    message: 'table',
    path: ['table_number'],
  });

export const callSchema = z.object({
  table_token: z.string().min(1).max(64),
  kind: z.enum(['waiter', 'bill']),
});
export const telegramTargetSchema = z.object({ target: z.enum(['owner', 'staff']) });
export const telegramSchema = z.object({
  report_at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export const paySchema = z.object({
  method: z.enum(['cash', 'card', 'qr']),
  received_amount: z.number().nonnegative().max(10_000_000).optional(),
});

export const reasonSchema = z.object({ reason: z.string().trim().min(3, 'reason').max(300) });
export const pinSchema = z.string().regex(/^\d{4,8}$/, 'pin');
// pin — даяр же берилген заказды кассир жокко чыгарса, админдин PIN'и
export const cancelSchema = reasonSchema.extend({ pin: z.string().max(20).optional() });

export const loginSchema = z.object({
  login: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(100),
});

export const categorySchema = z.object({
  name_ky: z.string().trim().min(1).max(60),
  name_ru: z.string().trim().max(60).optional().default(''),
  is_active: z.boolean().optional().default(true),
});

export const menuItemSchema = z.object({
  category_id: z.number().int().positive(),
  name: z.string().trim().min(1).max(80),
  name_ru: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(300).optional().default(''),
  description_ru: z.string().trim().max(300).optional().default(''),
  price: z.number().positive().max(1_000_000),
  price_05: z.number().positive().max(1_000_000).nullable().optional().default(null),
  price_07: z.number().positive().max(1_000_000).nullable().optional().default(null),
  weight: z.string().trim().max(30).optional().default(''),
  weight_ru: z.string().trim().max(30).optional().default(''),
  image_url: z.string().max(3_000_000).nullable().optional(), // серверде imageRefSchema менен да текшерилет
  emoji: z.string().max(8).optional().default('🍽️'),
  is_available: z.boolean().optional().default(true),
});

export const userSchema = z.object({
  name: z.string().trim().min(2).max(60),
  login: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  password: z.string().min(6).max(100),
  role: z.enum(['cashier', 'cook', 'admin', 'owner']),
});

export const shiftOpenSchema = z.object({ opening_cash: z.number().nonnegative().max(10_000_000) });
export const shiftCloseSchema = z.object({
  closing_cash: z.number().nonnegative().max(10_000_000),
});

// Сүрөт: серверге жүктөлгөн файл (/uploads/...), сайттын өз сүрөтү (dishes/...), https шилтеме же (демодо) data:image
const imageRef = z
  .string()
  .max(3_000_000)
  .regex(
    /^(\/uploads\/[\w.-]+|dishes\/[\w.-]+|https:\/\/\S+|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/,
    'image',
  );

export const settingsSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    address: z.string().trim().max(200),
    hours: z.string().trim().max(80),
    phone: z.string().trim().max(40),
    logo: z.union([z.string().max(8), imageRef]),
    accepting_orders: z.boolean(),
    hide_unavailable: z.boolean(),
    kitchen_alert_minutes: z.number().int().min(1).max(240),
    day_start_hour: z.number().int().min(0).max(12),
    payment_qr_image: imageRef.nullable(),
    payment_qr_text: z.string().trim().max(300),
  })
  .partial();

export const itemFlagsSchema = z.object({
  is_available: z.boolean().optional(),
  is_archived: z.boolean().optional(),
});
export const reorderSchema = z.object({ ids: z.array(z.number().int().positive()).max(200) });
export const statusSchema = z.object({
  status: z.enum(['accepted', 'cooking', 'ready', 'served']),
});
export const userPatchSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  role: z.enum(['cashier', 'cook', 'admin', 'owner']).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
  pin: pinSchema.nullable().optional(), // null — PIN'ди өчүрүү
});
export const imageRefSchema = imageRef;
