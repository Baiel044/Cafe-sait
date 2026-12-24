// 0-этап: демо, сервер жок (localStorage + BroadcastChannel).
import { LocalServer } from './local/server.js';
import { createBus } from './local/bus.js';
import { createDbStore } from './local/storage.js';
import { fileToResizedDataUrl } from '../utils/image.js';

export const realtime = createBus('cafe-demo');
const server = new LocalServer({ store: createDbStore(window.localStorage), bus: realtime });

let token = null;
export const setToken = (t) => (token = t);
export const setOnUnauthorized = () => {};

const withToken =
  (fn) =>
  (...args) =>
    fn(token, ...args);

export const api = {
  mode: 'local',
  login: (body) => server.login(body),
  me: withToken((t) => server.me(t)),
  getMenu: () => server.getMenu(),
  getTableByToken: (tk) => server.getTableByToken(tk),
  createOrder: (body) => server.createOrder(body),
  createOrderAsCashier: withToken((t, body) => server.createOrder(body, t)),
  getOrderStatus: (id) => server.getOrderStatus(id),
  listOrders: withToken((t, q) => server.listOrders(t, q)),
  payOrder: withToken((t, id, body) => server.payOrder(t, id, body)),
  createCall: (body) => server.createCall(body),
  tableCalls: (tk) => server.tableCalls(tk),
  listCalls: withToken((t) => server.listCalls(t)),
  finishCall: withToken((t, id) => server.finishCall(t, id)),
  telegram: null, // Telegram'га сервер гана жөнөтө алат
  claimPayment: (id) => server.claimPayment(id),
  cancelOrder: withToken((t, id, body) => server.cancelOrder(t, id, body)),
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
  // Демодо сүрөт кичирейтилип localStorage'ка сакталат
  uploadImage: (file, maxSide = 480) => fileToResizedDataUrl(file, maxSide),
  reportSummary: withToken((t, period) => server.reportSummary(t, period)),
  reportRange: withToken((t, from, to, lang) => server.reportRange(t, from, to, lang)),
  reportOrders: withToken((t, q) => server.reportOrders(t, q)),
  exportReport: null, // демодо экспорт браузерде жасалат
  listStaff: withToken((t) => server.listStaff(t)),
  generateDemoHistory: withToken((t) => server.generateDemoHistory(t, 45)),
  resetDemo: () => server.reset(),
};
