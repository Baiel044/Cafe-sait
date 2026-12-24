// 1-этап: чыныгы сервер (Express + PostgreSQL). Методдор local/server.js менен бирдей,
// ошондуктан Vue компоненттери өзгөрбөйт.
import { io } from 'socket.io-client';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API = BASE + '/api/v1';

let token = null;
let onUnauthorized = () => {};
export const setOnUnauthorized = (fn) => (onUnauthorized = fn);

async function req(method, path, { body, query, auth = true, raw = false } = {}) {
  const url = new URL(API + path, window.location.origin);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  const headers = {};
  if (auth && token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw Object.assign(new Error('network_error'), { status: 0, code: 'network_error' });
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = Object.assign(new Error(data.error || 'error'), { status: res.status, code: data.error || 'error', details: data.details });
    if (res.status === 401 && auth && token) onUnauthorized(err);
    throw err;
  }
  if (raw) return res;
  return res.status === 204 ? null : res.json();
}

// ---- реалдуу убакыт: Socket.IO (интернет үзүлсө өзү кайра туташат) ----
const listeners = new Map();
const subscribed = new Set();
const socket = io(BASE || undefined, { autoConnect: true, auth: (cb) => cb(token ? { token } : {}), transports: ['websocket', 'polling'] });
let connectedOnce = false;
socket.on('connect', () => {
  for (const id of subscribed) socket.emit('order:subscribe', id);
  // Кайра туташканда өткөрүп жиберилген окуяларды толуктоо үчүн беттер маалыматты кайра жүктөйт
  if (connectedOnce) for (const cb of listeners.get('sync') || []) cb({});
  connectedOnce = true;
});

export const realtime = {
  on(event, cb) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(cb);
    if (event !== 'sync') socket.on(event, cb);
    return () => {
      listeners.get(event)?.delete(cb);
      socket.off(event, cb);
    };
  },
  subscribeOrder(id) {
    subscribed.add(id);
    if (socket.connected) socket.emit('order:subscribe', id);
    return () => {
      subscribed.delete(id);
      socket.emit('order:unsubscribe', id);
    };
  },
};

export function setToken(t) {
  if (t === token) return;
  token = t;
  // жаңы токен менен кайра туташуу (кызматкердин бөлмөлөрүнө кирүү үчүн)
  socket.disconnect().connect();
}

function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const api = {
  mode: 'http',
  login: (body) => req('POST', '/auth/login', { body, auth: false }),
  me: () => req('GET', '/auth/me'),
  getMenu: () => req('GET', '/menu', { auth: false }),
  getTableByToken: (tk) => req('GET', '/tables/by-token/' + encodeURIComponent(tk), { auth: false }),
  createOrder: (body) => req('POST', '/orders', { body, auth: false }),
  createOrderAsCashier: (body) => req('POST', '/orders', { body }),
  getOrderStatus: (id) => req('GET', `/orders/${encodeURIComponent(id)}/status`, { auth: false }),
  listOrders: (q) => req('GET', '/orders', { query: q }),
  payOrder: (id, body) => req('POST', `/orders/${id}/pay`, { body }),
  createCall: (body) => req('POST', '/calls', { body, auth: false }),
  tableCalls: (tk) => req('GET', '/calls/table/' + encodeURIComponent(tk), { auth: false }),
  listCalls: () => req('GET', '/calls'),
  finishCall: (id) => req('POST', `/calls/${id}/done`),
  telegram: {
    status: () => req('GET', '/telegram'),
    save: (body) => req('PATCH', '/telegram', { body }),
    link: (target) => req('POST', '/telegram/link', { body: { target } }),
    check: (target) => req('POST', '/telegram/check', { body: { target } }),
    unlink: (target) => req('POST', '/telegram/unlink', { body: { target } }),
    sendNow: () => req('POST', '/telegram/send-now'),
  },
  claimPayment: (id) => req('POST', `/orders/${encodeURIComponent(id)}/claim`, { auth: false }),
  cancelOrder: (id, body) => req('POST', `/orders/${id}/cancel`, { body }),
  refundOrder: (id, reason) => req('POST', `/orders/${id}/refund`, { body: { reason } }),
  setOrderStatus: (id, status) => req('PATCH', `/orders/${id}/status`, { body: { status } }),
  getReceipt: (id) => req('GET', `/receipts/${id}`),
  currentShift: () => req('GET', '/shifts/current'),
  openShift: (opening_cash) => req('POST', '/shifts/open', { body: { opening_cash } }),
  closeShift: (closing_cash) => req('POST', '/shifts/close', { body: { closing_cash } }),
  listShifts: () => req('GET', '/shifts'),
  settings: () => req('GET', '/settings'),
  adminData: () => req('GET', '/admin/data'),
  saveCategory: (id, body) => (id ? req('PUT', '/admin/categories/' + id, { body }) : req('POST', '/admin/categories', { body })),
  reorderCategories: (ids) => req('PUT', '/admin/categories/order', { body: { ids } }),
  deleteCategory: (id) => req('DELETE', '/admin/categories/' + id),
  saveMenuItem: (id, body) => (id ? req('PUT', '/admin/menu-items/' + id, { body }) : req('POST', '/admin/menu-items', { body })),
  setItemFlags: (id, flags) => req('PATCH', '/admin/menu-items/' + id, { body: flags }),
  addTable: () => req('POST', '/admin/tables'),
  deleteTable: (id) => req('DELETE', '/admin/tables/' + id),
  regenerateTableQr: (id) => req('POST', `/admin/tables/${id}/regenerate`),
  createUser: (body) => req('POST', '/admin/users', { body }),
  updateUser: (id, patch) => req('PATCH', '/admin/users/' + id, { body: patch }),
  saveSettings: (patch) => req('PUT', '/admin/settings', { body: patch }),
  auditLog: () => req('GET', '/admin/audit'),
  uploadImage: async (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return (await req('POST', '/admin/upload', { body: fd })).url;
  },
  reportSummary: (period) => req('GET', '/reports/summary', { query: { period } }),
  reportRange: (from, to, lang) => req('GET', '/reports/range', { query: { from, to, lang } }),
  reportOrders: (q) => req('GET', '/reports/orders', { query: q }),
  exportReport: async (from, to, format, lang, filters = {}) => {
    const res = await req('GET', '/reports/export', {
      query: { from, to, format, lang, ...filters },
      raw: true,
    });
    download(await res.blob(), `report_${from}_${to}.${format}`);
  },
  listStaff: () => req('GET', '/staff'),
  generateDemoHistory: () => req('POST', '/dev/demo-history'),
};
