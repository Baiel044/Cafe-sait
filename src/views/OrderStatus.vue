<template>
  <div class="container wrap">
    <div class="row top"><router-link to="/" class="btn btn-sm">← {{ t('toMenu') }}</router-link><div class="spacer" /><LangSwitch /></div>
    <div v-if="order" class="card stack">
      <div class="center">
        <div class="muted">{{ t('orderNo') }}</div>
        <div class="number num">{{ order.order_number }}</div>
        <span class="badge big" :class="'b-' + order.status">{{ t('st_' + order.status) }}</span>
      </div>

      <ol v-if="!['cancelled', 'refunded'].includes(order.status)" class="steps">
        <li v-for="(s, i) in flow" :key="s" :class="{ done: i <= idx, cur: i === idx }">
          <span class="dot">{{ i < idx || order.status === 'paid' ? '✓' : i + 1 }}</span>
          <span>{{ t('st_' + s) }}</span>
          <span class="small muted">{{ timeOf(s) }}</span>
        </li>
      </ol>

      <p v-if="order.status === 'ready'" class="note ok">🔔 {{ t('readyMsg') }}</p>
      <p v-if="order.status === 'served'" class="note">{{ t('payAtDeskMsg') }}</p>

      <div>
        <div class="small muted">{{ order.type === 'dine_in' ? t('tableNo') + order.table_number : t('takeaway') }} · {{ formatDateTime(order.created_at) }}</div>
        <ul class="items">
          <li v-for="(i, k) in order.items" :key="k"><span>{{ i.item_name }} × {{ i.quantity }}</span><span class="num">{{ formatSom(i.line_total) }}</span></li>
        </ul>
        <div class="row total"><b>{{ t('total') }}</b><div class="spacer" /><b class="num">{{ formatSom(order.total_amount) }}</b></div>
      </div>
    </div>
    <p v-else-if="notFound" class="empty">{{ t('error') }}: order not found</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { api, realtime } from '../api/index.js';
import { t } from '../i18n.js';
import { formatSom } from '../utils/money.js';
import { formatDateTime, formatTime } from '../utils/time.js';
import { beep } from '../utils/sound.js';
import LangSwitch from '../components/LangSwitch.vue';

const props = defineProps({ id: { type: String, required: true } });
const order = ref(null);
const notFound = ref(false);
const flow = ['accepted', 'cooking', 'ready', 'served', 'paid'];
const idx = computed(() => flow.indexOf(order.value?.status));
const timeOf = (s) => {
  const h = order.value?.status_history?.find((x) => x.status === s);
  return h ? formatTime(h.at) : '';
};

async function load() {
  try {
    const prev = order.value?.status;
    order.value = await api.getOrderStatus(props.id);
    if (prev && prev !== 'ready' && order.value.status === 'ready') beep(3);
  } catch {
    notFound.value = true;
  }
}

const offs = [];
onMounted(() => {
  load();
  offs.push(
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
.wrap { max-width: 560px; }
.top { margin-bottom: 1rem; }
.center { text-align: center; }
.number { font-size: 3.5rem; font-weight: 900; letter-spacing: 0.02em; color: var(--brand); line-height: 1.1; }
.number::before { content: '№'; font-size: 1.6rem; vertical-align: super; margin-right: 0.1rem; }
.badge.big { font-size: 1rem; padding: 0.35rem 0.9rem; }
.steps { list-style: none; padding: 0; margin: 0; }
.steps li { display: grid; grid-template-columns: 32px 1fr auto; align-items: center; gap: 0.6rem; padding: 0.45rem 0; color: var(--muted); }
.steps .dot { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #eee4da; font-weight: 700; font-size: 0.85rem; }
.steps li.done { color: var(--ink); }
.steps li.done .dot { background: var(--ok); color: #fff; }
.steps li.cur { font-weight: 700; }
.steps li.cur .dot { box-shadow: 0 0 0 4px var(--ok-soft); }
.note { background: var(--warn-soft); color: var(--warn); padding: 0.7rem; border-radius: 10px; font-weight: 600; }
.note.ok { background: var(--ok-soft); color: var(--ok); font-size: 1.1rem; }
.items { list-style: none; padding: 0; margin: 0.5rem 0; }
.items li { display: flex; justify-content: space-between; padding: 0.3rem 0; border-bottom: 1px dashed var(--line); }
.total { font-size: 1.1rem; }
</style>
