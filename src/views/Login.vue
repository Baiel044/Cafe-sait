<template>
  <div class="wrap">
    <form class="card stack" @submit.prevent="submit">
      <div class="row"><h1>☕ {{ t('login') }}</h1><div class="spacer" /><LangSwitch /></div>
      <label class="field"><span>{{ t('loginName') }}</span><input v-model="login" type="text" autocomplete="username" autocapitalize="off" /></label>
      <label class="field"><span>{{ t('password') }}</span><input v-model="password" type="password" autocomplete="current-password" /></label>
      <button class="btn btn-primary btn-lg btn-block" :disabled="busy">{{ t('login') }}</button>
      <router-link to="/" class="small">← {{ t('customerSite') }}</router-link>
    </form>
    <div v-if="api.mode === 'local'" class="card demo small">
      <b>{{ t('demoAccounts') }}</b>
      <table class="tbl">
        <tr v-for="u in DEMO_USERS" :key="u.login">
          <td>{{ t('role_' + u.role) }}</td><td><code>{{ u.login }}</code></td><td><code>{{ u.password }}</code></td>
          <td><button type="button" class="btn btn-sm" @click="quick(u)">→</button></td>
        </tr>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth, homeForRole } from '../stores/auth.js';
import { api } from '../api/index.js';
import { DEMO_USERS } from '../api/local/seed.js';
import { t } from '../i18n.js';
import { toastError } from '../utils/toast.js';
import LangSwitch from '../components/LangSwitch.vue';

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const login = ref('');
const password = ref('');
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    const u = await auth.login(login.value, password.value);
    const next = route.query.next;
    router.push(typeof next === 'string' && next.startsWith('/') ? next : homeForRole(u.role));
  } catch (e) {
    toastError(e);
  } finally {
    busy.value = false;
  }
}

function quick(u) {
  login.value = u.login;
  password.value = u.password;
  submit();
}
</script>

<style scoped>
.wrap { max-width: 420px; margin: 0 auto; padding: 2rem 1rem; display: flex; flex-direction: column; gap: 1rem; }
.demo .tbl td { padding: 0.35rem; }
code { background: #f3ece4; padding: 0.1rem 0.35rem; border-radius: 6px; }
</style>
