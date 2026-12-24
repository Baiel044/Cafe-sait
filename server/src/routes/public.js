import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { ah, parse, ApiError } from '../lib/errors.js';
import { send } from '../lib/serialize.js';
import { signToken, publicUser, requireRole, optionalAuth } from '../lib/auth.js';
import * as S from '../../../shared/schemas.js';
import * as orders from '../services/orders.js';
import * as calls from '../services/calls.js';
import * as admin from '../services/admin.js';

// Убакыт боюнча салыштырууда сырсөз жок колдонуучу үчүн да bcrypt иштейт (timing attack'ка каршы)
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

export function publicRoutes({ bus, config, telegram }) {
  const r = Router();
  const loginLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.rateLimit.loginPerMinute,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'too_many_requests' },
  });
  const orderLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: config.rateLimit.ordersPer10Min,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'too_many_requests' },
    skip: (req) => !!req.headers.authorization,
  });

  r.post(
    '/auth/login',
    loginLimiter,
    ah(async (req, res) => {
      const { login, password } = parse(S.loginSchema, req.body);
      const user = await prisma.user.findUnique({ where: { login: login.toLowerCase() } });
      const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
      if (!user || !ok) throw new ApiError(401, 'invalid_credentials');
      if (!user.is_active) throw new ApiError(403, 'user_blocked');
      send(res, { ...signToken(user), user: publicUser(user) });
    }),
  );

  r.get(
    '/auth/me',
    requireRole(),
    ah(async (req, res) => send(res, publicUser(req.user))),
  );

  r.get(
    '/menu',
    ah(async (req, res) => {
      res.set('Cache-Control', 'no-cache');
      send(res, await admin.publicMenu());
    }),
  );

  r.get(
    '/tables/by-token/:token',
    ah(async (req, res) => send(res, await admin.tableByToken(req.params.token))),
  );

  // Кардар (токенсиз) же кассир (токен менен) заказ түзөт
  r.post(
    '/orders',
    orderLimiter,
    optionalAuth,
    ah(async (req, res) => {
      let staff = null;
      if (req.user) {
        if (!['cashier', 'owner'].includes(req.user.role)) throw new ApiError(403, 'forbidden');
        staff = req.user;
      }
      const data = parse(staff ? S.cashierOrderSchema : S.customerOrderSchema, req.body);
      send(res, await orders.createOrder(data, staff, bus), 201);
    }),
  );

  // Кардар «Төлөдүм» басат. Заказдын UUID'син билген киши гана чакыра алат
  r.post(
    '/orders/:id/claim',
    orderLimiter,
    ah(async (req, res) => send(res, await orders.claimPayment(req.params.id, bus))),
  );

  // Столдогу кардар официантты чакырат же эсеп сурайт
  const callLimiter = rateLimit({
    windowMs: 10 * 60_000,
    limit: config.rateLimit.callsPer10Min,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'too_many_requests' },
  });
  r.post(
    '/calls',
    callLimiter,
    ah(async (req, res) =>
      send(res, await calls.createCall(parse(S.callSchema, req.body), bus, telegram), 201),
    ),
  );
  r.get(
    '/calls/table/:token',
    ah(async (req, res) => send(res, await calls.tableCalls(req.params.token))),
  );

  r.get(
    '/orders/:id/status',
    ah(async (req, res) => send(res, await orders.getStatus(req.params.id))),
  );

  return r;
}
