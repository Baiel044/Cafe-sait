<template>
  <!-- Стол QR'ы менен отурган кардар үчүн: официантты чакыруу жана эсеп суроо -->
  <div v-if="ready" class="calls" role="group" :aria-label="t('tableWord')">
    <button v-for="k in ['waiter', 'bill']" :key="k" type="button" :class="{ sent: isSent(k) }" :disabled="isSent(k) || busy" @click="call(k)">
      <svg v-if="isSent(k)" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      <svg v-else-if="k === 'waiter'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16M6 18a6 6 0 0 1 12 0M12 12V9M10 9h4" /></svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l2-1.3 2 1.3 2-1.3 2 1.3 2-1.3 2 1.3v-17zM9 8.5h6M9 12.5h6" /></svg>
      <span aria-live="polite">{{ t(isSent(k) ? 'call_sent_' + k : 'call_' + k) }}</span>
    </button>
  </div>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue';
import { api, realtime } from '../api/index.js';
import { t } from '../i18n.js';
import { toastError } from '../utils/toast.js';

const props = defineProps({ token: { type: String, required: true } });
const list = ref([]);
const ready = ref(false); // QR эскирсе, баскычтар чыкпайт
const busy = ref(false);
const isSent = (kind) => list.value.some((c) => c.kind === kind);

async function load() {
  try {
    list.value = await api.tableCalls(props.token);
    ready.value = true;
  } catch (e) {
    if (e.status === 404) ready.value = false;
  }
}
async function call(kind) {
  busy.value = true;
  try {
    const c = await api.createCall({ table_token: props.token, kind });
    list.value = [...list.value.filter((x) => x.kind !== kind), c];
  } catch (e) {
    toastError(e);
  } finally {
    busy.value = false;
  }
}

watch(() => props.token, load, { immediate: true });
const offs = [
  realtime.on('table:call_done', (d) => (list.value = list.value.filter((c) => c.id !== d.id))),
  realtime.on('sync', load),
];
onUnmounted(() => offs.forEach((f) => f()));
</script>

<style scoped>
.calls { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
button { display: flex; align-items: center; justify-content: center; gap: 0.45rem; min-height: 48px; padding: 0.4rem 0.6rem; border: 1.5px solid var(--night); border-radius: 12px; background: #fff; color: var(--ink); font: inherit; font-size: 0.92rem; font-weight: 700; line-height: 1.15; text-align: left; cursor: pointer; }
button svg { flex: none; width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
button.sent { border-color: transparent; background: var(--ok-soft); color: var(--ok); cursor: default; }
button:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
</style>
