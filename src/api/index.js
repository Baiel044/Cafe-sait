// Маалымат алган катмар. Vue компоненттери ушул `api` объектин гана колдонот.
// 0-этап: LocalServer (localStorage + BroadcastChannel).
// 1-этап: ушул эле методдор fetch('/api/v1/...') жана socket.io-client менен алмаштырылат:
//   login            → POST  /auth/login
//   getMenu          → GET   /menu
//   createOrder      → POST  /orders
//   getOrderStatus   → GET   /orders/:id/status
//   listOrders       → GET   /orders?status=&date=
//   payOrder         → POST  /orders/:id/pay
//   cancelOrder      → POST  /orders/:id/cancel
//   refundOrder      → POST  /orders/:id/refund
//   setOrderStatus   → PATCH /orders/:id/status
//   getReceipt       → GET   /receipts/:id
//   openShift/closeShift → POST /shifts/open, /shifts/close
//   save*/delete*    → /admin/categories, /admin/menu-items, /admin/tables, /admin/users
//   reportSummary    → GET   /reports/summary?period=day|week|month
//   reportRange      → GET   /reports/top-items, /reports/by-hour, ...
import { LocalServer } from './local/server.js';
import { createBus } from './local/bus.js';
import { createDbStore } from './local/storage.js';

export const realtime = createBus('cafe-demo');
export const server = new LocalServer({ store: createDbStore(window.localStorage), bus: realtime });

let token = null;
export const setToken = (t) => (token = t);

const withToken =
  (fn) =>
  (...args) =>
    fn(token, ...args);

export const api = {
  login: (body) => server.login(body),
  me: withToken((t) => server.me(t)),
  getMenu: () => server.getMenu(),
  getTableByToken: (tk) => server.getTableByToken(tk),
  createOrder: (body) => server.createOrder(body),
  createOrderAsCashier: withToken((t, body) => server.createOrder(body, t)),
  getOrderStatus: (id) => server.getOrderStatus(id),
  listOrders: withToken((t, q) => server.listOrders(t, q)),
  payOrder: withToken((t, id, body) => server.payOrder(t, id, body)),
  cancelOrder: withToken((t, id, reason) => server.cancelOrder(t, id, { reason })),
  refundOrder: withToken((t, id, reason) => server.refundOrder(t, id, { reason })),
  setOrderStatus: withToken((t, id, status) => server.setOrderStatus(t, id, status)),
  getReceipt: withToken((t, id) => server.getReceipt(t, id)),
  currentShift: withToken((t) => server.currentShift(t)),
  openShift: withToken((t, opening_cash) => server.openShift(t, { opening_cash })),
  closeShift: withToken((t, closing_cash) => server.closeShift(t, { closing_cash })),
  listShifts: withToken((t) => server.listShifts(t)),
  settings: withToken((t) => server.settings(t)),
  adminData: withToken((t) => server.adminData(t)),
  saveCategory: withToken((t, id, body) => server.saveCategory(t, id, body)),
  reorderCategories: withToken((t, ids) => server.reorderCategories(t, ids)),
  deleteCategory: withToken((t, id) => server.deleteCategory(t, id)),
  saveMenuItem: withToken((t, id, body) => server.saveMenuItem(t, id, body)),
  setItemFlags: withToken((t, id, flags) => server.setItemFlags(t, id, flags)),
  addTable: withToken((t) => server.addTable(t)),
  deleteTable: withToken((t, id) => server.deleteTable(t, id)),
  regenerateTableQr: withToken((t, id) => server.regenerateTableQr(t, id)),
  createUser: withToken((t, body) => server.createUser(t, body)),
  updateUser: withToken((t, id, patch) => server.updateUser(t, id, patch)),
  saveSettings: withToken((t, patch) => server.saveSettings(t, patch)),
  auditLog: withToken((t) => server.auditLog(t)),
  reportSummary: withToken((t, period) => server.reportSummary(t, period)),
  reportRange: withToken((t, from, to, lang) => server.reportRange(t, from, to, lang)),
  reportOrders: withToken((t, q) => server.reportOrders(t, q)),
  listStaff: withToken((t) => server.listStaff(t)),
  generateDemoHistory: withToken((t, days) => server.generateDemoHistory(t, days)),
  resetDemo: () => server.reset(),
};
