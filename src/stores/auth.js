import { defineStore } from 'pinia';
import { api, setToken } from '../api/index.js';


// Токен sessionStorage'да: ар бир өтмөктө ар башка кызматкер кире алат (касса, кухня…)
const KEY = 'cafe-auth';

export const useAuth = defineStore('auth', {
  state: () => {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved && saved.expires_at > Date.now()) {
      setToken(saved.token);
      return saved;
    }
    return { token: null, user: null, expires_at: 0 };
  },
  getters: {
    role: (s) => s.user?.role ?? null,
    isLoggedIn: (s) => !!s.token && s.expires_at > Date.now(),
  },
  actions: {
    async login(login, password) {
      const res = await api.login({ login, password });
      Object.assign(this, res);
      setToken(res.token);
      sessionStorage.setItem(KEY, JSON.stringify(res));
      return res.user;
    },
    logout() {
      this.token = null;
      this.user = null;
      this.expires_at = 0;
      setToken(null);
      sessionStorage.removeItem(KEY);
    },
    can(roles) {
      return this.isLoggedIn && (this.role === 'owner' || roles.includes(this.role));
    },
  },
});

export const homeForRole = (role) =>
  ({ cashier: '/cashier', cook: '/kitchen', admin: '/admin', owner: '/owner' })[role] || '/';
