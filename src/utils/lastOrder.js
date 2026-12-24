// Кардардын акыркы заказы: меню үстүндөгү тилке үчүн браузерде сакталат, жабылганда өчөт.
const KEY = 'cafe-last-order';
export const isFinished = (status) => ['paid', 'cancelled', 'refunded'].includes(status);

export function forgetLastOrder(id) {
  if (JSON.parse(localStorage.getItem(KEY) || 'null')?.id === id) localStorage.removeItem(KEY);
}
