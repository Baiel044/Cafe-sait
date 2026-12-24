<template>
  <div class="grid grid-2">
    <section class="card stack">
      <h2>Telegram</h2>
      <p v-if="!api.telegram" class="warnbox">{{ t('tgDemo') }}</p>
      <template v-else-if="st">
        <p v-if="!st.enabled" class="warnbox">{{ t('tgNoToken') }}</p>
        <div v-for="k in ['owner', 'staff']" v-else :key="k" class="chat">
          <div class="row">
            <b>{{ t('tg_' + k) }}</b>
            <span class="badge" :class="st[k + '_linked'] ? 'b-ready' : 'b-served'">{{ t(st[k + '_linked'] ? 'tgOn' : 'tgOff') }}</span>
            <div class="spacer" />
            <button v-if="st[k + '_linked']" class="btn btn-sm" @click="run(() => api.telegram.unlink(k))">{{ t('tgUnlink') }}</button>
            <button v-else class="btn btn-sm btn-primary" :disabled="busy" @click="link(k)">{{ t('tgLink') }}</button>
          </div>
          <p class="small muted">{{ t('tg_' + k + '_hint') }}</p>
          <ol v-if="links[k] && !st[k + '_linked']" class="steps">
            <li><a :href="links[k]" target="_blank" rel="noopener">{{ t('tgOpen') }}</a>. {{ t('tg_' + k + '_step') }}</li>
            <li>{{ t('tgThen') }} <button class="btn btn-sm btn-ok" :disabled="busy" @click="run(() => api.telegram.check(k))">{{ t('tgCheck') }}</button></li>
          </ol>
        </div>
        <form v-if="st.enabled && st.owner_linked" class="stack" @submit.prevent="run(() => api.telegram.save({ report_at: st.report_at }))">
          <label class="field"><span>{{ t('tgTime') }}</span><input v-model="st.report_at" type="time" required /><small class="muted">{{ t('tgTimeHint') }}</small></label>
          <div class="row"><button class="btn btn-primary">{{ t('save') }}</button><button type="button" class="btn" :disabled="busy" @click="run(() => api.telegram.sendNow())">{{ t('tgNow') }}</button></div>
        </form>
      </template>
    </section>
    <section class="card stack">
      <h2>{{ t('tgPreview') }}</h2>
      <pre v-if="sample" class="msg">{{ sample }}</pre>
      <pre class="msg">{{ cancelSample }}</pre>
      <pre class="msg">{{ callText({ table_number: 4, kind: 'waiter' }) }}</pre>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { dayKey } from '../../utils/time.js';
import { toast, toastError } from '../../utils/toast.js';
import { dailyText, cancelText, callText } from '../../../shared/telegram.js';

const props = defineProps({ cafe: { type: String, default: '' } });
const st = ref(null);
const links = reactive({});
const busy = ref(false);
const sample = ref('');
const cancelSample = cancelText({
  order: { order_number: '007', total_amount: 280, type: 'dine_in', table_number: 4, items: [{ item_name: 'Лагман', quantity: 1 }] },
  was: 'served', reason: 'Кардар кетип калды', by: 'Айгүл', approver: 'Админ',
});

onMounted(async () => {
  try {
    if (api.telegram) st.value = await api.telegram.status();
    const day = dayKey(Date.now(), (await api.settings()).day_start_hour);
    sample.value = dailyText({ cafe: props.cafe, day, ...(await api.reportRange(day, day)) });
  } catch (e) {
    toastError(e);
  }
});

async function run(fn) {
  busy.value = true;
  try {
    st.value = (await fn()) || st.value;
    toast('✓');
  } catch (e) {
    toastError(e);
  } finally {
    busy.value = false;
  }
}
async function link(k) {
  busy.value = true;
  try {
    links[k] = (await api.telegram.link(k)).url;
  } catch (e) {
    toastError(e);
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.chat { border-top: 1px solid var(--line); padding-top: 0.8rem; }
.steps { margin: 0.4rem 0 0; padding-left: 1.2rem; display: grid; gap: 0.5rem; }
.warnbox { background: var(--warn-soft); color: var(--warn); padding: 0.7rem 0.9rem; border-radius: 10px; margin: 0; }
.msg { margin: 0.6rem 0 0; padding: 0.8rem 1rem; border-radius: 4px 14px 14px; background: var(--bg); font: inherit; font-size: 0.95rem; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
