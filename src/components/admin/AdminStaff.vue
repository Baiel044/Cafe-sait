<template>
  <section class="stack">
    <div class="row"><h2>{{ t('staff') }}</h2><div class="spacer" /><button class="btn btn-primary" @click="openNew">＋ {{ t('addUser') }}</button></div>
    <div class="tbl-wrap">
      <table class="tbl">
        <thead><tr><th>{{ t('name') }}</th><th>{{ t('loginName') }}</th><th>{{ t('role') }}</th><th>{{ t('status') }}</th><th></th></tr></thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.name }}</td>
            <td><code>{{ u.login }}</code></td>
            <td>
              <span v-if="u.role === 'owner' && me?.role !== 'owner'" class="badge b-role">{{ t('role_owner') }}</span>
              <select v-else :value="u.role" @change="update(u, { role: $event.target.value })">
                <option v-for="r in roles" :key="r" :value="r">{{ t('role_' + r) }}</option>
              </select>
            </td>
            <td><span class="badge" :class="u.is_active ? 'b-ready' : 'b-cancelled'">{{ u.is_active ? t('active') : t('blocked') }}</span></td>
            <td class="nowrap">
              <button class="btn btn-sm" @click="pw = { user: u, value: '' }">{{ t('newPassword') }}</button>
              <button v-if="canPin(u)" class="btn btn-sm" @click="pinForm = { user: u, value: '' }">{{ t('setPin') }}{{ u.has_pin ? ' ✓' : '' }}</button>
              <button class="btn btn-sm" :class="{ 'btn-danger': u.is_active }" @click="update(u, { is_active: !u.is_active })">{{ u.is_active ? t('block') : t('unblock') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="small muted">Бир кызматкерге бир гана роль берилет. / Одному сотруднику — одна роль.</p>

    <div v-if="form" class="modal-bg" @click.self="form = null">
      <form class="modal stack" @submit.prevent="create">
        <h2>{{ t('addUser') }}</h2>
        <label class="field"><span>{{ t('name') }}</span><input v-model="form.name" type="text" required minlength="2" /></label>
        <label class="field"><span>{{ t('loginName') }}</span><input v-model="form.login" type="text" required minlength="3" pattern="[a-zA-Z0-9_.\-]+" autocapitalize="off" /></label>
        <label class="field"><span>{{ t('password') }} (≥ 6)</span><input v-model="form.password" type="password" required minlength="6" autocomplete="new-password" /></label>
        <label class="field"><span>{{ t('role') }}</span>
          <select v-model="form.role"><option v-for="r in roles" :key="r" :value="r">{{ t('role_' + r) }}</option></select>
        </label>
        <div class="row"><div class="spacer" /><button type="button" class="btn" @click="form = null">{{ t('close') }}</button><button class="btn btn-primary">{{ t('create') }}</button></div>
      </form>
    </div>

    <div v-if="pw" class="modal-bg" @click.self="pw = null">
      <form class="modal stack" @submit.prevent="changePw">
        <h2>{{ t('newPassword') }} — {{ pw.user.name }}</h2>
        <input v-model="pw.value" type="password" required minlength="6" autocomplete="new-password" />
        <div class="row"><div class="spacer" /><button type="button" class="btn" @click="pw = null">{{ t('close') }}</button><button class="btn btn-primary">{{ t('save') }}</button></div>
      </form>
    </div>

    <div v-if="pinForm" class="modal-bg" @click.self="pinForm = null">
      <form class="modal stack" @submit.prevent="savePin">
        <h2>{{ t('newPin') }} — {{ pinForm.user.name }}</h2>
        <input v-model="pinForm.value" type="password" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" autocomplete="new-password" :required="!pinForm.user.has_pin" :aria-label="t('newPin')" />
        <p class="small muted">{{ t('pinHint') }}</p>
        <div class="row"><div class="spacer" /><button type="button" class="btn" @click="pinForm = null">{{ t('close') }}</button><button class="btn btn-primary">{{ t('save') }}</button></div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { toast, toastError } from '../../utils/toast.js';

const users = ref([]);
const me = ref(null);
const form = ref(null);
const pw = ref(null);
const pinForm = ref(null);
// Админ ээсинин PIN'ин өзгөртө албайт (сервер да текшерет)
const canPin = (u) => u.role === 'admin' || (u.role === 'owner' && me.value?.role === 'owner');
const roles = computed(() => (me.value?.role === 'owner' ? ['cashier', 'cook', 'admin', 'owner'] : ['cashier', 'cook', 'admin']));

async function load() {
  try {
    const d = await api.adminData();
    users.value = d.users;
    me.value = d.me;
  } catch (e) {
    toastError(e);
  }
}
onMounted(load);

const openNew = () => (form.value = { name: '', login: '', password: '', role: 'cashier' });
async function create() {
  try {
    await api.createUser(form.value);
    form.value = null;
    await load();
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
async function update(u, patch) {
  try {
    await api.updateUser(u.id, patch);
  } catch (e) {
    toastError(e);
  }
  await load();
}
async function savePin() {
  try {
    await api.updateUser(pinForm.value.user.id, { pin: pinForm.value.value || null });
    pinForm.value = null;
    await load();
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
async function changePw() {
  try {
    await api.updateUser(pw.value.user.id, { password: pw.value.value });
    pw.value = null;
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
</script>

<style scoped>
.tbl select { min-height: 34px; padding: 0.2rem 0.4rem; width: auto; }
.b-role { background: var(--night); color: #fff; }
</style>
