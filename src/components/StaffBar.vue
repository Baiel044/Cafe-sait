<template>
  <header class="bar no-print">
    <div class="brand"><span class="mark" aria-hidden="true">{{ cafeName.charAt(0) }}</span><b>{{ title }}</b></div>
    <nav class="links">
      <router-link v-for="l in links" :key="l.to" :to="l.to">{{ t(l.label) }}</router-link>
    </nav>
    <div class="spacer"></div>
    <slot />
    <LangSwitch />
    <span class="who small">{{ auth.user?.name }} · {{ t('role_' + auth.role) }}</span>
    <button class="btn btn-sm" @click="logout">{{ t('logout') }}</button>
  </header>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth.js';
import { t } from '../i18n.js';
import { cafeName } from '../utils/cafe.js';
import LangSwitch from './LangSwitch.vue';

defineProps({ title: { type: String, default: '' } });
const auth = useAuth();
const router = useRouter();

// Ээси бардык бөлүмдөрдү көрөт
const links = computed(() =>
  auth.role === 'owner'
    ? [
        { to: '/owner', label: 'owner' },
        { to: '/admin', label: 'admin' },
        { to: '/cashier', label: 'cashier' },
        { to: '/kitchen', label: 'kitchen' },
        { to: '/', label: 'customerSite' },
      ]
    : [],
);

function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.bar { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; padding: 0.6rem 1rem; background: var(--ink); color: #fff; position: sticky; top: 0; z-index: 20; }
.brand { font-family: var(--font-display); font-size: 1rem; font-weight: 600; display: inline-flex; align-items: center; gap: 0.55rem; }
.mark { width: 28px; height: 28px; border-radius: 8px; background: var(--saffron); color: var(--ink); display: grid; place-items: center; font-size: 0.95rem; font-weight: 700; }
.links { display: flex; gap: 0.25rem; flex-wrap: wrap; }
.links a { color: #c9cce0; text-decoration: none; padding: 0.3rem 0.6rem; border-radius: 8px; font-weight: 600; font-size: 0.9rem; }
.links a.router-link-exact-active { background: rgba(255, 255, 255, 0.14); color: #fff; }
.who { color: #a9aec8; }
.bar :deep(.seg) { background: rgba(255, 255, 255, 0.12); }
.bar :deep(.seg button) { color: #c9cce0; }
.bar :deep(.seg button.on) { color: var(--ink); }
/* Телефондо: тилке жабышпайт (экранды ээлебейт), шилтемелер капталга сыдырылат */
@media (max-width: 639px) {
  .bar { position: static; gap: 0.5rem; padding: 0.5rem 0.75rem; padding-top: calc(0.5rem + env(safe-area-inset-top)); }
  .links { order: 10; flex: 1 0 100%; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .links::-webkit-scrollbar { display: none; }
  .links a { white-space: nowrap; }
  .who { display: none; }
}
</style>
