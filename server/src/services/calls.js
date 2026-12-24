import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { tableByToken } from './admin.js';

// Унутулуп калган чакыруу эртеси көрүнбөсүн
const ACTIVE_MS = 2 * 3600_000;
const active = () => ({ done_at: null, created_at: { gt: new Date(Date.now() - ACTIVE_MS) } });
const view = ({ id, kind, created_at }) => ({ id, kind, created_at });

/** POST /calls — столдогу кардар чакырат. Жооп берилбеген чакыруу кайталанбайт. */
export async function createCall({ table_token, kind }, bus, telegram) {
  const { number } = await tableByToken(table_token);
  const { call, isNew } = await prisma.$transaction(async (tx) => {
    if (!(await tx.shift.count({ where: { closed_at: null } })))
      throw new ApiError(409, 'no_open_shift');
    // Баскычты эки жолу басса да бир гана чакыруу
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7001, ${number}::int)`;
    const old = await tx.tableCall.findFirst({
      where: { table_number: number, kind, ...active() },
    });
    if (old) return { call: old, isNew: false };
    return {
      call: await tx.tableCall.create({ data: { table_number: number, kind } }),
      isNew: true,
    };
  });
  if (isNew) {
    bus.emit('table:call', { id: call.id, table_number: number, kind });
    telegram?.tableCall(call);
  }
  return view(call);
}

/** GET /calls/table/:token — кардар өз столунун чакыруусун гана көрөт. */
export async function tableCalls(token) {
  const { number } = await tableByToken(token);
  const list = await prisma.tableCall.findMany({ where: { table_number: number, ...active() } });
  return list.map(view);
}

/** GET /calls — касса үчүн, эскиси биринчи. */
export const activeCalls = () =>
  prisma.tableCall.findMany({ where: active(), orderBy: { created_at: 'asc' } });

/** POST /calls/:id/done — официант барды. */
export async function finishCall(user, id, bus) {
  const r = await prisma.tableCall.updateMany({
    where: { id, done_at: null },
    data: { done_at: new Date(), done_by: user.id },
  });
  if (!r.count && !(await prisma.tableCall.count({ where: { id } })))
    throw new ApiError(404, 'not_found');
  bus.emit('table:call_done', { id });
}
