<template>
  <!-- Шырдактын жээги: кызыл кийизге кыюлган кочкор мүйүз, четине шафран жээк (жийек) тигилген.
       Үстүнкү жана астыңкы мүйүздөр бири-биринин арасына кирет. -->
  <svg class="felt" :class="{ unroll }" width="100%" :height="height" aria-hidden="true" focusable="false">
    <defs>
      <path :id="id + 'h'" :d="HORN" />
      <pattern :id="id" width="112" height="76" patternUnits="userSpaceOnUse" :patternTransform="`scale(${height / 76})`">
        <g v-for="layer in ['cord', 'cut']" :key="layer" :class="layer">
          <use :href="`#${id}h`" x="56" y="76" />
          <g transform="scale(1 -1)"><use :href="`#${id}h`" x="0" y="0" /><use :href="`#${id}h`" x="112" y="0" /></g>
        </g>
      </pattern>
    </defs>
    <rect width="100%" :height="height" :fill="`url(#${id})`" />
  </svg>
</template>

<script setup>
import { useId } from 'vue';
import { HORN } from '../utils/ornament.js';

defineProps({
  height: { type: Number, default: 76 },
  // Барак ачылганда шырдак жайылгандай солдон оңго ачылат
  unroll: { type: Boolean, default: false },
});
const id = 'felt' + useId();
</script>

<style scoped>
.felt { display: block; background: var(--brand); stroke: none; }
g { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.cord { stroke: var(--saffron); stroke-width: 11; }
.cut { stroke: var(--night); stroke-width: 7.5; }
.unroll { animation: unroll 0.9s var(--ease-out) both; }
@keyframes unroll { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
</style>
