<template>
  <!-- «Мурун / Азыр»: сызыкты сүйрөсө же жебе менен жылдырса, кагаздын ордуна экран ачылат -->
  <div class="ba" :style="{ '--x': x + '%' }">
    <div class="side now" aria-hidden="true">
      <span class="tag">{{ c.after }}</span>
      <div class="tk"><header><b class="num">№012</b><b class="num">{{ c.sim.table }} 4</b></header><p v-for="[n, q, p] in rows" :key="n"><span>{{ n }}</span><b class="num">{{ q }} × {{ p }}</b></p><p class="sum num"><span>{{ c.total }}</span><strong>1 010 {{ c.som }}</strong></p></div>
    </div>
    <div class="side was" aria-hidden="true">
      <span class="tag">{{ c.before }}</span>
      <div class="pp"><p><s>лагм. 2</s><span>4 стол?</span></p><p>лагман 3 ?</p><p>манты 1</p><p>чай …</p><p>= ?</p></div>
    </div>
    <div class="bar" aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg></i></div>
    <input v-model.number="x" type="range" min="4" max="96" :aria-label="c.baLabel" />
  </div>
</template>

<script setup>
import { ref } from 'vue';

defineProps({ c: { type: Object, required: true } });
const x = ref(50);
const rows = [['Лагман', 2, 280], ['Манты', 1, 250], ['Чай', 2, 100]];
</script>

<style scoped>
.ba { position: relative; height: 420px; border-radius: 16px; overflow: hidden; }
.side { position: absolute; inset: 0; display: grid; place-items: center; }
.now { background: var(--night); color: #fff; }
.was { background: #e4e6ee; clip-path: inset(0 calc(100% - var(--x)) 0 0); }
.tag { position: absolute; top: 1rem; font-weight: 700; padding: 0.25rem 0.7rem; border-radius: 8px; }
.was .tag { left: 1rem; background: #fff; }
.now .tag { right: 1rem; background: var(--saffron); color: var(--ink); }
.tk, .pp { width: min(86%, 540px); height: 300px; padding: 1.3rem; font-size: 1.2rem; margin-top: 2rem; }
.tk { background: #282d4d; border-radius: 16px; }
.tk header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.7rem; color: #c9cce0; font-size: 1rem; }
.tk header b { font-family: var(--font-display); font-size: 1.45rem; color: #fff; }
.tk p, .pp p { margin: 0; padding: 0.42rem 0; }
.tk p, .pp p { display: flex; justify-content: space-between; gap: 1rem; }
.tk p { border-top: 1px solid #3f4570; }
.tk .sum { padding-top: 0.8rem; }
.tk .sum strong { font-family: var(--font-display); font-size: 1.3rem; white-space: nowrap; }
.pp { background: #fff; transform: rotate(-2deg); font-style: italic; font-size: 1.35rem; color: #4b5068; }
.pp s { text-decoration-thickness: 3px; }
.bar { position: absolute; top: 0; bottom: 0; left: var(--x); width: 3px; margin-left: -1.5px; background: var(--saffron); pointer-events: none; }
.bar i { position: absolute; top: 50%; left: 50%; width: 48px; height: 48px; margin: -24px; border-radius: 50%; background: var(--saffron); color: var(--ink); display: grid; place-items: center; }
.bar svg { width: 24px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
.ba:has(input:focus-visible) { outline: 3px solid var(--saffron); outline-offset: 3px; }
</style>
