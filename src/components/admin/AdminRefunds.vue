<template>
  <section class="stack">
    <div class="row">
      <h2>{{ t('refunds') }}</h2>
      <div class="spacer" />
      <input v-model="q" type="search" :placeholder="t('orderNo')" class="q" />
      <input v-model="date" type="date" class="q" />
    </div>
    <p class="small muted">{{ t('refundNeedsOwner') }}</p>
    <div class="tbl-wrap">
      <table class="tbl">
        <thead><tr><th>№</th><th>{{ t('time') }}</th><th>{{ t('customer') }}</th><th>{{ t('items') }}</th><th class="right">{{ t('sum') }}</th><th>{{ t('status') }}</th><th></th></tr></thead>
        <tbody>
          <tr v-for="o in list" :key="o.id">
            <td><b>{{ o.order_number }}</b></td>
            <td class="nowrap">{{ formatTime(o.created_at) }}</td>
            <td>{{ o.customer_name || t('walkIn') }}</td>
            <td class="small">{{ o.items.map((i) => i.item_name + '×' + i.quantity).join(', ') }}</td>
            <td class="right num">{{ formatSom(o.total_amount) }}</td>
            <td>
              <span class="badge" :class="'b-' + o.status">{{ t('st_' + o.status) }}</span>
              <div v-if="o.cancel_reason" class="small muted">{{ o.cancel_reason }}</div>
            </td>
            <td><button v-if="refundable(o)" class="btn btn-sm btn-danger" @click="start(o)">↩ {{ t('refunds') }}</button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!list.length" class="empty">{{ t('noOrders') }}</p>
    </div>

    <div v-if="cur" class="modal-bg" @click.self="cur = null">
      <form class="modal stack" @submit.prevent="doRefund">
        <h2>↩ {{ t('refunds') }} — №{{ cur.order_number }} · {{ formatSom(cur.total_amount) }}</h2>
        <label class="field"><span>{{ t('reason') }} *</span><textarea v-model="reason" required minlength="3"></textarea></label>
        <div class="row"><div class="spacer" /><button type="button" class="btn" @click="cur = null">{{ t('close') }}</button><button class="btn btn-danger" :disabled="reason.trim().length < 3">↩ {{ t('refunds') }}</button></div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { formatSom } from '../../utils/money.js';
import { formatTime, dayKey } from '../../utils/time.js';
import { toast, toastError } from '../../utils/toast.js';

const orders = ref([]);
const q = ref('');
const date = ref(dayKey(Date.now()));
const cur = ref(null);
const reason = ref('');

async function load() {
  try {
    orders.value = (await api.listOrders({ date: date.value })).reverse();
  } catch (e) {
    toastError(e);
  }
}
onMounted(load);
watch(date, load);

const list = computed(() => orders.value.filter((o) => !q.value || o.order_number.includes(q.value.replace(/\D/g, ''))));
const refundable = (o) => !!o.paid_at && !['refunded', 'cancelled'].includes(o.status);
function start(o) {
  cur.value = o;
  reason.value = '';
}
async function doRefund() {
  try {
    await api.refundOrder(cur.value.id, reason.value);
    cur.value = null;
    await load();
    toast('✓');
  } catch (e) {
    toastError(e);
  }
}
</script>

<style scoped>
.q { width: auto; max-width: 180px; }
</style>
