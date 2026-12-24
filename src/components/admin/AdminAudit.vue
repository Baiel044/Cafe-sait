<template>
  <section class="stack">
    <h2>{{ t('auditLog') }}</h2>
    <div class="tbl-wrap">
      <table class="tbl small">
        <thead><tr><th>{{ t('when') }}</th><th>{{ t('user') }}</th><th>{{ t('action') }}</th><th>{{ t('entity') }}</th><th>{{ t('oldValue') }}</th><th>{{ t('newValue') }}</th></tr></thead>
        <tbody>
          <tr v-for="l in log" :key="l.id" :class="{ hl: ['price_change', 'order_cancel', 'order_refund', 'pin_failed'].includes(l.action) }">
            <td class="nowrap">{{ formatDateTime(l.created_at) }}</td>
            <td>{{ l.user_name }}</td>
            <td><code>{{ l.action }}</code></td>
            <td>{{ l.entity }} {{ l.entity_id ?? '' }}</td>
            <td class="v">{{ fmt(l.old_value) }}</td>
            <td class="v">{{ fmt(l.new_value) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!log.length" class="empty">{{ t('noData') }}</p>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../../api/index.js';
import { t } from '../../i18n.js';
import { formatDateTime } from '../../utils/time.js';
import { toastError } from '../../utils/toast.js';

const log = ref([]);
onMounted(async () => {
  try {
    log.value = await api.auditLog();
  } catch (e) {
    toastError(e);
  }
});
const fmt = (v) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
</script>

<style scoped>
.v { max-width: 260px; word-break: break-word; color: var(--muted); }
tr.hl td:nth-child(3) code { background: var(--warn-soft); color: var(--warn); }
</style>
