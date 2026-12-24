<template>
  <div class="modal-bg" :class="{ still: morphing }" @click.self="$emit('close')">
    <div class="modal dish" role="dialog" aria-modal="true" :aria-label="loc(item)">
      <div class="photo" :class="tone" :style="morphing ? { viewTransitionName: 'dish' } : null">
        <img v-if="item.image_url" :src="item.image_url" :alt="loc(item)" decoding="sync" />
        <span v-else class="emoji" aria-hidden="true">{{ item.emoji }}</span>
      </div>
      <button ref="closeBtn" type="button" class="close" :aria-label="t('close')" @click="$emit('close')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <div class="info">
        <h2>{{ loc(item) }}</h2>
        <p v-if="item.description" class="desc">{{ loc(item, 'description') }}</p>
        <p class="cost"><span class="price num">{{ formatSom(price) }}</span><span v-if="weight" class="muted">{{ weight }}</span></p>
        <div v-if="portions.length > 1" class="portions" role="group" :aria-label="t('portion')">
          <button v-for="p in portions" :key="p.portion" type="button" :class="{ on: portion === p.portion }" :aria-pressed="portion === p.portion" @click="portion = p.portion">
            <b>{{ p.portion === 1 ? t('portionFull') : portionLabel(p.portion) }}</b><span class="num">{{ formatSom(p.price) }}</span>
          </button>
        </div>
      </div>
      <div class="act">
        <template v-if="canOrder">
          <div class="qty" role="group" :aria-label="t('qty')">
            <button type="button" aria-label="−" :disabled="n <= 1" @click="n--">−</button>
            <b :key="n" class="num tick" aria-live="polite">{{ n }}</b>
            <button type="button" aria-label="+" :disabled="n >= 20" @click="n++">+</button>
          </div>
          <button type="button" class="btn btn-primary add" @click="$emit('add', n, portion)"><span>{{ t('add') }}</span><span class="price num">{{ formatSom(mul(price, n)) }}</span></button>
        </template>
        <p v-else class="off">{{ item.is_available ? blockedText || t('notAccepting') : t('unavailableNow') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { t, loc } from '../i18n.js';
import { formatSom, mul } from '../utils/money.js';
import { portionsOf, portionPrice, portionLabel, portionWeight } from '../../shared/portions.js';

const props = defineProps({
  item: { type: Object, required: true },
  tone: { type: String, default: '' },
  blockedText: { type: String, default: '' }, // эмне үчүн заказ алынбай жатат
  canOrder: { type: Boolean, default: true },
  morphing: { type: Boolean, default: false }, // сүрөт карточкадан чоңоюп жатат
});
defineEmits(['close', 'add']);

const n = ref(1);
const portion = ref(1);
const portions = computed(() => portionsOf(props.item));
const price = computed(() => portionPrice(props.item, portion.value));
const weight = computed(() => portionWeight(loc(props.item, 'weight'), portion.value));
const closeBtn = ref(null);
const back = document.activeElement;
onMounted(() => closeBtn.value.focus({ preventScroll: true }));
onUnmounted(() => back?.focus?.({ preventScroll: true }));
</script>

<style scoped>
/* Сүрөт өзү чоңойгондо терезенин өз анимациясы кереги жок */
.still, .still .modal { animation: none; }
.dish { position: relative; padding: 0; max-width: 460px; display: flex; flex-direction: column; }
.photo { flex: none; aspect-ratio: 1 / 0.88; display: grid; place-items: center; overflow: hidden; border-radius: 20px 20px 0 0; background: var(--bg); }
.photo img { width: 100%; height: 100%; object-fit: cover; }
.emoji { font-size: 7rem; }
.close { position: absolute; top: 0.8rem; left: 0.8rem; width: 44px; height: 44px; border: 0; border-radius: 12px; background: #fff; color: var(--ink); display: grid; place-items: center; cursor: pointer; }
.close svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
.info { padding: 1.4rem 1.2rem 1.2rem; }
.info h2 { font-size: 1.75rem; font-weight: 700; margin: 0; }
.desc { margin: 0.6rem 0 0; color: var(--muted); font-size: 1.05rem; }
.cost { display: flex; align-items: baseline; gap: 0.7rem; margin: 1rem 0 0; }
.price { font-family: var(--font-display); font-weight: 700; }
.cost .price { font-size: 1.45rem; }
.portions { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 0.5rem; margin-top: 1rem; }
.portions button { display: grid; gap: 0.1rem; min-height: 56px; padding: 0.45rem; border: 1.5px solid var(--line); border-radius: 12px; background: #fff; color: var(--ink); font: inherit; cursor: pointer; }
.portions button span { color: var(--muted); font-size: 0.9rem; }
.portions button.on { border-color: var(--night); background: var(--night); color: #fff; }
.portions button.on span { color: #c9cce0; }
.act { position: sticky; bottom: 0; display: flex; gap: 0.7rem; padding: 0.8rem 1.2rem 1.2rem; background: #fff; }
.qty { display: flex; align-items: center; justify-content: space-between; flex: none; width: 128px; height: 54px; border-radius: 12px; background: var(--night); color: #fff; font-size: 1.1rem; }
.qty button { width: 44px; height: 54px; border: 0; background: none; color: inherit; font: inherit; font-size: 1.3rem; cursor: pointer; }
.qty button:disabled { opacity: 0.35; }
.add { flex: 1; min-width: 0; min-height: 54px; justify-content: space-between; font-size: 1.02rem; }
.act .price { white-space: nowrap; }
@media (max-width: 359px) { .act { gap: 0.5rem; padding-left: 0.8rem; padding-right: 0.8rem; } .qty { width: 104px; } .qty button { width: 38px; } .add { padding: 0 0.6rem; font-size: 0.88rem; } }
.tick { display: inline-block; animation: bump 0.3s var(--ease-out); }
.off { margin: 0; padding: 0.9rem 0; font-weight: 700; color: var(--muted); }
</style>
