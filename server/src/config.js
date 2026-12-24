import 'dotenv/config';
import path from 'node:path';

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET өндүрүштө кеминде 32 символ болушу керек');
}

export const config = {
  isProd,
  port: Number(env.PORT || 3000),
  jwtSecret: env.JWT_SECRET || 'dev-secret-only-for-local-development',
  jwtTtlHours: Number(env.JWT_TTL_HOURS || 12),
  corsOrigin: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  uploadDir: path.resolve(env.UPLOAD_DIR || './storage/uploads'),
  receiptsDir: path.resolve(env.RECEIPTS_DIR || './storage/receipts'),
  enableDemo: env.ENABLE_DEMO === 'true',
  trustProxy: Number(env.TRUST_PROXY || 0),
  telegram: {
    token: env.TELEGRAM_BOT_TOKEN || '',
    apiUrl: env.TELEGRAM_API_URL || 'https://api.telegram.org',
  },
  rateLimit: {
    loginPerMinute: Number(env.RATE_LOGIN_PER_MIN || 10),
    // Кафенин Wi-Fi'ында бардык кардар бир IP'ден чыгат
    ordersPer10Min: Number(env.RATE_ORDERS_PER_10MIN || 120),
    callsPer10Min: Number(env.RATE_CALLS_PER_10MIN || 60),
    apiPerMinute: Number(env.RATE_API_PER_MIN || 600),
  },
};
