import { defineStore } from 'pinia';
import { mul, sum } from '../utils/money.js';
import { portionPrice } from '../../shared/portions.js';

// Себет браузерде сакталат (бетти жаңыртканда жоголбойт).
// Баа бул жерде көрсөтүү үчүн гана — акыркы сумма серверде эсептелет.
const KEY = 'cafe-cart';
// Бир тамактын ар башка порциясы себетте өзүнчө сап болот
const keyOf = (id, portion = 1) => `${id}:${portion}`;
const saved = () =>
  JSON.parse(localStorage.getItem(KEY) || '[]').map((l) => ({ ...l, portion: l.portion ?? 1, key: keyOf(l.id, l.portion) }));

export const useCart = defineStore('cart', {
  state: () => ({ lines: saved() }),
  getters: {
    count: (s) => s.lines.reduce((a, l) => a + l.quantity, 0),
    total: (s) => sum(s.lines.map((l) => mul(l.price, l.quantity))),
    qtyOf: (s) => (id) => s.lines.reduce((a, l) => a + (l.id === id ? l.quantity : 0), 0),
  },
  actions: {
    persist() {
      localStorage.setItem(KEY, JSON.stringify(this.lines));
    },
    add(item, n = 1, portion = 1) {
      const key = keyOf(item.id, portion);
      const l = this.lines.find((x) => x.key === key);
      if (l) l.quantity = Math.min(99, l.quantity + n);
      else this.lines.push({ key, id: item.id, portion, name: item.name, name_ru: item.name_ru, price: portionPrice(item, portion), emoji: item.emoji, quantity: n });
      this.persist();
    },
    inc(key) {
      const l = this.lines.find((x) => x.key === key);
      if (l) l.quantity = Math.min(99, l.quantity + 1);
      this.persist();
    },
    dec(key) {
      const l = this.lines.find((x) => x.key === key);
      if (!l) return;
      l.quantity -= 1;
      if (l.quantity <= 0) this.lines = this.lines.filter((x) => x.key !== key);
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
        .filter((l) => map.has(l.id) && map.get(l.id).is_available && portionPrice(map.get(l.id), l.portion) !== null)
        .map((l) => ({ ...l, name: map.get(l.id).name, name_ru: map.get(l.id).name_ru, price: portionPrice(map.get(l.id), l.portion) }));
      this.persist();
    },
  },
});
