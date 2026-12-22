<template>
  <span class="trend" :class="tone">
    <svg v-if="value" viewBox="0 0 24 24" aria-hidden="true"><path :d="value > 0 ? 'M12 19V5m-6 6 6-6 6 6' : 'M12 5v14m-6-6 6 6 6-6'" /></svg>
    <span v-if="value" class="vh">{{ value > 0 ? t('up') : t('down') }}</span>
    <template v-if="value === null">{{ t('percentNA') }}</template>
    <template v-else>{{ Math.abs(value).toFixed(1).replace('.', ',') }}{{ unit === '%' ? '%' : '\u00a0' + unit }}</template>
  </span>
</template>

<script setup>
import { computed } from 'vue';
import { t } from '../../i18n.js';

const props = defineProps({
  value: { type: Number, default: null }, // null — салыштырууга мурунку маалымат жок
  unit: { type: String, default: '%' },
  inverse: { type: Boolean, default: false }, // өсүшү жаман көрсөткүчтөр үчүн
});
const tone = computed(() => (!props.value ? '' : props.value > 0 !== props.inverse ? 'good' : 'poor'));
</script>

<style scoped>
.trend { display: inline-flex; align-items: center; gap: 0.2rem; flex: none; white-space: nowrap; padding: 0.1rem 0.4rem; border: 1px solid var(--line); border-radius: 6px; font-size: 0.78rem; font-weight: 500; color: var(--muted); }
.trend.good { color: var(--ok); border-color: rgba(74, 222, 128, 0.3); }
.trend.poor { color: var(--danger); border-color: rgba(248, 113, 113, 0.3); }
svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
