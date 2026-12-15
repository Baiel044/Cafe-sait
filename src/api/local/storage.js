// localStorage'ка JSON катары сактоо. Тесттер үчүн эстутумдагы storage берсе болот.

export function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

export function createDbStore(storage, key = 'cafe-demo-db-v1') {
  return {
    load() {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    },
    save(db) {
      try {
        storage.setItem(key, JSON.stringify(db));
      } catch (e) {
        const err = new Error('storage_full');
        err.status = 507;
        err.code = 'storage_full';
        err.cause = e;
        throw err;
      }
    },
    clear() {
      storage.removeItem(key);
    },
  };
}
