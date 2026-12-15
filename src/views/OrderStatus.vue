<template>
  <div class="container wrap">
    <div class="row top"><router-link to="/" class="btn btn-sm">← {{ t('toMenu') }}</router-link><div class="spacer" /><LangSwitch /></div>
    <div v-if="order" class="ticket">
      <div class="head" :class="'h-' + order.status">
        <div class="lbl">{{ t('orderNo') }}</div>
        <div :key="order.status" class="number num">{{ order.order_number }}</div>
        <Transition name="swap" mode="out-in">
          <span :key="order.status" class="state">{{ t('st_' + order.status) }}</span>
        </Transition>
        <div class="orn"><Ornament :count="12" /></div>
      </div>

      <div class="inner stack">
        <ol v-if="!['cancelled', 'refunded'].includes(order.status)" class="steps" :style="{ '--p': progress }">
          <li v-for="(s, i) in flow" :key="s" :class="{ done: i <= idx, cur: i === idx && order.status !== 'paid' }">
            <span class="dot">
              <svg v-if="i < idx || order.status === 'paid'" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="nm">{{ t('st_' + s) }}</span>
            <span class="tm small num">{{ timeOf(s) }}</span>
          </li>
        </ol>

        <Transition name="swap" mode="out-in">
          <p v-if="order.status === 'ready'" key="r" class="note ok">{{ t('readyMsg') }}</p>
          <p v-else-if="order.status === 'served'" key="s" class="note">{{ t('payAtDeskMsg') }}</p>
        </Transition>

        <div>
          <div class="small muted">{{ order.type === 'dine_in' ? t('tableNo') + order.table_number : t('takeaway') }}, {{ formatDateTime(order.created_at) }}</div>
          <ul class="items">
            <li v-for="(i, k) in order.items" :key="k"><span>{{ i.item_name }} × {{ i.quantity }}</span><span class="num">{{ formatSom(i.line_total) }}</span></li>
          </ul>
          <div class="row total"><b>{{ t('total') }}</b><div class="spacer" /><b class="num sum">{{ formatSom(order.total_amount) }}</b></div>
        </div>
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
import Ornament from '../components/Ornament.vue';

const props = defineProps({ id: { type: String, required: true } });
const order = ref(null);
const notFound = ref(false);
const flow = ['accepted', 'cooking', 'ready', 'served', 'paid'];
const idx = computed(() => flow.indexOf(order.value?.status));
// Кадамдар сызыгы канчалык толгону (0..1)
const progress = computed(() => Math.max(0, idx.value) / (flow.length - 1));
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
.wrap { max-width: 520px; }
.top { margin-bottom: 1rem; }
.ticket { background: var(--surface); border-radius: 22px; box-shadow: var(--shadow-lift); overflow: hidden; animation: pop-in 0.45s var(--ease-out); }
.head { background: var(--night); color: #fff; text-align: center; padding: 1.4rem 1rem 0; transition: background 0.5s; }
.head.h-ready { background: var(--ok); }
.head.h-cancelled, .head.h-refunded { background: #5a5f78; }
.lbl { color: #c9cce0; font-weight: 700; }
.h-ready .lbl { color: #d7f5e6; }
.number { font-family: var(--font-display); font-size: clamp(4.5rem, 24vw, 6.5rem); font-weight: 700; line-height: 1; letter-spacing: -0.04em; animation: bump 0.5s var(--ease-out); }
.state { display: inline-block; margin-top: 0.5rem; background: var(--saffron); color: var(--ink); font-weight: 800; padding: 0.35rem 1rem; border-radius: 999px; }
.orn { color: var(--saffron); overflow: hidden; margin-top: 1.1rem; opacity: 0.9; }
.h-ready .orn { color: #fff; }
.inner { padding: 1.2rem 1.2rem 1.4rem; }

/* Кадамдар: сол жакта толуп бара турган сызык */
.steps { list-style: none; padding: 0; margin: 0; position: relative; }
.steps::before, .steps::after { content: ''; position: absolute; left: 15px; top: 20px; width: 2px; border-radius: 2px; }
.steps::before { bottom: 20px; background: var(--line); }
.steps::after { height: calc((100% - 40px) * var(--p)); background: var(--ok); transition: height 0.7s var(--ease-out); }
.steps li { position: relative; z-index: 1; display: grid; grid-template-columns: 32px 1fr auto; align-items: center; gap: 0.75rem; padding: 0.5rem 0; color: var(--muted); }
.dot { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: #e7e9f1; font-weight: 800; font-size: 0.85rem; transition: background 0.4s, color 0.4s; }
.dot svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 24; animation: check 0.45s var(--ease-out) both; }
@keyframes check { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }
.done { color: var(--ink); }
.done .dot { background: var(--ok); color: #fff; }
.cur .nm { font-weight: 800; }
.cur .dot { background: var(--brand); animation: pulse-ring 1.6s ease-out infinite; }
.tm { color: var(--muted); }

.note { background: var(--saffron-soft); color: var(--warn); padding: 0.8rem 0.9rem; border-radius: 12px; font-weight: 700; margin: 0; }
.note.ok { background: var(--ok-soft); color: var(--ok); font-size: 1.1rem; }
.items { list-style: none; padding: 0; margin: 0.6rem 0; }
.items li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px dashed var(--line); }
.total { font-size: 1.1rem; }
.sum { font-family: var(--font-display); font-weight: 600; }
.swap-enter-active, .swap-leave-active { transition: opacity 0.2s, transform 0.3s var(--ease-spring); }
.swap-enter-from, .swap-leave-to { opacity: 0; transform: scale(0.85); }
</style>
