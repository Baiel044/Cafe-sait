<template>
  <form v-if="s" class="grid grid-2" @submit.prevent="save">
    <section class="card stack">
      <h2>{{ t('settings') }}</h2>
      <label class="field"><span>{{ t('cafeName') }}</span><input v-model="s.name" type="text" /></label>
      <label class="field"><span>{{ t('address') }}</span><input v-model="s.address" type="text" /></label>
      <label class="field"><span>{{ t('hours') }}</span><input v-model="s.hours" type="text" /><small class="muted">{{ hours ? t('hoursOn', hours) : t('hoursOff') }}</small></label>
      <label class="field"><span>{{ t('phone') }}</span><input v-model="s.phone" type="tel" /></label>
      <div class="field">
        <span>{{ t('logo') }}</span>
        <div class="row">
          <div class="logo"><img v-if="isImg(s.logo)" :src="s.logo" alt="" /><span v-else>{{ s.logo }}</span></div>
          <input v-if="!isImg(s.logo)" v-model="s.logo" type="text" class="emoji" maxlength="4" />
          <input type="file" accept="image/*" @change="onImg($event, 'logo', 160)" />
          <button v-if="isImg(s.logo)" type="button" class="btn btn-sm" @click="s.logo = '☕'">✕</button>
        </div>
      </div>
    </section>

    <section class="card stack">
      <h2>{{ t('orders') }}</h2>
      <label class="toggle" :class="{ off: !s.accepting_orders }">
        <input v-model="s.accepting_orders" type="checkbox" class="sw" />
        <b>{{ t('acceptingOrders') }}</b>
      </label>
      <label class="row"><input v-model="s.hide_unavailable" type="checkbox" class="sw" /> {{ t('hideUnavailable') }}</label>
      <label class="field"><span>{{ t('kitchenAlert') }}</span><input v-model.number="s.kitchen_alert_minutes" type="number" min="1" max="240" /></label>
      <label class="field"><span>{{ t('dayStart') }} (0–12)</span><input v-model.number="s.day_start_hour" type="number" min="0" max="12" /></label>
      <div class="field">
        <span>{{ t('paymentQr') }}</span>
        <div class="row">
          <img :src="s.payment_qr_image || genQr" alt="QR" class="qr" />
          <div class="stack grow">
            <input type="file" accept="image/*" @change="onImg($event, 'payment_qr_image', 600)" />
            <button v-if="s.payment_qr_image" type="button" class="btn btn-sm" @click="s.payment_qr_image = null">✕</button>
            <input v-if="!s.payment_qr_image" v-model="s.payment_qr_text" type="text" />
          </div>
        </div>
      </div>
    </section>

    <div class="row full">
      <button v-if="api.resetDemo" class="btn btn-danger" type="button" @click="reset">{{ t('resetDemo') }}</button>
      <div class="spacer" />
      <button class="btn btn-primary btn-lg">{{ t('save') }}</button>
    </div>
  </form>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { qrDataUrl } from '../../utils/qr.js';
import { toast, toastError } from '../../utils/toast.js';
import { useAuth } from '../../stores/auth.js';
import { useRouter } from 'vue-router';
import { parseHours } from '../../../shared/hours.js';
import { setCafeName } from '../../utils/cafe.js';

const s = ref(null);
const hours = computed(() => parseHours(s.value?.hours));
const isImg = (v) => typeof v === 'string' && (v.startsWith('data:') || v.startsWith('/uploads/') || v.startsWith('https://'));
const genQr = ref('');
const auth = useAuth();
const router = useRouter();

onMounted(async () => {
  try {
    s.value = (await api.adminData()).settings;
  } catch (e) {
    toastError(e);
  }
});
watch(() => s.value?.payment_qr_text, async (v) => (genQr.value = v ? await qrDataUrl(v, 300) : ''));

async function onImg(e, key, size) {
  const f = e.target.files?.[0];
  if (!f) return;
  if (f.size > 2 * 1024 * 1024) return toast(t('imageTooBig'), true);
  try {
    s.value[key] = await api.uploadImage(f, size);
  } catch (err) {
    toastError(err);
  }
}

async function save() {
  try {
    s.value = await api.saveSettings(s.value);
    setCafeName(s.value.name);
    toast('✓ ' + t('save'));
  } catch (e) {
    toastError(e);
  }
}

async function reset() {
  if (!confirm(t('confirmReset'))) return;
  await api.resetDemo();
  localStorage.removeItem('cafe-cart');
  localStorage.removeItem('cafe-last-order');
  auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.full { grid-column: 1 / -1; }
.logo { width: 56px; height: 56px; border-radius: 12px; background: var(--brand-soft); display: grid; place-items: center; font-size: 2rem; overflow: hidden; }
.logo img { width: 100%; height: 100%; object-fit: cover; }
.emoji { width: 70px !important; text-align: center; }
.qr { width: 120px; height: 120px; border: 1px solid var(--line); border-radius: 8px; }
.grow { flex: 1; min-width: 160px; }
.toggle { display: flex; align-items: center; gap: 0.6rem; padding: 0.8rem; border-radius: 12px; background: var(--ok-soft); color: var(--ok); cursor: pointer; }
.toggle.off { background: var(--danger-soft); color: var(--danger); }
</style>
