<template>
  <ul v-if="rows.length" class="bars">
    <li v-for="r in rows" :key="r.name">
      <div class="top"><span>{{ r.name }}</span><b class="num nowrap">{{ r.text }}</b></div>
      <div class="track" aria-hidden="true"><i :style="{ width: (max ? (r.value / max) * 100 : 0) + '%' }"></i></div>
    </li>
  </ul>
  <p v-else class="empty">{{ t('noData') }}</p>
</template>

<script setup>
import { computed } from 'vue';
import { t } from '../../i18n.js';

const props = defineProps({ rows: { type: Array, required: true } }); // [{ name, value, text }]
const max = computed(() => Math.max(0, ...props.rows.map((r) => r.value)));
</script>

<style scoped>
.bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; }
.top { display: flex; justify-content: space-between; gap: 1rem; font-size: 0.92rem; }
.top b { font-weight: 600; }
.track { height: 6px; margin-top: 0.3rem; background: var(--raised); border-radius: 2px; }
.track i { display: block; height: 100%; background: var(--accent); border-radius: 2px; }
</style>
