import { defineStore } from 'pinia';
import { mul, sum } from '../utils/money.js';

// Себет браузерде сакталат (бетти жаңыртканда жоголбойт).
// Баа бул жерде көрсөтүү үчүн гана — акыркы сумма серверде эсептелет.
const KEY = 'cafe-cart';

export const useCart = defineStore('cart', {
  state: () => ({ lines: JSON.parse(localStorage.getItem(KEY) || '[]') }),
  getters: {
    count: (s) => s.lines.reduce((a, l) => a + l.quantity, 0),
    total: (s) => sum(s.lines.map((l) => mul(l.price, l.quantity))),
    qtyOf: (s) => (id) => s.lines.find((l) => l.id === id)?.quantity || 0,
  },
  actions: {
    persist() {
      localStorage.setItem(KEY, JSON.stringify(this.lines));
    },
    add(item, n = 1) {
      const l = this.lines.find((x) => x.id === item.id);
      if (l) l.quantity = Math.min(99, l.quantity + n);
      else this.lines.push({ id: item.id, name: item.name, name_ru: item.name_ru, price: item.price, emoji: item.emoji, quantity: n });
      this.persist();
    },
    dec(id) {
      const l = this.lines.find((x) => x.id === id);
      if (!l) return;
      l.quantity -= 1;
      if (l.quantity <= 0) this.lines = this.lines.filter((x) => x.id !== id);
      this.persist();
    },
    remove(id) {
      this.lines = this.lines.filter((x) => x.id !== id);
      this.persist();
    },
    clear() {
      this.lines = [];
      this.persist();
    },
    // Меню өзгөрсө (баа, жок/бар) себетти жаңыртуу
    syncWithMenu(items) {
      const map = new Map(items.map((i) => [i.id, i]));
      this.lines = this.lines
        .filter((l) => map.has(l.id) && map.get(l.id).is_available)
        .map((l) => ({ ...l, name: map.get(l.id).name, name_ru: map.get(l.id).name_ru, price: map.get(l.id).price }));
      this.persist();
    },
  },
});
