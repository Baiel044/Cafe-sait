<template>
  <!-- Иштеген үлгү: телефондон берилген заказ ашкананын экранына учат, «Даяр» кардарга кайтат -->
  <div class="sim" @pointerdown.once="touched = true" @keydown.once="touched = true">
    <section class="phone" :aria-label="s.phone">
      <p class="cap">{{ s.phone }}</p>
      <div ref="phoneEl" class="screen">
        <Transition name="flip" mode="out-in">
          <div v-if="stage === 'pick'" key="pick" class="pane">
            <p class="tbl num">{{ s.table }} 4</p>
            <ul>
              <li v-for="([name, price], i) in s.dishes" :key="i">
                <span><b>{{ name }}</b><small class="num">{{ price }} {{ s.currency }}</small></span>
                <button type="button" :class="{ on: qty[i] }" :aria-label="`${name}, +1`" @click="qty[i] = Math.min(9, qty[i] + 1)"><span :key="qty[i]" class="num">{{ qty[i] || '+' }}</span></button>
              </li>
            </ul>
            <button type="button" class="go" :disabled="!total" @click="send"><template v-if="total"><span>{{ s.order }}</span><span class="num">{{ total }}</span></template><template v-else>{{ s.pick }}</template></button>
          </div>
          <div v-else :key="stage" class="pane state" :class="stage" role="status">
            <p class="big">{{ stage === 'ready' ? s.ready : s.sent }}</p>
            <button v-if="stage === 'ready'" type="button" class="again" @click="reset">{{ s.again }}</button>
          </div>
        </Transition>
      </div>
    </section>

    <section class="kitchen" :aria-label="s.kitchen">
      <p class="cap">{{ s.kitchen }}</p>
      <div class="board">
        <p v-if="!ticket" class="idle">{{ s.empty }}</p>
        <article v-else ref="ticketEl" class="ticket" :class="{ ready: stage === 'ready' }">
          <header><b class="num">№{{ String(no).padStart(3, '0') }}</b><span class="num">{{ s.table }} 4</span></header>
          <p v-for="[i, n] in ticket" :key="i"><b class="num">{{ n }}×</b> {{ s.dishes[i][0] }}</p>
          <button type="button" :disabled="stage === 'ready'" @click="stage = 'ready'">{{ stage === 'ready' ? s.isDone : s.done }}</button>
        </article>
      </div>
    </section>
    <p class="hint">{{ s.hint }}</p>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue';

const props = defineProps({ s: { type: Object, required: true } });
const qty = ref([0, 0, 0]);
const stage = ref('pick'); // pick → sent → ready
const ticket = ref(null); // [[тамактын индекси, саны]]
const no = ref(11);
const touched = ref(false);
const phoneEl = ref(null);
const ticketEl = ref(null);
const total = computed(() => qty.value.reduce((sum, n, i) => sum + n * props.s.dishes[i][1], 0));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

async function send() {
  ticket.value = qty.value.map((n, i) => [i, n]).filter(([, n]) => n);
  no.value += 1;
  stage.value = 'sent';
  await nextTick();
  if (reduced()) return;
  const from = phoneEl.value.getBoundingClientRect();
  const to = ticketEl.value.getBoundingClientRect();
  ticketEl.value.animate(
    [
      { transform: `translate(${from.left - to.left}px, ${from.top + from.height * 0.5 - to.top}px) scale(0.7)`, opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  );
}
function reset() {
  qty.value = [0, 0, 0];
  ticket.value = null;
  stage.value = 'pick';
}

// Барак ачылганда бир жолу өзү көрсөтөт. Адам тийсе, дароо токтойт
const timers = [];
const auto = (ms, fn) => timers.push(setTimeout(() => !touched.value && fn(), ms));
onMounted(() => {
  if (reduced()) return;
  auto(1200, () => (qty.value[0] = 1));
  auto(1900, () => (qty.value[2] = 2));
  auto(2900, send);
});
onUnmounted(() => timers.forEach(clearTimeout));
</script>

<style scoped>
.sim { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; align-items: start; }
.cap { margin: 0 0 0.6rem; font-size: 0.9rem; font-weight: 600; color: #c9cce0; }
.screen { height: 344px; background: #fff; color: var(--ink); border: 7px solid #0d1022; border-radius: 30px; overflow: hidden; }
.pane { height: 100%; padding: 0.9rem 0.75rem 0.75rem; display: flex; flex-direction: column; }
.tbl { margin: 0 0 0.3rem; font-weight: 700; color: var(--muted); font-size: 0.9rem; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; padding: 0.55rem 0; border-bottom: 1px solid var(--line); }
li b { display: block; line-height: 1.2; }
li small { color: var(--muted); font-size: 0.86rem; }
button { font: inherit; border: 0; cursor: pointer; }
li button { width: 44px; height: 44px; flex: none; border-radius: 12px; background: #e9ebf2; color: var(--ink); font-size: 1.15rem; font-weight: 700; transition: background 0.2s, color 0.2s; }
li button.on { background: var(--night); color: #fff; }
li button span { display: inline-block; animation: bump 0.3s var(--ease-out); }
.go { margin-top: auto; min-height: 48px; padding: 0 0.9rem; border-radius: 12px; background: var(--saffron); color: var(--ink); font-weight: 700; display: flex; align-items: center; justify-content: space-between; }
.go:disabled { background: none; color: var(--muted); justify-content: center; cursor: default; font-weight: 600; }
.state { justify-content: center; gap: 1.2rem; text-align: center; transition: background 0.3s; }
.state.sent { background: #323860; color: #fff; }
.state.ready { background: var(--saffron); }
.big { margin: 0; font-family: var(--font-display); font-weight: 700; font-size: clamp(1rem, 4.4vw, 1.25rem); line-height: 1.25; text-wrap: balance; }
.again { min-height: 44px; border-radius: 12px; background: var(--night); color: #fff; font-weight: 700; padding: 0.3rem 0.8rem; }
.board { height: 344px; padding: 0.75rem; border-radius: 16px; background: #11142a; border: 1px solid #3a4068; }
.idle { margin: 0; height: 100%; display: grid; place-items: center; text-align: center; color: #9aa0c0; }
.ticket { background: #282d4d; border: 2px solid var(--saffron); border-radius: 14px; padding: 0.9rem; transition: border-color 0.3s; }
.ticket header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 0.5rem; margin-bottom: 0.7rem; color: #c9cce0; font-size: 0.9rem; }
.ticket header b { font-family: var(--font-display); font-size: 1.35rem; color: #fff; }
.ticket p { margin: 0; padding: 0.4rem 0; border-top: 1px solid #3f4570; }
.ticket button { width: 100%; min-height: 46px; margin-top: 0.8rem; border-radius: 10px; background: var(--saffron); color: var(--ink); font-weight: 700; transition: background 0.3s, color 0.3s; }
.ticket.ready { border-color: #4a5078; }
.ticket button:disabled { background: #3f4570; color: #fff; cursor: default; }
.hint { grid-column: 1 / -1; margin: 0; color: #c9cce0; font-size: 0.95rem; }
button:focus-visible { outline: 3px solid var(--saffron); outline-offset: 2px; }
.flip-enter-active, .flip-leave-active { transition: opacity 0.2s, transform 0.25s var(--ease-out); }
.flip-enter-from { opacity: 0; transform: translateY(12px); }
.flip-leave-to { opacity: 0; transform: translateY(-12px); }
</style>
