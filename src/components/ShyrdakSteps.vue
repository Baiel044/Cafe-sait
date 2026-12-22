<template>
  <!-- Заказдын жолу шырдак болуп тигилет: бүткөн кадамдын оюму толук, кийинкисинин сызыгы кыймылда -->
  <svg class="steps" viewBox="0 0 360 70" role="img" :aria-label="label">
    <rect class="base" width="360" height="70" />
    <g v-for="i in count" :key="i" :transform="`translate(${(i - 1) * 72} 0)`" :class="{ on: i <= sewn, next: working && i === sewn + 1 }" :style="{ '--wait': first ? (i - 1) * 180 + 'ms' : '0ms' }">
      <path class="plan" :d="HORN" transform="translate(36 70) scale(0.93)" />
      <rect class="felt" :width="i < count ? 73 : 72" height="70" />
      <g transform="translate(36 70) scale(0.93)">
        <path class="cord" pathLength="1" :d="HORN" />
        <path class="cut" pathLength="1" :d="HORN" />
      </g>
    </g>
  </svg>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue';
import { HORN } from '../utils/ornament.js';

const props = defineProps({
  done: { type: Number, required: true }, // канча кадам бүттү
  count: { type: Number, default: 5 },
  working: { type: Boolean, default: false }, // кийинки кадам азыр жүрүп жатабы
  label: { type: String, default: '' },
});
// Барак ачылганда бүткөн кадамдар бирден тигилет, андан кийин жаңысы гана
const sewn = ref(0);
const first = ref(true);
onMounted(() => requestAnimationFrame(() => requestAnimationFrame(() => (sewn.value = props.done))));
watch(
  () => props.done,
  (v) => {
    first.value = false;
    sewn.value = v;
  },
);
</script>

<style scoped>
.steps { display: block; width: 100%; border-radius: 8px; }
path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.base { fill: var(--steps-base, #282d4d); }
.plan { stroke: var(--steps-plan, #8a90b5); stroke-width: 1.8; stroke-dasharray: 4 5; }
.felt { fill: var(--brand); transform: scaleX(0); transform-origin: 0 0; transition: transform 0.45s var(--ease-out) var(--wait); }
.cord, .cut { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 0.8s ease-in-out calc(var(--wait) + 0.3s), opacity 0.01s linear calc(var(--wait) + 0.3s); }
.cord { stroke: var(--saffron); stroke-width: 11; }
.cut { stroke: var(--night); stroke-width: 7.5; }
.on .felt { transform: none; }
.on .cord, .on .cut { stroke-dashoffset: 0; opacity: 1; }
.next .plan { stroke: var(--steps-now, var(--saffron)); stroke-width: 2.4; animation: stitch 1.4s linear infinite; }
@keyframes stitch { to { stroke-dashoffset: -18; } }
</style>
