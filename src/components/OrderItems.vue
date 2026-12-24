<template>
  <ul class="oi">
    <li v-for="(i, k) in items" :key="k">
      <span class="q num">{{ i.quantity }}×</span>
      <span class="n">{{ loc(i, 'item_name') }}</span>
      <span v-if="showPrice" class="p num">{{ formatSom(i.line_total, false) }}</span>
    </li>
  </ul>
</template>

<script setup>
import { loc } from '../i18n.js';
import { formatSom } from '../utils/money.js';
defineProps({ items: { type: Array, required: true }, showPrice: { type: Boolean, default: true } });
</script>

<style scoped>
.oi { list-style: none; padding: 0; margin: 0.4rem 0; }
.oi li { display: flex; gap: 0.4rem; padding: 0.15rem 0; }
.q { font-weight: 800; min-width: 2rem; }
.n { flex: 1; }
.p { color: var(--muted); }
</style>
