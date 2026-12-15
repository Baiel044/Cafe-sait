<template>
  <!-- Кочкор мүйүз оюму (шырдактагыдай): ортодон көтөрүлгөн сабак эки жакка ийрилет -->
  <svg class="orn" :class="{ draw }" :viewBox="`0 0 ${count * 64} 34`" :width="count * 64" height="34" aria-hidden="true" focusable="false">
    <g v-for="i in count" :key="i" :transform="`translate(${(i - 1) * 64} 0)`" :style="{ '--d': Math.abs(i - (count + 1) / 2) * 45 + 'ms' }">
      <path pathLength="1" d="M32 33 V21 C32 11 44 6 50 12 C55 17 52 25 45 24 C40 23 40 17 45 17" />
      <path pathLength="1" d="M32 21 C32 11 20 6 14 12 C9 17 12 25 19 24 C24 23 24 17 19 17" />
      <path pathLength="1" class="dia" d="M0 27 L4 31 L0 35 L-4 31 Z" />
    </g>
  </svg>
</template>

<script setup>
defineProps({
  count: { type: Number, default: 30 },
  // Барак ачылганда бир жолу «сызылып» чыгат
  draw: { type: Boolean, default: false },
});
</script>

<style scoped>
.orn { display: block; margin: 0 auto; overflow: visible; }
path { fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.dia { fill: currentColor; stroke: none; }
.draw path:not(.dia) { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 1.1s var(--ease-out) forwards; animation-delay: calc(var(--d) + 150ms); }
.draw .dia { opacity: 0; animation: dia 0.4s ease-out forwards; animation-delay: calc(var(--d) + 700ms); }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes dia { to { opacity: 1; } }
</style>
