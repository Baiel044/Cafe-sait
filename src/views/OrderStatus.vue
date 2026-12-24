<template>
  <div class="page">
    <header class="head" :class="order && 'h-' + order.status">
      <div class="wrap">
        <div class="top">
          <router-link to="/" class="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>{{ t('toMenu') }}</router-link>
          <LangSwitch />
        </div>
        <template v-if="order">
          <p class="meta"><span class="num">{{ t('orderNo') }}{{ order.order_number }}</span><span class="num">{{ order.type === 'dine_in' ? `${t('tableWord')} ${order.table_number}` : t('takeaway') }}</span></p>
          <div class="now" aria-live="polite">
            <Transition name="swap" mode="out-in">
              <div :key="order.status">
                <h1>{{ t('now_' + order.status) }}</h1>
                <p v-if="hint">{{ hint }}</p>
              </div>
            </Transition>
          </div>
          <ShyrdakSteps v-if="idx >= 0 || order.status === 'pending'" :done="idx + 1" :working="['accepted', 'cooking'].includes(order.status)" :label="`${t('orderSteps')}: ${idx + 1} / ${flow.length}, ${t('st_' + order.status)}`" />
        </template>
        <h1 v-else-if="notFound" class="lost">{{ t('orderNotFound') }}</h1>
      </div>
    </header>

    <main v-if="order" class="wrap body">
      <p v-if="prepaid" class="paid-ok">✓ {{ t('prepaid') }}</p>
      <section v-else-if="canPay" class="pay">
        <button v-if="!showQr" type="button" class="btn btn-block btn-lg" @click="wantQr = true">{{ t('payQrTitle') }}</button>
        <template v-else>
          <h2>{{ t('payQrTitle') }}</h2>
          <a class="qr" :href="qrSrc" download="qr.png" :aria-label="t('saveQr')"><img :src="qrSrc" alt="QR" width="220" height="220" /></a>
          <p v-if="order.payment_claimed_at" class="claimed" role="status">{{ t('payClaimed') }}</p>
          <template v-else>
            <p>{{ t('payQrMsg', { sum: formatSom(order.total_amount) }) }}</p>
            <button type="button" class="btn btn-primary btn-block btn-lg" :disabled="busy" @click="claim">{{ t('iPaid') }}</button>
          </template>
        </template>
      </section>

      <TableCalls v-if="tableToken && order.type === 'dine_in'" :token="tableToken" class="calls-row" />
      <ul class="items">
        <li v-for="(i, k) in order.items" :key="k"><span>{{ loc(i, 'item_name') }} × {{ i.quantity }}</span><b class="num">{{ formatSom(i.line_total) }}</b></li>
      </ul>
      <p class="total"><b>{{ t('total') }}</b><span class="sum num">{{ formatSom(order.total_amount) }}</span></p>

      <ol class="log">
        <li v-for="h in order.status_history" :key="h.status + h.at"><span class="num">{{ formatTime(h.at) }}</span>{{ t('st_' + h.status) }}</li>
      </ol>
      <router-link to="/" class="btn btn-block btn-lg">{{ t('orderMore') }}</router-link>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { api, realtime } from '../api/index.js';
import { t, loc } from '../i18n.js';
import { qrDataUrl } from '../utils/qr.js';
import { toastError } from '../utils/toast.js';
import { setCafeName } from '../utils/cafe.js';
import { isFinished, forgetLastOrder } from '../utils/lastOrder.js';
import { formatSom } from '../utils/money.js';
import { formatTime } from '../utils/time.js';
import { beep } from '../utils/sound.js';
import LangSwitch from '../components/LangSwitch.vue';
import TableCalls from '../components/TableCalls.vue';
import ShyrdakSteps from '../components/ShyrdakSteps.vue';

// Ушул өтмөктө сканерленген стол (меню барагы сактайт)
const tableToken = sessionStorage.getItem('cafe-table-token');
const props = defineProps({ id: { type: String, required: true } });
const order = ref(null);
const notFound = ref(false);
const flow = ['accepted', 'cooking', 'ready', 'served', 'paid'];
const idx = computed(() => flow.indexOf(order.value?.status));
const hint = computed(() => {
  const st = order.value?.status;
  if (st === 'served') return order.value.payment_claimed_at ? '' : t('payAtDeskMsg');
  if (st === 'refunded') return t('next_cancelled');
  return ['pending', 'accepted', 'cooking', 'ready', 'cancelled'].includes(st) ? t('next_' + st) : '';
});

