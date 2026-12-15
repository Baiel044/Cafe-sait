<template>
  <div class="login">
    <aside class="brand">
      <div class="brand-top">
        <router-link to="/" class="back">← {{ t('customerSite') }}</router-link>
        <LangSwitch />
      </div>
      <div class="brand-in">
        <p class="cafe">{{ cafeName }}</p>
        <p class="sub">{{ t('loginSub') }}</p>
      </div>
      <div class="orn-wrap"><Ornament draw /></div>
    </aside>

    <main class="pane">
      <form class="form" :class="{ shake }" novalidate @submit.prevent="submit" @animationend="shake = false">
        <h1>{{ t('loginTitle') }}</h1>
        <label class="field">
          <span>{{ t('loginName') }}</span>
          <input ref="loginEl" v-model.trim="login" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" required />
        </label>
        <label class="field">
          <span>{{ t('password') }}</span>
          <span class="pw">
            <input v-model="password" :type="showPw ? 'text' : 'password'" autocomplete="current-password" required />
            <button type="button" class="eye" :aria-label="showPw ? t('hidePw') : t('showPw')" :aria-pressed="showPw" @click="showPw = !showPw">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                <path v-if="showPw" d="M4 4l16 16" />
              </svg>
            </button>
          </span>
        </label>
        <button class="btn btn-dark btn-lg btn-block submit" :disabled="busy">
          <span v-if="busy" class="spin" aria-hidden="true"></span>{{ t('login') }}
        </button>
      </form>

      <section v-if="api.mode === 'local'" class="demo" :aria-label="t('demoAccounts')">
        <h2>{{ t('demoPick') }}</h2>
        <div class="roles">
          <button v-for="u in DEMO_USERS" :key="u.login" type="button" class="role" :class="'r-' + u.role" :disabled="busy" @click="quick(u)">
            <i aria-hidden="true">{{ t('role_' + u.role).charAt(0) }}</i>
            <span class="rn">{{ t('role_' + u.role) }}</span>
            <code>{{ u.login }}</code>
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth, homeForRole } from '../stores/auth.js';
import { api } from '../api/index.js';
import { DEMO_USERS } from '../api/local/seed.js';
import { t } from '../i18n.js';
import { toastError } from '../utils/toast.js';
import LangSwitch from '../components/LangSwitch.vue';
import Ornament from '../components/Ornament.vue';

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const login = ref('');
const password = ref('');
const busy = ref(false);
const showPw = ref(false);
const shake = ref(false);
const cafeName = ref('Байэл');
const loginEl = ref(null);

onMounted(async () => {
  if (window.matchMedia('(min-width: 820px)').matches) loginEl.value?.focus();
  try {
    const m = await api.getMenu();
    if (m?.cafe?.name) cafeName.value = m.cafe.name;
  } catch {
    /* аталыш демейки бойдон калат */
  }
});

async function submit() {
  if (!login.value || !password.value) {
    shake.value = true;
    loginEl.value?.focus();
    return;
  }
  busy.value = true;
  try {
    const u = await auth.login(login.value, password.value);
    const next = route.query.next;
    router.push(typeof next === 'string' && next.startsWith('/') ? next : homeForRole(u.role));
  } catch (e) {
    shake.value = true;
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
.login { min-height: 100vh; display: grid; grid-template-rows: auto 1fr; background: var(--bg); }
@media (min-width: 820px) { .login { grid-template-columns: minmax(340px, 5fr) 6fr; grid-template-rows: none; } }

/* ---- Сол жак: кафенин аты жана оюм ---- */
.brand { background: var(--night); color: #fff; display: flex; flex-direction: column; overflow: hidden; }
.brand-top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 1.2rem 0; }
.brand-top :deep(.seg) { background: rgba(255, 255, 255, 0.1); }
.brand-top :deep(.seg button) { color: #c9cce0; }
.brand-top :deep(.seg button.on) { color: var(--ink); background: #fff; }
.back { color: #c9cce0; text-decoration: none; font-size: 0.9rem; }
.back:hover { color: #fff; }
.brand-in { padding: 1.8rem 1.2rem 1.4rem; text-align: center; }
.cafe { font-family: var(--font-display); font-weight: 700; font-size: clamp(2.8rem, 13vw, 5.6rem); line-height: 0.95; letter-spacing: -0.03em; margin: 0; }
.sub { margin: 0.7rem 0 0; color: var(--saffron); font-weight: 700; }
.orn-wrap { color: var(--saffron); overflow: hidden; }
@media (min-width: 820px) {
  .brand { justify-content: space-between; }
  .brand-in { text-align: left; padding: 0 3rem; }
  .orn-wrap { padding-bottom: 2.5rem; }
}

/* ---- Оң жак: форма ---- */
.pane { padding: 1.6rem 1.2rem 2.5rem; display: flex; flex-direction: column; gap: 2rem; width: 100%; max-width: 440px; margin: 0 auto; }
@media (min-width: 820px) { .pane { justify-content: center; padding: 3rem 2rem; } }
.form { display: flex; flex-direction: column; gap: 1rem; }
.form h1 { font-size: 1.6rem; margin: 0 0 0.3rem; }
.pw { position: relative; display: block; }
.pw input { width: 100%; padding-right: 3rem; }
.eye { position: absolute; right: 0.3rem; top: 50%; transform: translateY(-50%); width: 40px; height: 40px; border: 0; border-radius: 10px; background: none; color: var(--muted); display: grid; place-items: center; cursor: pointer; }
.eye:hover { color: var(--ink); background: var(--bg); }
.eye svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.submit { margin-top: 0.4rem; gap: 0.6rem; }
.spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.35); border-top-color: #fff; animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.shake { animation: shake 0.42s var(--ease-out); }
@keyframes shake { 20% { transform: translateX(-8px); } 40% { transform: translateX(7px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }

/* ---- Демо: бир басуу менен кирүү ---- */
.demo h2 { font-family: var(--font-body); font-size: 0.95rem; font-weight: 700; color: var(--muted); margin: 0 0 0.7rem; }
.roles { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
.role { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 0.7rem; align-items: center; text-align: left; padding: 0.75rem; border: 1px solid var(--line); border-radius: var(--radius-sm); background: #fff; font: inherit; color: var(--ink); cursor: pointer; transition: border-color 0.2s, transform 0.2s var(--ease-out), box-shadow 0.2s; }
.role:hover:not(:disabled) { border-color: var(--ink); transform: translateY(-2px); box-shadow: var(--shadow); }
.role:active:not(:disabled) { transform: scale(0.97); }
.role:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
.role i { grid-row: span 2; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-family: var(--font-display); font-weight: 700; color: #fff; }
.rn { font-weight: 800; }
.role code { font-size: 0.8rem; color: var(--muted); background: none; padding: 0; }
.r-owner i { background: var(--brand); }
.r-admin i { background: var(--night); }
.r-cashier i { background: var(--saffron); color: var(--ink); }
.r-cook i { background: var(--ok, #1f7a55); }
</style>
