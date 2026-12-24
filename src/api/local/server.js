// «Сервер» браузердин ичинде: REST API'дин ар бир endpoint'ине бир метод туура келет.
// 1-этапта бул класстын ордуна Express + PostgreSQL келет, ал эми Vue коду өзгөрбөйт.
import * as S from '../../../shared/schemas.js';
import * as R from './reports.js';
import { createInitialDb, migrateDb, DEMO_PIN } from './seed.js';
import { hashPassword, verifyPassword, randomToken } from './hash.js';
import { mul, sum, sub, round2 } from '../../utils/money.js';
import { portionPrice, withPortion } from '../../../shared/portions.js';
import { isOpenAt } from '../../../shared/hours.js';
import { dayKey, periodRange, startOfDayTs, addDays, HOUR, DAY } from '../../utils/time.js';

export class ApiError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TOKEN_TTL = 12 * HOUR; // JWT 12 саат
const STAFF = ['cashier', 'cook', 'admin', 'owner'];
// Заказдын жолу: кабыл алынды → даярдалууда → даяр → берилди → төлөндү (төлөм акырында)
const ORDER_FLOW = ['accepted', 'cooking', 'ready', 'served', 'paid'];
const UNPAID = ['pending', 'accepted', 'cooking', 'ready', 'served'];

function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new ApiError(400, 'validation', r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  return r.data;
}

const clone = (x) => JSON.parse(JSON.stringify(x));

export class LocalServer {
  constructor({ store, bus, now = () => Date.now() }) {
    this.store = store;
    this.bus = bus;
    this.now = now;
    this.ready = this.#init();
    this.rate = new Map();
  }

