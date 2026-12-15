import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuth, homeForRole } from './stores/auth.js';

// Hash-роутер — GitHub Pages'те беттерди жаңыртканда 404 болбойт.
const routes = [
  { path: '/', component: () => import('./views/CustomerMenu.vue') },
  { path: '/order/:id', component: () => import('./views/OrderStatus.vue'), props: true },
  { path: '/login', component: () => import('./views/Login.vue') },
  { path: '/cashier', component: () => import('./views/Cashier.vue'), meta: { roles: ['cashier'] } },
  { path: '/kitchen', component: () => import('./views/Kitchen.vue'), meta: { roles: ['cook'] } },
  { path: '/admin', component: () => import('./views/Admin.vue'), meta: { roles: ['admin'] } },
  { path: '/owner', component: () => import('./views/Owner.vue'), meta: { roles: ['owner'] } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({ history: createWebHashHistory(), routes });

router.beforeEach((to) => {
  const roles = to.meta.roles;
  if (!roles) return true;
  const auth = useAuth();
  if (!auth.isLoggedIn) return { path: '/login', query: { next: to.fullPath } };
  if (!auth.can(roles)) return homeForRole(auth.role);
  return true;
});

export default router;