// ---- QR-төлөм: заказ жабылганга чейин ушул баракта турат ----
const cafe = ref(null);
const qrSrc = ref('');
const wantQr = ref(false);
const busy = ref(false);
const prepaid = computed(() => !!order.value?.paid_at && !['refunded', 'paid'].includes(order.value.status));
const canPay = computed(() => !!qrSrc.value && !order.value.paid_at && !isFinished(order.value.status));
const showQr = computed(() => wantQr.value || order.value.payment_method === 'qr');
async function loadQr() {
  try {
    cafe.value = (await api.getMenu()).cafe;
    setCafeName(cafe.value.name);
    const { payment_qr_image: img, payment_qr_text: text } = cafe.value;
    qrSrc.value = img || (text ? await qrDataUrl(text, 440) : '');
  } catch {
    /* QR'сыз деле заказдын абалы көрүнөт */
  }
}
async function claim() {
  busy.value = true;
  try {
    order.value = await api.claimPayment(props.id);
  } catch (e) {
    toastError(e);
    load();
  } finally {
    busy.value = false;
  }
}

async function load() {
  try {
    const prev = order.value?.status;
    order.value = await api.getOrderStatus(props.id);
    if (prev && prev !== 'ready' && order.value.status === 'ready') beep(3);
    if (isFinished(order.value.status)) forgetLastOrder(props.id);
  } catch (e) {
    if (e.status === 404 || !order.value) notFound.value = true;
  }
}

const offs = [];
onMounted(() => {
  load();
  loadQr();
  offs.push(
    // Алдын ала төлөм статусту өзгөртпөйт, бирок окуя ошол эле
    realtime.on('order:status', (d) => {
      if (!d.id || d.id === props.id) load();
    }),
    realtime.on('sync', load),
  );
  if (realtime.subscribeOrder) offs.push(realtime.subscribeOrder(props.id));
});
onUnmounted(() => offs.forEach((f) => f()));
</script>

<style scoped>
.wrap { max-width: 560px; margin: 0 auto; padding: 0 1rem; }
.head { background: var(--night); color: #fff; padding: calc(0.6rem + env(safe-area-inset-top)) 0 2rem; transition: background 0.5s, color 0.5s; }
.top { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
.back { display: inline-flex; align-items: center; gap: 0.3rem; min-height: 44px; margin-left: -0.35rem; color: inherit; font-weight: 700; text-decoration: none; }
.back svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.head :deep(.lang) { background: rgba(255, 255, 255, 0.1); }
.head :deep(.lang button) { color: #c9cce0; }
.head :deep(.lang button.on) { color: var(--ink); background: #fff; }
.meta { display: flex; justify-content: space-between; margin: 1.2rem 0 0; font-weight: 600; }
/* Эң узун абалга да орун калтырылат, которулганда төмөнкү бөлүк секирбейт */
.now { min-height: 12.2rem; display: flex; flex-direction: column; justify-content: center; padding: 1rem 0; }
.now h1 { font-size: clamp(1.9rem, 9.5vw, 2.8rem); font-weight: 700; line-height: 1.12; margin: 0; text-wrap: balance; }
.now p { margin: 0.7rem 0 0; font-size: 1.05rem; color: #c9cce0; }
.lost { font-size: 1.5rem; margin: 2rem 0 1rem; }

/* Даяр: бүт баш жак шафран болот, алыстан да байкалат */
.h-ready { background: var(--saffron); color: var(--ink); --steps-base: #dc9b22; --steps-plan: #7a5410; }
.h-ready .now p { color: var(--ink); }
.h-ready :deep(.lang) { background: rgba(28, 32, 56, 0.12); }
.h-ready :deep(.lang button) { color: var(--ink); }
.h-cancelled, .h-refunded { background: #4d526b; }

.body { padding-top: 1.2rem; padding-bottom: calc(2rem + env(safe-area-inset-bottom)); }
.pay { background: var(--card, #fff); border: 1px solid var(--line); border-radius: 16px; padding: 1rem; margin-bottom: 1rem; text-align: center; }
.calls-row { margin-bottom: 0.6rem; }
.pay h2 { margin: 0 0 0.6rem; font-size: 1.2rem; }
.pay p { margin: 0.7rem 0; }
.pay .qr { display: inline-block; line-height: 0; }
.pay .qr img { width: 220px; height: 220px; object-fit: contain; border-radius: 12px; background: #fff; }
.claimed, .paid-ok { background: var(--ok-soft); color: var(--ok); border-radius: 12px; padding: 0.8rem 1rem; font-weight: 700; }
.paid-ok { margin: 0 0 1rem; }
.items { list-style: none; padding: 0; margin: 0; }
.items li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.75rem 0; border-bottom: 1px solid var(--line); }
.items b { white-space: nowrap; }
.total { display: flex; justify-content: space-between; align-items: baseline; margin: 1rem 0 0; }
.sum { font-family: var(--font-display); font-weight: 700; font-size: 1.45rem; }
.log { list-style: none; padding: 0; margin: 1.6rem 0; color: var(--muted); display: grid; gap: 0.35rem; }
.log span { display: inline-block; width: 4rem; color: var(--ink); font-weight: 600; }
.swap-enter-active, .swap-leave-active { transition: opacity 0.2s, transform 0.35s var(--ease-out); }
.swap-enter-from { opacity: 0; transform: translateY(14px); }
.swap-leave-to { opacity: 0; transform: translateY(-14px); }
</style>
