<template>
  <!-- Шырдактын жээги: кызыл кийизге кыюлган кочкор мүйүз, четине шафран жээк (жийек) тигилген.
       Үстүнкү жана астыңкы мүйүздөр бири-биринин арасына кирет. -->
  <svg class="felt" width="100%" height="76" aria-hidden="true" focusable="false">
    <defs>
      <path :id="id + 'h'" d="M0 0V-22C0 -40 24 -46 31 -33C37 -22 28 -12 19 -17M0 -22C0 -40 -24 -46 -31 -33C-37 -22 -28 -12 -19 -17" />
      <pattern :id="id" width="112" height="76" patternUnits="userSpaceOnUse">
        <g v-for="layer in ['cord', 'cut']" :key="layer" :class="layer">
          <use :href="`#${id}h`" x="56" y="76" />
          <g transform="scale(1 -1)"><use :href="`#${id}h`" x="0" y="0" /><use :href="`#${id}h`" x="112" y="0" /></g>
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="76" :fill="`url(#${id})`" />
  </svg>
</template>

<script setup>
import { useId } from 'vue';

const id = 'felt' + useId();
</script>

<style scoped>
.felt { display: block; background: var(--brand); }
g { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.cord { stroke: var(--saffron); stroke-width: 11; }
.cut { stroke: var(--night); stroke-width: 7.5; }
</style>
