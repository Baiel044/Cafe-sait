<template>
  <div class="kitchen">
    <StaffBar :title="t('kitchen')">
      <button v-if="!soundOk" class="btn btn-sm" @click="enableSound">🔔 {{ t('soundOn') }}</button>
      <span class="clock num">{{ formatTime(now) }}</span>
    </StaffBar>
    <p v-if="!orders.length" class="empty big">👨‍🍳 {{ t('noOrders') }}</p>
    <div class="board">
      <article
        v-for="o in orders"
        :key="o.id"
        class="kcard"
        :class="{ late: isLate(o), cooking: o.status === 'cooking', fresh: fresh.has(o.id) }"
      >
        <header>
          <b class="no">№{{ o.order_number }}</b>
          <span class="where">{{ o.type === 'dine_in' ? '🍽 ' + t('tableNo') + o.table_number : '🥡 ' + t('takeaway') }}</span>
        </header>
        <div class="timer num">⏱ {{ formatDuration(now - o.created_at) }}</div>
        <span class="badge" :class="o.status === 'accepted' ? 'b-accepted' : 'b-cooking'">{{ o.status === 'accepted' ? t('st_new') : t('st_cooking') }}</span>
        <ul class="items">
          <li v-for="(i, k) in o.items" :key="k"><b class="num">{{ i.quantity }}×</b> {{ loc(i, 'item_name') }}</li>
        </ul>
        <p v-if="o.comment" class="comment">💬 {{ o.comment }}</p>
        <div class="actions">
          <button v-if="o.status === 'accepted'" class="btn btn-lg" @click="setStatus(o, 'cooking')">🔥 {{ t('start') }}</button>
          <button class="btn btn-ok btn-lg" @click="setStatus(o, 'ready')">✓ {{ t('ready') }}</button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue';
import { api, realtime } from '../api/index.js';
import { t, loc } from '../i18n.js';
import { formatTime, formatDuration } from '../utils/time.js';
import { beep, unlockSound } from '../utils/sound.js';
import { toastError } from '../utils/toast.js';
import StaffBar from '../components/StaffBar.vue';

const orders = ref([]);
const now = ref(Date.now());
const alertMin = ref(15);
const soundOk = ref(false);
const fresh = reactive(new Set());

// Кухня экранында баалар жана суммалар жок (сервер аларды жибербейт)
async function load() {
  try {
    const list = await api.listOrders({ status: 'accepted,cooking' });
    // FIFO: эң эскиси сол жакта
    orders.value = list.sort((a, b) => a.created_at - b.created_at);
  } catch (e) {
    toastError(e);
  }
}

const isLate = (o) => now.value - o.created_at > alertMin.value * 60_000;

async function setStatus(o, status) {
  try {
    await api.setOrderStatus(o.id, status);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function enableSound() {
  soundOk.value = unlockSound();
  beep(1);
}

function arrived(id) {
  load();
  beep(2);
  fresh.add(id);
  setTimeout(() => fresh.delete(id), 10000);
}

const offs = [];
let timer;
onMounted(async () => {
  load();
  soundOk.value = unlockSound();
  try {
    alertMin.value = (await api.settings()).kitchen_alert_minutes || 15;
  } catch {
    /* */
  }
  timer = setInterval(() => (now.value = Date.now()), 1000);
  offs.push(
    realtime.on('order:new', (d) => d.status !== 'pending' && arrived(d.id)),
    // Кассир «Алып кетүүнү» ырастаганда заказ кухняга ушул жол менен келет
    realtime.on('order:status', (d) => {
      if (d.status === 'accepted' && !orders.value.some((o) => o.id === d.id)) arrived(d.id);
      else load();
    }),
    realtime.on('sync', load),
    realtime.on('menu:updated', async () => {
      try {
        alertMin.value = (await api.settings()).kitchen_alert_minutes || 15;
      } catch {
        /* */
      }
    }),
  );
});
onUnmounted(() => {
  clearInterval(timer);
  offs.forEach((f) => f());
});
</script>

<style scoped>
.kitchen { min-height: 100vh; background: #14172b; color: #eef0f8; }
.clock { font-weight: 800; font-size: 1.1rem; }
.big { font-size: 1.4rem; color: #9aa0c0; padding-top: 4rem; }
.board { display: flex; gap: 1rem; padding: 1rem; overflow-x: auto; align-items: flex-start; min-height: calc(100vh - 60px); }
.kcard { flex: 0 0 280px; background: var(--night-2); border: 2px solid #3a4068; animation: pop-in 0.35s var(--ease-out); border-radius: 16px; padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
.kcard.cooking { border-color: #8e6ad8; }
.kcard.late { border-color: #e74c3c; background: #4a1d17; }
.kcard.fresh { animation: pop 0.8s ease-in-out 4; }
@keyframes pop { 50% { box-shadow: 0 0 0 6px rgba(255, 196, 0, 0.6); } }
header { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; }
.no { font-family: var(--font-display); font-size: 1.7rem; font-weight: 700; }
.where { font-weight: 700; color: var(--saffron); }
.timer { font-size: 1.5rem; font-weight: 800; }
.late .timer { color: #ff8a7a; }
.items { list-style: none; margin: 0.3rem 0; padding: 0; font-size: 1.15rem; }
.items li { padding: 0.3rem 0; border-bottom: 1px dashed #3a4068; }
.comment { background: #4a3c12; color: #ffe1a1; padding: 0.5rem; border-radius: 8px; margin: 0; font-weight: 600; }
.actions { display: flex; flex-direction: column; gap: 0.5rem; margin-top: auto; }
.actions .btn:not(.btn-ok) { background: #343a62; color: #fff; border-color: #4a5185; }
</style>