  async #init() {
    const db = this.store.load();
    if (!db) return this.store.save(await createInitialDb(this.now()));
    if (!migrateDb(db)) return;
    // Мурунку версиядан калган демодо админдин PIN'и жок
    for (const u of db.users) if (u.role === 'admin' && !u.pin_hash) u.pin_hash = await hashPassword(DEMO_PIN);
    this.store.save(db);
  }

  async reset() {
    this.store.save(await createInitialDb(this.now()));
    this.bus.emit('menu:updated', {});
    this.bus.emit('db:reset', {});
  }

  // ---- ички жардамчылар ----
  #db() {
    const db = this.store.load();
    if (!db) throw new ApiError(503, 'not_ready');
    return db;
  }

  #tx(fn) {
    const db = this.#db();
    const res = fn(db);
    this.store.save(db);
    return res;
  }

  #nextId(db, table) {
    db.seq[table] = (db.seq[table] || 0) + 1;
    return db.seq[table];
  }

  #audit(db, user, action, entity, entity_id, old_value = null, new_value = null) {
    db.audit_log.push({
      id: this.#nextId(db, 'audit_log'),
      user_id: user?.id ?? null,
      user_name: user?.name ?? '—',
      action,
      entity,
      entity_id,
      old_value,
      new_value,
      created_at: this.now(),
    });
  }

  #rateLimit(key, max, windowMs) {
    const t = this.now();
    const hits = (this.rate.get(key) || []).filter((x) => x > t - windowMs);
    if (hits.length >= max) throw new ApiError(429, 'too_many_requests');
    hits.push(t);
    this.rate.set(key, hits);
  }

  #auth(db, token, roles = STAFF) {
    if (!token) throw new ApiError(401, 'unauthorized');
    let payload;
    try {
      payload = JSON.parse(atob(token.split('.')[1]));
    } catch {
      throw new ApiError(401, 'unauthorized');
    }
    if (payload.exp < this.now()) throw new ApiError(401, 'token_expired');
    const user = db.users.find((u) => u.id === payload.sub);
    if (!user || !user.is_active) throw new ApiError(401, 'unauthorized');
    // Ээси бардык бөлүмдөрдү көрө алат
    if (!roles.includes(user.role) && user.role !== 'owner') throw new ApiError(403, 'forbidden');
    return user;
  }

  #publicUser(u) {
    return { id: u.id, name: u.name, login: u.login, role: u.role, is_active: u.is_active, has_pin: !!u.pin_hash, created_at: u.created_at };
  }

  #order(db, id) {
    const o = db.orders.find((x) => x.id === id);
    if (!o) throw new ApiError(404, 'order_not_found');
    return o;
  }

  #openShift(db, cashierId) {
    return db.shifts.find((s) => s.cashier_id === cashierId && !s.closed_at) || null;
  }

  #setStatus(o, status) {
    o.status = status;
    o.updated_at = this.now();
    o.status_history.push({ status, at: o.updated_at });
  }

  #kitchenView(o) {
    // Кухня экранында баалар жана суммалар көрсөтүлбөйт
    return {
      id: o.id,
      order_number: o.order_number,
      type: o.type,
      table_number: o.table_number,
      comment: o.comment,
      status: o.status,
      created_at: o.created_at,
      paid_at: o.paid_at,
      updated_at: o.updated_at,
      items: o.items.map((i) => ({ item_name: i.item_name, item_name_ru: i.item_name_ru, quantity: i.quantity, category_id: i.category_id })),
    };
  }

  #statusView(o) {
    return {
      id: o.id,
      order_number: o.order_number,
      status: o.status,
      type: o.type,
      table_number: o.table_number,
      total_amount: o.total_amount,
      payment_method: o.payment_method,
      paid_at: o.paid_at ?? null,
      payment_claimed_at: o.payment_claimed_at ?? null,
      created_at: o.created_at,
      status_history: o.status_history,
      items: o.items.map((i) => ({ item_name: i.item_name, item_name_ru: i.item_name_ru, quantity: i.quantity, line_total: i.line_total })),
    };
  }

  #emitStatus(o) {
    this.bus.emit('order:status', { id: o.id, order_number: o.order_number, status: o.status });
  }

  // ================= AUTH =================
  /** POST /auth/login */
  async login(body) {
    await this.ready;
    const { login, password } = parse(S.loginSchema, body);
    this.#rateLimit('login:' + login, 10, 60_000);
    const db = this.#db();
    const user = db.users.find((u) => u.login === login.toLowerCase());
    if (!user || !(await verifyPassword(password, user.password_hash))) throw new ApiError(401, 'invalid_credentials');
    if (!user.is_active) throw new ApiError(403, 'user_blocked');
    const payload = { sub: user.id, role: user.role, exp: this.now() + TOKEN_TTL };
    const token = `demo.${btoa(JSON.stringify(payload))}.${randomToken(8)}`;
    return { token, user: this.#publicUser(user), expires_at: payload.exp };
  }

  async me(token) {
    await this.ready;
    return this.#publicUser(this.#auth(this.#db(), token));
  }

  // ================= MENU (кардар) =================
  /** GET /menu */
  async getMenu() {
    await this.ready;
    const db = this.#db();
    const s = db.settings;
    const categories = db.categories.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order);
    const catIds = new Set(categories.map((c) => c.id));
    const items = db.menu_items.filter(
      (i) => !i.is_archived && catIds.has(i.category_id) && (i.is_available || !s.hide_unavailable),
    );
    return {
      cafe: {
        name: s.name,
        address: s.address,
        hours: s.hours,
        phone: s.phone,
        logo: s.logo,
        accepting_orders: s.accepting_orders,
        shift_open: db.shifts.some((x) => !x.closed_at),
        payment_qr_image: s.payment_qr_image,
        payment_qr_text: s.payment_qr_text,
      },
      categories: clone(categories),
      items: clone(items),
    };
  }

  /** GET /tables/by-token/:token — стол QR-коду */
  async getTableByToken(token) {
    await this.ready;
    const t = this.#db().tables.find((x) => x.qr_token === token);
    if (!t) throw new ApiError(404, 'table_not_found');
    return { number: t.number };
  }

  // ================= ORDERS =================
  /** POST /orders — баа серверде кайра эсептелет */
  async createOrder(body, token = null) {
    await this.ready;
    let staff = null;
    if (token) staff = this.#auth(this.#db(), token, ['cashier']);
    const data = parse(staff ? S.cashierOrderSchema : S.customerOrderSchema, body);
    if (!staff) this.#rateLimit('order:' + (data.type === 'dine_in' ? data.table_token : data.customer_phone), 5, 10 * 60_000);

    const order = this.#tx((db) => {
      if (!staff) {
        if (!db.settings.accepting_orders) throw new ApiError(409, 'not_accepting_orders');
        if (!isOpenAt(db.settings.hours, this.now())) throw new ApiError(409, 'cafe_closed');
      }
      // Смена ачык болбосо заказды алып, акчасын ала турган киши жок
      if (staff?.role === 'cashier') {
        if (!this.#openShift(db, staff.id)) throw new ApiError(409, 'shift_not_open');
      } else if (!db.shifts.some((s) => !s.closed_at)) throw new ApiError(409, staff ? 'shift_not_open' : 'no_open_shift');
      let tableNumber = null;
      if (data.type === 'dine_in') {
        if (!staff) {
          const t = db.tables.find((x) => x.qr_token === data.table_token);
          if (!t) throw new ApiError(400, 'table_not_found');
          tableNumber = t.number;
        } else {
          if (!db.tables.some((t) => t.number === data.table_number)) throw new ApiError(400, 'table_not_found');
          tableNumber = data.table_number;
        }
      }
      // бир тамактын бир эле порциясы эки жолу келсе — бириктиребиз
      const qty = new Map();
      for (const it of data.items) {
        const key = `${it.menu_item_id}:${it.portion}`;
        const line = qty.get(key) || { menuItemId: it.menu_item_id, portion: it.portion, quantity: 0 };
        line.quantity += it.quantity;
        qty.set(key, line);
      }
      const items = [];
      let lineId = 1;
      for (const { menuItemId, portion, quantity } of qty.values()) {
        const mi = db.menu_items.find((m) => m.id === menuItemId);
        if (!mi || mi.is_archived) throw new ApiError(400, 'item_not_found', { menu_item_id: menuItemId });
        if (!mi.is_available) throw new ApiError(409, 'item_unavailable', { name: mi.name });
        const price = portionPrice(mi, portion);
        if (price === null) throw new ApiError(409, 'portion_unavailable', { name: mi.name });
        items.push({
          id: lineId++,
          menu_item_id: mi.id,
          category_id: mi.category_id,
          portion,
          item_name_ru: withPortion(mi.name_ru || '', portion),
          item_name: withPortion(mi.name, portion), // аты жана баасы көчүрүлүп сакталат
          unit_price: price,
          quantity,
          line_total: mul(price, quantity),
        });
      }
      // Сайттан «Алып кетүү»: кассир ырастамайынча кухняга кетпейт
      const status = !staff && data.type === 'takeaway' ? 'pending' : 'accepted';
      const now = this.now();
      const dk = dayKey(now, db.settings.day_start_hour);
      if (db.seq.order_day !== dk) {
        db.seq.order_day = dk;
        db.seq.order_number = 0;
      }
      db.seq.order_number += 1;
      const o = {
        id: crypto.randomUUID ? crypto.randomUUID() : randomToken(16),
        order_number: String(db.seq.order_number).padStart(3, '0'),
        type: data.type,
        table_number: tableNumber,
        customer_name: data.customer_name || '',
        customer_phone: data.customer_phone || '',
        comment: data.comment || '',
        payment_method: data.payment_method,
        status,
        total_amount: sum(items.map((i) => i.line_total)),
        items,
        source: staff ? 'cashier' : 'site',
        created_by: staff?.id ?? null,
        created_at: now,
        updated_at: now,
        status_history: [{ status, at: now }],
      };
      db.orders.push(o);
      return o;
    });
    this.bus.emit('order:new', { id: order.id, order_number: order.order_number, status: order.status });
    return this.#statusView(order);
  }

  /** GET /orders/:id/status */
  async getOrderStatus(id) {
    await this.ready;
    return this.#statusView(this.#order(this.#db(), id));
  }

  /** GET /orders?status=&date= */
  async listOrders(token, { status, date, from, to } = {}) {
    await this.ready;
    const db = this.#db();
    const user = this.#auth(db, token, ['cashier', 'cook', 'admin']);
    let list = db.orders;
    if (status) {
      const st = new Set(String(status).split(','));
      list = list.filter((o) => st.has(o.status));
    }
    if (date) list = list.filter((o) => dayKey(o.created_at, db.settings.day_start_hour) === date);
    if (from) list = list.filter((o) => o.created_at >= from);
    if (to) list = list.filter((o) => o.created_at <= to);
    list = [...list].sort((a, b) => a.created_at - b.created_at);
    // Кассир ырастай элек заказ кухняга көрүнбөйт
    if (user.role === 'cook') return list.filter((o) => o.status !== 'pending').map((o) => this.#kitchenView(o));
    return clone(list);
  }

  /** POST /orders/:id/claim — кардар QR менен которгонун билдирет, кассир текшерип ырастайт */
  async claimPayment(id) {
    await this.ready;
    let isNew = false;
    const o = this.#tx((db) => {
      const o = this.#order(db, id);
      if (o.paid_at || !UNPAID.includes(o.status)) throw new ApiError(409, 'order_not_payable');
      if (!o.payment_claimed_at) {
        isNew = true;
        o.payment_claimed_at = this.now();
        o.payment_method = 'qr';
      }
      return clone(o);
    });
    if (isNew) this.bus.emit('order:claim', { id: o.id, order_number: o.order_number });
    return this.#statusView(o);
  }

  /**
   * POST /orders/:id/pay — төлөм жана чек. Берилген заказ жабылат; алдын ала төлөнгөнү кухнядагы
   * жолун улантып, берилгенде өзү жабылат; ырасталбаганы төлөм менен кошо ырасталат.
   */
  async payOrder(token, id, body) {
    await this.ready;
    const { method, received_amount } = parse(S.paySchema, body);
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['cashier']);
      const shift = this.#openShift(db, user.id);
      if (!shift) throw new ApiError(409, 'shift_not_open');
      const o = this.#order(db, id);
      if (o.paid_at || !UNPAID.includes(o.status)) throw new ApiError(409, 'order_not_payable');
      let received = o.total_amount;
      let change = 0;
      if (method === 'cash') {
        received = received_amount ?? o.total_amount;
        if (received < o.total_amount) throw new ApiError(400, 'insufficient_cash');
        change = sub(received, o.total_amount);
      }
      const now = this.now();
      const payment = {
        id: this.#nextId(db, 'payments'),
        order_id: o.id,
        method,
        amount: o.total_amount,
        received_amount: round2(received),
        change_amount: change,
        cashier_id: user.id,
        shift_id: shift.id,
        paid_at: now,
      };
      db.payments.push(payment);
      const receipt = {
        id: this.#nextId(db, 'receipts'),
        order_id: o.id,
        payment_id: payment.id,
        receipt_number: String(db.seq.receipts).padStart(6, '0'),
        printed_at: null,
      };
      db.receipts.push(receipt);
      o.payment_method = method;
      o.paid_at = now;
      o.receipt_number = receipt.receipt_number;
      const next = { served: 'paid', pending: 'accepted' }[o.status];
      if (next) this.#setStatus(o, next);
      else o.updated_at = now;
      return { order: clone(o), payment, receipt };
    });
    this.bus.emit('order:paid', { id: res.order.id, order_number: res.order.order_number });
    this.#emitStatus(res.order);
    return res;
  }

  /** Админдин же ээсинин PIN'и. Бир кассир 10 мүнөттө 5 жолу гана жаңылыша алат */
  async #approverByPin(user, order, pin) {
    if (!pin) throw new ApiError(403, 'admin_pin_required');
    this.#rateLimit('pin:' + user.id, 5, 10 * 60_000);
    for (const a of this.#db().users) {
      if (!['admin', 'owner'].includes(a.role) || !a.is_active || !a.pin_hash) continue;
      if (await verifyPassword(pin, a.pin_hash)) {
        this.rate.delete('pin:' + user.id);
        return a;
      }
    }
    this.#tx((db) => this.#audit(db, user, 'pin_failed', 'order', order.order_number));
    throw new ApiError(403, 'invalid_pin');
  }

  /**
   * POST /orders/:id/cancel — төлөнө элек заказ, себеби милдеттүү.
   * Тамак даяр же берилген болсо, кассирге админдин PIN'и керек.
   */
  async cancelOrder(token, id, body) {
    await this.ready;
    const { reason, pin } = parse(S.cancelSchema, body);
    const check = (db) => {
      const user = this.#auth(db, token, ['cashier', 'admin']);
      const o = this.#order(db, id);
      if (o.paid_at || !UNPAID.includes(o.status)) throw new ApiError(409, 'only_unpaid_can_be_cancelled');
      return { user, o, needsPin: user.role === 'cashier' && ['ready', 'served'].includes(o.status) };
    };
    const cur = check(this.#db());
    const approver = cur.needsPin ? await this.#approverByPin(cur.user, cur.o, pin) : null;
    const o = this.#tx((db) => {
      const { user, o, needsPin } = check(db);
      if (needsPin && !approver) throw new ApiError(403, 'admin_pin_required');
      const status = o.status;
      o.cancel_reason = reason;
      o.cancelled_by = user.id;
      o.cancelled_at = this.now();
      o.cancel_shift_id = this.#openShift(db, user.id)?.id ?? null;
      this.#setStatus(o, 'cancelled');
      this.#audit(db, user, 'order_cancel', 'order', o.order_number, null, {
        reason,
        amount: o.total_amount,
        status,
        ...(approver && { approved_by: approver.name }),
      });
      return clone(o);
    });
    this.#emitStatus(o);
    return o;
  }

  /** POST /orders/:id/refund — ээсинин же админдин уруксаты менен */
  async refundOrder(token, id, body) {
    await this.ready;
    const { reason } = parse(S.reasonSchema, body);
    const o = this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const o = this.#order(db, id);
      const payment = db.payments.find((p) => p.order_id === o.id);
      // Алдын ала төлөнгөн, бирок бериле элек заказдын акчасы да кайтарылат
      if (!payment || ![...UNPAID, 'paid'].includes(o.status)) throw new ApiError(409, 'order_not_refundable');
      const openShift = db.shifts.filter((s) => !s.closed_at).sort((a, b) => b.opened_at - a.opened_at)[0];
      db.refunds.push({
        id: this.#nextId(db, 'refunds'),
        order_id: o.id,
        order_number: o.order_number,
        amount: o.total_amount,
        method: payment?.method ?? 'cash',
        reason,
        approved_by: user.id,
        approved_by_name: user.name,
        shift_id: openShift?.id ?? null,
        created_at: this.now(),
      });
      this.#setStatus(o, 'refunded');
      this.#audit(db, user, 'order_refund', 'order', o.order_number, null, { reason, amount: o.total_amount });
      return clone(o);
    });
    this.#emitStatus(o);
    return o;
  }

  /** PATCH /orders/:id/status — ашпозчу: «Даярдалууда»/«Даяр»; кассир: «Берилди» (андан кийин төлөм) */
  async setOrderStatus(token, id, status) {
    await this.ready;
    const o = this.#tx((db) => {
      const user = this.#auth(db, token, ['cook', 'cashier']);
      const o = this.#order(db, id);
      const allowed = {
        cook: { accepted: ['cooking', 'ready'], cooking: ['ready'] },
        cashier: { pending: ['accepted'], ready: ['served'] },
      };
      const roleRules = user.role === 'owner' ? { ...allowed.cook, ...allowed.cashier } : allowed[user.role];
      if (!roleRules?.[o.status]?.includes(status)) throw new ApiError(409, 'invalid_status_transition');
      this.#setStatus(o, status);
      // Алдын ала төлөнгөн заказ берилгенде жабылат
      if (status === 'served' && o.paid_at) this.#setStatus(o, 'paid');
      return user.role === 'cook' ? this.#kitchenView(o) : clone(o);
    });
    this.#emitStatus(o);
    return o;
  }

  /** GET /receipts/:id (заказдын id'си боюнча) */
  async getReceipt(token, orderId) {
    await this.ready;
    return this.#tx((db) => {
      this.#auth(db, token, ['cashier', 'admin']);
      const o = this.#order(db, orderId);
      const receipt = db.receipts.find((r) => r.order_id === o.id);
      if (!receipt) throw new ApiError(404, 'receipt_not_found');
      const payment = db.payments.find((p) => p.id === receipt.payment_id);
      const cashier = db.users.find((u) => u.id === payment.cashier_id);
      if (!receipt.printed_at) receipt.printed_at = this.now();
      return {
        cafe: { name: db.settings.name, address: db.settings.address, phone: db.settings.phone },
        receipt: clone(receipt),
        payment: clone(payment),
        order: clone(o),
        cashier: cashier?.name ?? '—',
      };
    });
  }

  // ================= ЧАКЫРУУЛАР =================
  #tableByToken(db, token) {
    const t = db.tables.find((x) => x.qr_token === token);
    if (!t) throw new ApiError(404, 'table_not_found');
    return t.number;
  }

  // Унутулуп калган чакыруу эртеси көрүнбөсүн
  #activeCalls(db) {
    return db.table_calls.filter((c) => !c.done_at && c.created_at > this.now() - 2 * HOUR);
  }

  /** POST /calls — столдогу кардар официантты чакырат же эсеп сурайт */
  async createCall(body) {
    await this.ready;
    const { table_token, kind } = parse(S.callSchema, body);
    this.#rateLimit('call:' + table_token, 20, 10 * 60_000);
    let isNew = false;
    const c = this.#tx((db) => {
      const number = this.#tableByToken(db, table_token);
      if (!db.shifts.some((s) => !s.closed_at)) throw new ApiError(409, 'no_open_shift');
      const old = this.#activeCalls(db).find((x) => x.table_number === number && x.kind === kind);
      if (old) return clone(old);
      isNew = true;
      const c = { id: this.#nextId(db, 'table_calls'), table_number: number, kind, created_at: this.now(), done_at: null };
      db.table_calls.push(c);
      return clone(c);
    });
    if (isNew) this.bus.emit('table:call', { id: c.id, table_number: c.table_number, kind });
    return { id: c.id, kind, created_at: c.created_at };
  }

  async tableCalls(token) {
    await this.ready;
    const db = this.#db();
    const number = this.#tableByToken(db, token);
    return this.#activeCalls(db)
      .filter((c) => c.table_number === number)
      .map((c) => ({ id: c.id, kind: c.kind, created_at: c.created_at }));
  }

  async listCalls(token) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['cashier']);
    return clone(this.#activeCalls(db));
  }

  async finishCall(token, id) {
    await this.ready;
    this.#tx((db) => {
      const user = this.#auth(db, token, ['cashier']);
      const c = db.table_calls.find((x) => x.id === id);
      if (!c) throw new ApiError(404, 'not_found');
      c.done_at ??= this.now();
      c.done_by ??= user.id;
    });
    this.bus.emit('table:call_done', { id });
  }

  // ================= SHIFTS =================
  async currentShift(token) {
    await this.ready;
    const db = this.#db();
    const user = this.#auth(db, token, ['cashier']);
    const shift = this.#openShift(db, user.id);
    return shift ? { ...clone(shift), totals: R.shiftTotals(db, shift) } : null;
  }

  /** POST /shifts/open */
  async openShift(token, body) {
    await this.ready;
    const { opening_cash } = parse(S.shiftOpenSchema, body);
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['cashier']);
      if (this.#openShift(db, user.id)) throw new ApiError(409, 'shift_already_open');
      const shift = {
        id: this.#nextId(db, 'shifts'),
        cashier_id: user.id,
        cashier_name: user.name,
        opened_at: this.now(),
        closed_at: null,
        opening_cash: round2(opening_cash),
        closing_cash: null,
        total_cash: 0,
        total_card: 0,
        total_qr: 0,
      };
      db.shifts.push(shift);
      this.#audit(db, user, 'shift_open', 'shift', shift.id, null, { opening_cash });
      return { ...clone(shift), totals: R.shiftTotals(db, shift) };
    });
    this.#menuChanged(); // кардар сайты заказды ачат
    return res;
  }

  /** POST /shifts/close — Z-отчет */
  async closeShift(token, body) {
    await this.ready;
    const { closing_cash } = parse(S.shiftCloseSchema, body);
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['cashier']);
      const shift = this.#openShift(db, user.id);
      if (!shift) throw new ApiError(409, 'shift_not_open');
      const t = R.shiftTotals(db, shift);
      shift.closed_at = this.now();
      shift.closing_cash = round2(closing_cash);
      shift.total_cash = t.total_cash;
      shift.total_card = t.total_card;
      shift.total_qr = t.total_qr;
      shift.z_report = { ...t, closing_cash: shift.closing_cash, difference: sub(shift.closing_cash, t.expected_cash) };
      this.#audit(db, user, 'shift_close', 'shift', shift.id, null, { closing_cash, expected: t.expected_cash });
      return clone(shift);
    });
    this.#menuChanged();
    return res;
  }

  async listShifts(token) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['owner']);
    return clone(db.shifts)
      .map((s) => (s.closed_at ? s : { ...s, totals: R.shiftTotals(db, s) }))
      .sort((a, b) => b.opened_at - a.opened_at);
  }

  // ================= ADMIN =================
  async adminData(token) {
    await this.ready;
    const db = this.#db();
    const user = this.#auth(db, token, ['admin']);
    return {
      settings: clone(db.settings),
      categories: clone(db.categories).sort((a, b) => a.sort_order - b.sort_order),
      menu_items: clone(db.menu_items),
      tables: clone(db.tables).sort((a, b) => a.number - b.number),
      users: db.users.map((u) => this.#publicUser(u)),
      me: this.#publicUser(user),
    };
  }

  #menuChanged() {
    this.bus.emit('menu:updated', {});
  }

  async saveCategory(token, id, body) {
    await this.ready;
    const data = parse(S.categorySchema, body);
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const name = { ky: data.name_ky, ru: data.name_ru || data.name_ky };
      if (id) {
        const c = db.categories.find((x) => x.id === id);
        if (!c) throw new ApiError(404, 'not_found');
        this.#audit(db, user, 'category_update', 'category', id, { name: c.name, is_active: c.is_active }, { name, is_active: data.is_active });
        Object.assign(c, { name, is_active: data.is_active });
        return clone(c);
      }
      const c = {
        id: this.#nextId(db, 'categories'),
        name,
        sort_order: Math.max(0, ...db.categories.map((x) => x.sort_order)) + 1,
        is_active: data.is_active,
      };
      db.categories.push(c);
      this.#audit(db, user, 'category_create', 'category', c.id, null, { name });
      return clone(c);
    });
    this.#menuChanged();
    return res;
  }

  async reorderCategories(token, orderedIds) {
    await this.ready;
    this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      orderedIds.forEach((cid, idx) => {
        const c = db.categories.find((x) => x.id === cid);
        if (c) c.sort_order = idx + 1;
      });
      this.#audit(db, user, 'category_reorder', 'category', null, null, orderedIds);
    });
    this.#menuChanged();
  }

  async deleteCategory(token, id) {
    await this.ready;
    this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      if (db.menu_items.some((i) => i.category_id === id && !i.is_archived)) throw new ApiError(409, 'category_not_empty');
      const c = db.categories.find((x) => x.id === id);
      if (!c) throw new ApiError(404, 'not_found');
      const used = db.menu_items.some((i) => i.category_id === id);
      // Отчеттор бузулбашы үчүн колдонулган категория өчүрүлбөй, жашырылат
      if (used) c.is_active = false;
      else db.categories = db.categories.filter((x) => x.id !== id);
      this.#audit(db, user, 'category_delete', 'category', id, { name: c.name }, null);
    });
    this.#menuChanged();
  }

  async saveMenuItem(token, id, body) {
    await this.ready;
    const data = parse(S.menuItemSchema, body);
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      if (!db.categories.some((c) => c.id === data.category_id)) throw new ApiError(400, 'category_not_found');
      if (id) {
        const it = db.menu_items.find((x) => x.id === id);
        if (!it) throw new ApiError(404, 'not_found');
        if (it.price !== data.price) {
          this.#audit(db, user, 'price_change', 'menu_item', it.name, it.price, data.price);
        }
        for (const [k, portion] of [['price_07', 0.7], ['price_05', 0.5]]) {
          const was = portionPrice(it, portion);
          if (was !== data[k]) this.#audit(db, user, 'price_change', 'menu_item', withPortion(it.name, portion), was, data[k]);
        }
        const before = { name: it.name, category_id: it.category_id, is_available: it.is_available };
        Object.assign(it, { ...data, image_url: data.image_url ?? it.image_url });
        this.#audit(db, user, 'menu_item_update', 'menu_item', it.name, before, {
          name: it.name,
          category_id: it.category_id,
          is_available: it.is_available,
        });
        return clone(it);
      }
      const it = { id: this.#nextId(db, 'menu_items'), ...data, image_url: data.image_url ?? null, is_archived: false };
      db.menu_items.push(it);
      this.#audit(db, user, 'menu_item_create', 'menu_item', it.name, null, { price: it.price });
      return clone(it);
    });
    this.#menuChanged();
    return res;
  }

  async setItemFlags(token, id, flags) {
    await this.ready;
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const it = db.menu_items.find((x) => x.id === id);
      if (!it) throw new ApiError(404, 'not_found');
      for (const k of ['is_available', 'is_archived']) {
        if (typeof flags[k] === 'boolean' && flags[k] !== it[k]) {
          this.#audit(db, user, k === 'is_archived' ? 'menu_item_archive' : 'menu_item_availability', 'menu_item', it.name, it[k], flags[k]);
          it[k] = flags[k];
        }
      }
      return clone(it);
    });
    this.#menuChanged();
    return res;
  }

  async addTable(token) {
    await this.ready;
    return this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const t = {
        id: this.#nextId(db, 'tables'),
        number: Math.max(0, ...db.tables.map((x) => x.number)) + 1,
        qr_token: randomToken(6),
      };
      db.tables.push(t);
      this.#audit(db, user, 'table_create', 'table', t.number);
      return clone(t);
    });
  }

  async deleteTable(token, id) {
    await this.ready;
    this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const t = db.tables.find((x) => x.id === id);
      if (!t) throw new ApiError(404, 'not_found');
      db.tables = db.tables.filter((x) => x.id !== id);
      this.#audit(db, user, 'table_delete', 'table', t.number);
    });
  }

  async regenerateTableQr(token, id) {
    await this.ready;
    return this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const t = db.tables.find((x) => x.id === id);
      if (!t) throw new ApiError(404, 'not_found');
      t.qr_token = randomToken(6);
      this.#audit(db, user, 'table_qr_regenerate', 'table', t.number);
      return clone(t);
    });
  }

  async createUser(token, body) {
    await this.ready;
    const data = parse(S.userSchema, body);
    const hash = await hashPassword(data.password);
    return this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      if (data.role === 'owner' && user.role !== 'owner') throw new ApiError(403, 'forbidden');
      const login = data.login.toLowerCase();
      if (db.users.some((u) => u.login === login)) throw new ApiError(409, 'login_taken');
      const u = {
        id: this.#nextId(db, 'users'),
        name: data.name,
        login,
        password_hash: hash,
        role: data.role,
        is_active: true,
        created_at: this.now(),
      };
      db.users.push(u);
      this.#audit(db, user, 'user_create', 'user', u.login, null, { role: u.role });
      return this.#publicUser(u);
    });
  }

  async updateUser(token, id, patch) {
    await this.ready;
    const newHash = patch.password ? await hashPassword(parse(S.userSchema.shape.password, patch.password)) : null;
    const newPin = patch.pin ? await hashPassword(parse(S.pinSchema, patch.pin)) : null;
    return this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const u = db.users.find((x) => x.id === id);
      if (!u) throw new ApiError(404, 'not_found');
      if ((u.role === 'owner' || patch.role === 'owner') && user.role !== 'owner') throw new ApiError(403, 'forbidden');
      if (patch.pin && !['admin', 'owner'].includes(patch.role || u.role)) throw new ApiError(400, 'pin_role');
      if (u.id === user.id && patch.is_active === false) throw new ApiError(409, 'cannot_block_self');
      if (patch.role && S.userSchema.shape.role.safeParse(patch.role).success && patch.role !== u.role) {
        this.#audit(db, user, 'user_role', 'user', u.login, u.role, patch.role);
        u.role = patch.role;
      }
      if (typeof patch.is_active === 'boolean' && patch.is_active !== u.is_active) {
        this.#audit(db, user, patch.is_active ? 'user_unblock' : 'user_block', 'user', u.login);
        u.is_active = patch.is_active;
      }
      if (patch.name) u.name = String(patch.name).slice(0, 60);
      if (newHash) {
        u.password_hash = newHash;
        this.#audit(db, user, 'user_password', 'user', u.login);
      }
      if (patch.pin !== undefined) {
        u.pin_hash = newPin;
        this.#audit(db, user, 'user_pin', 'user', u.login);
      }
      return this.#publicUser(u);
    });
  }

  async saveSettings(token, patch) {
    await this.ready;
    const allowed = [
      'name', 'address', 'hours', 'phone', 'logo', 'accepting_orders', 'hide_unavailable',
      'kitchen_alert_minutes', 'day_start_hour', 'payment_qr_image', 'payment_qr_text',
    ];
    const res = this.#tx((db) => {
      const user = this.#auth(db, token, ['admin']);
      const old = {};
      const next = {};
      for (const k of allowed) {
        if (k in patch && patch[k] !== db.settings[k]) {
          let v = patch[k];
          if (k === 'kitchen_alert_minutes') v = Math.min(240, Math.max(1, Number(v) || 15));
          if (k === 'day_start_hour') v = Math.min(12, Math.max(0, Number(v) || 0));
          if (['accepting_orders', 'hide_unavailable'].includes(k)) v = Boolean(v);
          old[k] = k.endsWith('image') ? '[image]' : db.settings[k];
          next[k] = k.endsWith('image') ? '[image]' : v;
          db.settings[k] = v;
        }
      }
      if (Object.keys(next).length) this.#audit(db, user, 'settings_update', 'settings', null, old, next);
      return clone(db.settings);
    });
    this.#menuChanged();
    return res;
  }

  async auditLog(token) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['admin']);
    return clone(db.audit_log).sort((a, b) => b.created_at - a.created_at);
  }

  async settings(token) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token);
    return clone(db.settings);
  }

  // ================= REPORTS (ээси) =================
  /** GET /reports/summary?period=day|week|month */
  async reportSummary(token, period) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['owner']);
    const r = periodRange(period, this.now(), db.settings.day_start_hour);
    const cur = R.summary(db, r.from, r.to);
    const prev = R.summary(db, r.prevFrom, r.prevTo);
    return {
      period,
      range: r,
      current: cur,
      previous: prev,
      change: {
        turnover: R.pctChange(cur.turnover, prev.turnover),
        orders: R.pctChange(cur.orders, prev.orders),
        average: R.pctChange(cur.average, prev.average),
      },
    };
  }

  /** GET /reports/* — тандалган мезгил боюнча бардык отчеттор */
  async reportRange(token, fromKey, toKey, lang = 'ky') {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['owner']);
    const dsh = db.settings.day_start_hour;
    const { from, to } = R.rangeFromDates(fromKey, toKey, dsh);
    return {
      from,
      to,
      summary: R.summary(db, from, to),
      by_hour: R.byHour(db, from, to),
      by_day: R.byDay(db, from, to, dsh),
      top_items: R.topItems(db, from, to, 10),
      by_category: R.byCategory(db, from, to, lang),
      by_cashier: R.byCashier(db, from, to),
    };
  }

  async reportOrders(token, { from, to, status, cashier_id, method } = {}) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['owner']);
    const pay = new Map(db.payments.map((p) => [p.order_id, p]));
    const users = new Map(db.users.map((u) => [u.id, u.name]));
    return db.orders
      .filter((o) => o.created_at >= from && o.created_at <= to)
      .map((o) => {
        const p = pay.get(o.id);
        return {
          ...clone(o),
          cashier_id: p?.cashier_id ?? o.cancelled_by ?? null,
          cashier: users.get(p?.cashier_id ?? o.cancelled_by) ?? '—',
          paid_method: p?.method ?? null,
        };
      })
      .filter((o) => !status || o.status === status)
      .filter((o) => !cashier_id || o.cashier_id === cashier_id)
      .filter((o) => !method || o.paid_method === method)
      .sort((a, b) => b.created_at - a.created_at);
  }

  async listStaff(token) {
    await this.ready;
    const db = this.#db();
    this.#auth(db, token, ['owner']);
    return db.users.map((u) => this.#publicUser(u));
  }

  // ================= ДЕМО МААЛЫМАТ =================
  /** Отчетторду көрсөтүү үчүн акыркы N күндүн тарыхын түзөт (кокус, бирок туруктуу). */
  async generateDemoHistory(token, days = 45) {
    await this.ready;
    this.#tx((db) => {
      const user = this.#auth(db, token, ['owner']);
      let seed = 42;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      const cashier = db.users.find((u) => u.role === 'cashier') || user;
      const items = db.menu_items.filter((i) => !i.is_archived);
      const dsh = db.settings.day_start_hour;
      const today = dayKey(this.now(), dsh);
      const weights = [0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 4, 8, 10, 7, 4, 3, 4, 7, 9, 8, 5, 3, 0];
      for (let d = days; d >= 1; d--) {
        const key = addDays(today, -d);
        const base = startOfDayTs(key, 0);
        const weekday = new Date(base + 6 * HOUR).getUTCDay();
        const n = Math.round((20 + rnd() * 15) * (weekday === 0 || weekday === 6 ? 1.4 : 1));
        const shift = {
          id: this.#nextId(db, 'shifts'),
          cashier_id: cashier.id,
          cashier_name: cashier.name,
          opened_at: base + 9 * HOUR - 10 * 60_000,
          closed_at: base + 23 * HOUR + 5 * 60_000,
          opening_cash: 2000,
          closing_cash: null,
          total_cash: 0,
          total_card: 0,
          total_qr: 0,
          demo: true,
        };
        db.shifts.push(shift);
        let num = 0;
        for (let k = 0; k < n; k++) {
          let r = rnd() * weights.reduce((a, b) => a + b, 0);
          let hour = 9;
          for (let h = 0; h < 24; h++) {
            r -= weights[h];
            if (r <= 0) { hour = h; break; }
          }
          const created = base + hour * HOUR + Math.floor(rnd() * 55) * 60_000;
          const lines = [];
          const cnt = 1 + Math.floor(rnd() * 4);
          for (let j = 0; j < cnt; j++) {
            const mi = items[Math.floor(rnd() * rnd() * items.length)];
            if (lines.some((l) => l.menu_item_id === mi.id)) continue;
            const q = 1 + Math.floor(rnd() * 2);
            lines.push({ id: lines.length + 1, menu_item_id: mi.id, category_id: mi.category_id, item_name: mi.name, unit_price: mi.price, quantity: q, line_total: mul(mi.price, q) });
          }
          const total = sum(lines.map((l) => l.line_total));
          const methodR = rnd();
          const method = methodR < 0.45 ? 'cash' : methodR < 0.75 ? 'qr' : 'card';
          const cancelled = rnd() < 0.04;
          const o = {
            id: crypto.randomUUID ? crypto.randomUUID() : randomToken(16),
            order_number: String(++num).padStart(3, '0'),
            type: rnd() < 0.7 ? 'dine_in' : 'takeaway',
            table_number: null,
            customer_name: 'Демо',
            customer_phone: '+996 700 000 000',
            comment: '',
            payment_method: method,
            status: cancelled ? 'cancelled' : 'paid',
            total_amount: total,
            items: lines,
            source: 'demo',
            created_by: null,
            created_at: created,
            updated_at: created + 20 * 60_000,
            status_history: [],
            demo: true,
          };
          if (o.type === 'dine_in') o.table_number = 1 + Math.floor(rnd() * db.tables.length || 1);
          if (cancelled) {
            o.cancel_reason = 'Кардар баш тартты';
            o.cancelled_by = cashier.id;
            o.cancelled_at = created + 2 * 60_000;
            o.cancel_shift_id = shift.id;
          } else {
            const paidAt = created + 3 * 60_000;
            const pid = this.#nextId(db, 'payments');
            const received = method === 'cash' ? Math.ceil(total / 100) * 100 : total;
            db.payments.push({ id: pid, order_id: o.id, method, amount: total, received_amount: received, change_amount: sub(received, total), cashier_id: cashier.id, shift_id: shift.id, paid_at: paidAt, demo: true });
            const rid = this.#nextId(db, 'receipts');
            o.receipt_number = String(rid).padStart(6, '0');
            o.paid_at = paidAt;
            db.receipts.push({ id: rid, order_id: o.id, payment_id: pid, receipt_number: o.receipt_number, printed_at: paidAt, demo: true });
          }
          db.orders.push(o);
        }
        const t = R.shiftTotals(db, shift);
        Object.assign(shift, {
          total_cash: t.total_cash,
          total_card: t.total_card,
          total_qr: t.total_qr,
          closing_cash: t.expected_cash,
          z_report: { ...t, closing_cash: t.expected_cash, difference: 0 },
        });
      }
      this.#audit(db, user, 'demo_history', 'system', null, null, { days });
    });
    this.bus.emit('order:status', {});
    return true;
  }
}

export { DAY };
export const ORDER_STATUSES = ['pending', ...ORDER_FLOW, 'cancelled', 'refunded'];
