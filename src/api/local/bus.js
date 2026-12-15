// Реалдуу убакыттагы окуялар. Демодо — BroadcastChannel (бир браузердин өтмөктөрү ортосунда).
// 1-этапта ушул эле окуялар Socket.IO аркылуу келет: order:new, order:paid, order:status, menu:updated.

export function createBus(channelName = 'cafe-demo') {
  const listeners = new Map();
  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channelName) : null;

  const dispatch = (event, data) => {
    for (const cb of listeners.get(event) || []) {
      try {
        cb(data);
      } catch (e) {
        console.error(e);
      }
    }
    for (const cb of listeners.get('*') || []) cb(event, data);
  };

  if (channel) channel.onmessage = (e) => dispatch(e.data.event, e.data.data);

  return {
    emit(event, data) {
      channel?.postMessage({ event, data });
      dispatch(event, data); // BroadcastChannel өз өтмөгүнө жибербейт
    },
    on(event, cb) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(cb);
      return () => listeners.get(event)?.delete(cb);
    },
  };
}
