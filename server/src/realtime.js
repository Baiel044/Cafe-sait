// Socket.IO: бөлмөлөр боюнча билдирүүлөр.
//   order:new    → касса, кухня (жана ээси); ырасталбаган «Алып кетүү» заказы кассага гана
//   order:claim  → касса, ээси (кардар «Төлөдүм» басты)
//   order:paid   → касса, ээси
//   order:status → касса, кухня жана ошол заказдын кардары (order:<id> бөлмөсү)
//   table:call   → касса, ээси; table:call_done → баарына (ичинде id гана)
//   menu:updated → баарына (кардар сайты менюну кайра жүктөйт)
import { Server } from 'socket.io';
import { userFromToken } from './lib/auth.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOMS = {
  cashier: ['cashier'],
  cook: ['kitchen'],
  admin: ['admin'],
  owner: ['cashier', 'kitchen', 'admin', 'owner'],
};

export function createRealtime(httpServer, { corsOrigin }) {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigin, credentials: false },
    serveClient: false,
  });

  io.on('connection', async (socket) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const user = await userFromToken(token);
        for (const r of ROOMS[user.role] || []) socket.join(r);
        socket.data.user = { id: user.id, role: user.role };
      } catch {
        socket.emit('auth:error', { error: 'unauthorized' });
      }
    }
    // Кардар өз заказынын статусуна гана жазылат
    socket.on('order:subscribe', (id) => {
      if (typeof id === 'string' && UUID_RE.test(id)) socket.join('order:' + id);
    });
    socket.on('order:unsubscribe', (id) => typeof id === 'string' && socket.leave('order:' + id));
  });

  return {
    io,
    emit(event, data) {
      switch (event) {
        case 'order:new':
          io.to(
            data.status === 'pending' ? ['cashier', 'owner'] : ['cashier', 'kitchen', 'owner'],
          ).emit(event, data);
          break;
        case 'order:paid':
        case 'order:claim':
        case 'table:call':
          io.to(['cashier', 'owner']).emit(event, data);
          break;
        case 'order:status':
          io.to(['cashier', 'kitchen', 'owner', 'order:' + data.id]).emit(event, data);
          break;
        default:
          io.emit(event, data);
      }
    },
  };
}
