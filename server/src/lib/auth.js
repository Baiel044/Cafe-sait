import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ApiError } from './errors.js';
import { prisma } from '../db.js';

export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  login: u.login,
  role: u.role,
  is_active: u.is_active,
  has_pin: !!u.pin_hash,
  created_at: u.created_at,
});

export function signToken(user) {
  const expiresIn = config.jwtTtlHours * 3600;
  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn,
    algorithm: 'HS256',
  });
  return { token, expires_at: Date.now() + expiresIn * 1000 };
}

/** Токенди текшерип, колдонуучуну базадан алат (бөгөттөлгөнү дароо чыгып калат). */
export async function userFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (e) {
    throw new ApiError(401, e.name === 'TokenExpiredError' ? 'token_expired' : 'unauthorized');
  }
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
  if (!user || !user.is_active) throw new ApiError(401, 'unauthorized');
  return user;
}

const bearer = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

/** Роль талап кылат. Ээси бардык бөлүмдөргө кире алат. */
export const requireRole =
  (...roles) =>
  async (req, res, next) => {
    try {
      const token = bearer(req);
      if (!token) throw new ApiError(401, 'unauthorized');
      const user = await userFromToken(token);
      if (roles.length && !roles.includes(user.role) && user.role !== 'owner')
        throw new ApiError(403, 'forbidden');
      req.user = user;
      next();
    } catch (e) {
      next(e);
    }
  };

/** Токен болсо — колдонуучуну коёт, болбосо кардар катары өткөрөт. */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = bearer(req);
    req.user = token ? await userFromToken(token) : null;
    next();
  } catch (e) {
    next(e);
  }
};

export const STAFF = ['cashier', 'cook', 'admin', 'owner'];
