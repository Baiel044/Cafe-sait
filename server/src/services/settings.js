import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';

export async function getSettings(tx = prisma) {
  const s = await tx.settings.findUnique({ where: { id: 1 } });
  if (!s) throw new ApiError(503, 'not_ready');
  return s;
}
