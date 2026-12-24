<template>
  <div class="page">
    <header class="head">
      <div class="container head-in">
        <img v-if="isImg(cafe.logo)" class="logo" :src="cafe.logo" alt="" />
        <h1 class="name">{{ cafe.name }}</h1>
        <span v-if="tableNumber" class="table">{{ t('tableWord') }} {{ tableNumber }}</span>
        <span v-else class="open num" :class="{ shut: !isOpen }"><i aria-hidden="true"></i><span class="vh">{{ isOpen ? t('openNow') : t('closedNow') }}</span><span class="hrs" :aria-hidden="!day">{{ day ? `${day.from}–${day.to}` : isOpen ? t('openNow') : t('closedNow') }}</span></span>
        <LangSwitch />
      </div>
      <FeltBand :height="26" unroll />
    </header>

    <div v-if="loaded && blocked" class="closed">{{ blocked }}</div>
    <router-link v-if="lastOrder" :to="'/order/' + lastOrder.id" class="active-order">
      <span>{{ t('orderNo') }}{{ lastOrder.number }}</span><span class="small">{{ t('statusTitle') }}</span>
    </router-link>

    <div v-if="tableToken && loaded && cafe.shift_open" class="container table-calls"><TableCalls :token="tableToken" /></div>

    <div ref="bar" class="sticky">
      <div class="container sticky-in">
        <Transition name="swap" mode="out-in" @enter="movePill">
          <label v-if="searching" key="s" class="search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input ref="searchEl" v-model="q" type="search" :placeholder="t('search')" :aria-label="t('search2')" @keydown.esc="closeSearch" />
          </label>
          <nav v-else key="t" ref="tabs" class="tabs" :aria-label="t('categories')">
            <i class="pill" :style="pill" aria-hidden="true"></i>
            <button v-for="c in visibleCats" :key="c.id" :data-cat="c.id" :class="{ on: activeCat === c.id }" :aria-current="activeCat === c.id || undefined" @click="goTo(c.id)">{{ catName(c) }}</button>
          </nav>
        </Transition>
        <button type="button" class="find" :aria-label="searching ? t('closeSearch') : t('search2')" :aria-expanded="searching" @click="searching ? closeSearch() : openSearch()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path v-if="searching" d="M6 6l12 12M18 6 6 18" /><template v-else><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></template></svg>
        </button>
      </div>
    </div>

    <main class="container menu">
      <section v-if="!loaded" class="cat" aria-hidden="true"><div class="items"><div v-for="i in 4" :key="i" class="ghost"></div></div></section>
      <Transition :name="forward ? 'next' : 'prev'" mode="out-in">
        <div :key="q.trim() ? 'search' : activeCat">
          <section v-for="c in shownCats" :key="c.id" class="cat">
            <h2 :class="{ vh: !q.trim() }">{{ catName(c) }}</h2>
            <div class="items">
              <article v-for="it in itemsOf(c.id)" :key="it.id" class="item" :class="{ off: !it.is_available }">
                <div class="pic" :class="tone(c)" :style="morphId === it.id && !dish ? { viewTransitionName: 'dish' } : null">
                  <img v-if="it.image_url" :src="it.image_url" alt="" loading="lazy" decoding="async" @load="(e) => e.target.classList.add('in')" @error="it.image_url = null" />
                  <span v-else class="emoji" aria-hidden="true">{{ it.emoji }}</span>
                  <span v-if="!it.is_available" class="na">{{ t('unavailable') }}</span>
                </div>
                <h3>{{ loc(it) }}</h3>
                <p class="cost"><span class="price num">{{ formatSom(it.price) }}</span><span v-if="it.weight" class="weight">{{ loc(it, 'weight') }}</span><span v-if="portionsOf(it).length > 1" class="sizes num">{{ portionsOf(it).slice(1).reverse().map((p) => portionLabel(p.portion)).join(' · ') }}</span></p>
                <button type="button" class="more" :aria-label="`${loc(it)}, ${formatSom(it.price)}`" @click="openDish(it, c)"></button>
                <div v-if="it.is_available && !blocked" class="buy">
                  <Transition name="swap" mode="out-in">
                    <!-- Порциясы бар тамакта «+» терезени ачат: кардар порциясын тандайт -->
                    <button v-if="portionsOf(it).length > 1" key="p" class="add" :aria-label="`${t('choosePortion')}: ${loc(it)}`" @click="openDish(it, c)">
                      <b v-if="cart.qtyOf(it.id)" :key="cart.qtyOf(it.id)" class="num tick">{{ cart.qtyOf(it.id) }}</b>
                      <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    </button>
                    <div v-else-if="cart.qtyOf(it.id)" key="q" class="stepper">
                      <button :aria-label="'− ' + loc(it)" @click="cart.dec(it.id + ':1')">−</button>
                      <b :key="cart.qtyOf(it.id)" class="num tick">{{ cart.qtyOf(it.id) }}</b>
                      <button :aria-label="'+ ' + loc(it)" @click="add(it, $event)">+</button>
                    </div>
                    <button v-else key="a" class="add" :aria-label="t('addToCart') + ': ' + loc(it)" @click="add(it, $event)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    </button>
                  </Transition>
                </div>
              </article>
            </div>
          </section>
          <button v-if="nextCat && !q.trim()" type="button" class="next-cat" @click="goTo(nextCat.id)">
            <span>{{ t('nextCat') }}</span><b>{{ catName(nextCat) }}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
          </button>
        </div>
      </Transition>
      <div v-if="loaded && !visibleCats.length" class="empty">
        <p>{{ q ? t('nothingFound') : t('noData') }}</p>
        <button v-if="q" class="btn" @click="q = ''">{{ t('clearSearch') }}</button>
      </div>
    </main>

    <footer class="site-foot" :class="{ 'has-cart': cart.count }">
      <FeltBand />
      <div class="container sf-main">
        <div>
          <p class="sf-now">{{ cafe.accepting_orders === false ? t('notAccepting') : isOpen ? t('weAreOpen') : t('weAreClosed') }}</p>
          <div v-if="day" class="sf-day num">
            <span>{{ day.from }}</span>
            <div class="sf-track" aria-hidden="true"><i v-if="day.progress !== null" :style="{ width: day.progress * 100 + '%' }"></i></div>
            <span>{{ day.to }}</span>
          </div>
          <p v-else-if="cafe.hours" class="sf-hours">{{ cafe.hours }}</p>
        </div>
        <address class="sf-reach">
          <a v-if="cafe.phone" :href="'tel:' + cafe.phone.replace(/\s/g, '')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l1.6 4.4-2.2 1.6a12 12 0 0 0 5.6 5.6l1.6-2.2L20 15v4a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" /></svg>
            <span><b class="num">{{ cafe.phone }}</b><small>{{ t('callUs') }}</small></span>
          </a>
          <a v-if="cafe.address" :href="mapUrl" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
            <span><b>{{ cafe.address }}</b><small>{{ t('openMap') }}</small></span>
          </a>
        </address>
      </div>
      <div class="container sf-bottom">
        <p class="sf-name">{{ cafe.name }}</p>
        <nav class="sf-links">
          <a href="./photo-credits.html" target="_blank" rel="noopener">{{ t('photoCredits') }}</a>
          <router-link to="/login">{{ t('staffLogin') }}</router-link>
        </nav>
        <button type="button" class="to-top" @click="toTop">{{ t('toTop') }} <span aria-hidden="true">↑</span></button>
      </div>
      <address class="container sf-author">
        <span>{{ t('madeBy') }} <b>{{ AUTHOR.name }}</b></span>
        <a class="num" :href="'tel:' + AUTHOR.phone.replace(/\s/g, '')">{{ AUTHOR.phone }}</a>
        <a :href="'mailto:' + AUTHOR.email">{{ AUTHOR.email }}</a>
      </address>
      <p v-if="isDemo" class="container demo-note small">{{ t('demoBanner') }}</p>
    </footer>

    <Transition name="rise">
      <button v-if="cart.count" ref="fab" class="cart-bar" :aria-label="t('yourOrder')" @click="openCart">
        <span class="lbl">{{ t('cart') }}</span>
        <span :key="cart.count" class="cnt num">{{ cart.count }}</span>
        <span class="sum num">{{ formatSom(shownTotal) }}</span>
      </button>
    </Transition>

    <DishSheet v-if="dish" :item="dish" :tone="dishTone" :morphing="!!morphId" :can-order="!!dish.is_available && !blocked" :blocked-text="blocked" @close="closeDish" @add="addDish" />

    <!-- Себет жана заказ берүү -->
    <Transition name="sheet">
      <div v-if="sheet" class="modal-bg" @click.self="sheet = null">
        <div class="modal" role="dialog" aria-modal="true">
          <Transition name="step" mode="out-in">
            <div v-if="sheet === 'cart'" key="cart">
              <div class="sheet-top">
                <h2>{{ t('cart') }}</h2>
                <button type="button" class="round" :aria-label="t('close')" @click="sheet = null"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
              </div>
              <p v-if="!cart.count" class="empty">{{ t('cartEmpty') }}. {{ t('cartHint') }}</p>
              <TransitionGroup v-else name="line" tag="ul" class="lines">
                <li v-for="l in cart.lines" :key="l.key">
                  <span class="em"><img v-if="imgOf(l.id)" :src="imgOf(l.id)" alt="" /><template v-else>{{ l.emoji }}</template></span>
                  <div class="ln">
                    <b>{{ withPortion(loc(l), l.portion) }}</b>
                    <span class="num muted">{{ formatSom(mul(l.price, l.quantity)) }}</span>
                  </div>
                  <div class="stepper">
                    <button :aria-label="'− ' + loc(l)" @click="cart.dec(l.key)">−</button>
                    <b :key="l.quantity" class="num tick">{{ l.quantity }}</b>
                    <button :aria-label="'+ ' + loc(l)" @click="cart.inc(l.key)">+</button>
                  </div>
                </li>
              </TransitionGroup>
              <template v-if="cart.count">
                <p v-if="blocked" class="note">{{ blocked }}</p>
                <button class="btn btn-primary go" :disabled="!!blocked" @click="sheet = 'checkout'"><span>{{ t('checkout') }}</span><span class="price num">{{ formatSom(shownTotal) }}</span></button>
                <button class="btn btn-ghost btn-block" @click="cart.clear()">{{ t('clear') }}</button>
              </template>
              <button v-else class="btn btn-block" @click="sheet = null">{{ t('toMenu') }}</button>
            </div>

            <form v-else key="checkout" ref="formEl" novalidate @submit.prevent="submit">
              <div class="sheet-top">
                <button type="button" class="round" :aria-label="t('back')" @click="sheet = 'cart'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
                <h2>{{ t('checkout') }}</h2>
              </div>
              <div class="seg wide" role="group" :aria-label="t('orderType')">
                <button type="button" :class="{ on: form.type === 'dine_in' }" :aria-pressed="form.type === 'dine_in'" @click="form.type = 'dine_in'">{{ t('dine_in') }}</button>
                <button type="button" :class="{ on: form.type === 'takeaway' }" :aria-pressed="form.type === 'takeaway'" @click="form.type = 'takeaway'">{{ t('takeaway') }}</button>
              </div>
              <template v-if="form.type === 'dine_in'">
                <p v-if="tableToken" class="from-qr"><b class="num">{{ tableNumber }}</b>{{ t('tableFromQr') }}</p>
                <p v-else class="note">{{ t('scanTable') }}</p>
              </template>
              <template v-else>
                <label class="field" :class="{ bad: errors.customer_name }">
                  <span>{{ t('yourName') }}</span>
                  <input v-model="form.customer_name" type="text" autocomplete="name" maxlength="60" :aria-invalid="!!errors.customer_name" />
                  <small v-if="errors.customer_name" class="err" role="alert">{{ t('errName') }}</small>
                </label>
                <label class="field" :class="{ bad: errors.customer_phone }">
                  <span>{{ t('phone') }}</span>
                  <input v-model="form.customer_phone" type="tel" autocomplete="tel" placeholder="0555 123 456" :aria-invalid="!!errors.customer_phone" />
                  <small v-if="errors.customer_phone" class="err" role="alert">{{ t('errPhone') }}</small>
                  <small v-else class="muted">{{ t('takeawayHint') }}</small>
                </label>
              </template>
              <fieldset class="field pays">
                <legend>{{ t('paymentMethod') }}</legend>
                <label v-for="[v, k] in [['cash', 'cashAtDesk'], ['card', 'cardAtDesk'], ['qr', 'qrPay']]" :key="v" class="radio"><input v-model="form.payment_method" type="radio" name="pay" :value="v" />{{ t(k) }}</label>
              </fieldset>
              <p v-if="form.payment_method === 'qr'" class="small muted">{{ t('qrNext') }}</p>
              <label class="field">
                <span>{{ t('comment') }}</span>
                <textarea v-model="form.comment" :placeholder="t('commentHint')" maxlength="300"></textarea>
              </label>
              <button class="btn btn-primary go" :disabled="busy || !!blocked || (form.type === 'dine_in' && !tableToken)"><span>{{ t('placeOrder') }}</span><span class="price num">{{ formatSom(cart.total) }}</span></button>
            </form>
          </Transition>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, realtime } from '../api/index.js';
import { isFinished, forgetLastOrder } from '../utils/lastOrder.js';
import { useCart } from '../stores/cart.js';
import { t, loc, catName, locale } from '../i18n.js';
import { formatSom, mul } from '../utils/money.js';
import { matcher } from '../utils/search.js';
import { setCafeName } from '../utils/cafe.js';
import { toastError } from '../utils/toast.js';
import { AUTHOR } from '../data/author.js';
import { customerOrderSchema } from '../../shared/schemas.js';
import LangSwitch from '../components/LangSwitch.vue';
import DishSheet from '../components/DishSheet.vue';
import TableCalls from '../components/TableCalls.vue';
import FeltBand from '../components/FeltBand.vue';
import { portionsOf, portionLabel, withPortion } from '../../shared/portions.js';
import { parseHours, minutesSinceOpen } from '../../shared/hours.js';

const isDemo = import.meta.env.VITE_API_MODE !== 'http';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const route = useRoute();
const router = useRouter();
const cart = useCart();

const cafe = ref({});
const categories = ref([]);
const items = ref([]);
const q = ref('');
const activeCat = ref(null);
const sheet = ref(null);
const busy = ref(false);
const formEl = ref(null);
const errors = reactive({});
const tableToken = ref(sessionStorage.getItem('cafe-table-token'));
const tableNumber = ref(Number(sessionStorage.getItem('cafe-table-number')) || null);
const lastOrder = ref(JSON.parse(localStorage.getItem('cafe-last-order') || 'null'));

const saved = JSON.parse(localStorage.getItem('cafe-customer') || '{}');
const form = reactive({
  type: tableNumber.value ? 'dine_in' : 'takeaway',
  customer_name: saved.name || '',
  customer_phone: saved.phone || '',
  comment: '',
  payment_method: 'cash',
});

const loaded = ref(false);
const tone = (c) => 'tone-' + (((c.sort_order ?? c.id) - 1) % 4);
const isImg = (s) => typeof s === 'string' && (s.startsWith('data:') || s.startsWith('/uploads/') || s.startsWith('https://'));

async function load() {
  const m = await api.getMenu();
  cafe.value = m.cafe;
  categories.value = m.categories;
  items.value = m.items;
  cart.syncWithMenu(m.items);
  loaded.value = true;
  setCafeName(m.cafe.name);
}

const filtered = computed(() => {
  return items.value.filter(matcher(q.value));
});
const imgOf = (id) => items.value.find((i) => i.id === id)?.image_url || null;
const itemsOf = (cid) => filtered.value.filter((i) => i.category_id === cid);
const visibleCats = computed(() => categories.value.filter((c) => itemsOf(c.id).length));

// ---- Категориялар: бирден ачылат, баары дайыма көрүнөт. Издөө бүт менюдан издейт ----
const bar = ref(null);
const tabs = ref(null);
const pill = ref({});
const forward = ref(true); // жаңы категория кайсы жактан келет
const shownCats = computed(() => (q.value.trim() ? visibleCats.value : visibleCats.value.filter((c) => c.id === activeCat.value)));
const nextCat = computed(() => visibleCats.value[visibleCats.value.findIndex((c) => c.id === activeCat.value) + 1]);
// Админ категорияны жашырса, биринчисине кайтабыз
watch(visibleCats, (list) => {
  if (!q.value.trim() && !list.some((c) => c.id === activeCat.value)) activeCat.value = list[0]?.id ?? null;
});
function goTo(id) {
  const order = visibleCats.value.map((c) => c.id);
  forward.value = order.indexOf(id) >= order.indexOf(activeCat.value);
  activeCat.value = id;
  toMenuTop();
}
function toMenuTop() {
  const top = bar.value.parentElement.querySelector('.menu').getBoundingClientRect().top + scrollY - bar.value.offsetHeight;
  if (scrollY > top) window.scrollTo({ top });
}
function movePill() {
  const btn = tabs.value?.querySelector(`[data-cat="${activeCat.value}"]`);
  if (btn) pill.value = { transform: `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`, width: btn.offsetWidth + 'px', height: btn.offsetHeight + 'px' };
}
watch([activeCat, visibleCats, locale, tabs], () => nextTick(movePill), { flush: 'post' });

// ---- Издөө ----
const searching = ref(false);
const searchEl = ref(null);
function openSearch() {
  searching.value = true;
}
watch(searchEl, (el) => el?.focus({ preventScroll: true }));
function closeSearch() {
  searching.value = false;
  q.value = '';
}
// Издөөнүн жыйынтыгы менюнун башынан көрүнсүн
watch(q, toMenuTop);

// ---- Тамактын терезеси: сүрөт карточкадан чоңоюп чыгат, жапканда ордуна кайтат ----
const dish = ref(null);
const dishTone = ref('');
const morphId = ref(null);
async function morph(id, change) {
  if (!document.startViewTransition || reduced()) return change();
  morphId.value = id;
  await nextTick();
  try {
    await document.startViewTransition(async () => {
      change();
      await nextTick();
    }).finished;
  } finally {
    if (morphId.value === id) morphId.value = null;
  }
}
function openDish(it, c) {
  dishTone.value = tone(c);
  morph(it.id, () => (dish.value = it));
}
function closeDish() {
  if (dish.value) return morph(dish.value.id, () => (dish.value = null));
}
async function addDish(n, portion) {
  const it = dish.value;
  await closeDish();
  cart.add(it, n, portion);
}
function onKey(e) {
  if (e.key !== 'Escape') return;
  if (dish.value) closeDish();
  else sheet.value = null;
}

// Себеттин суммасы жаңы санга «санап» жетет
const shownTotal = ref(cart.total);
let countFrame;
watch(
  () => cart.total,
  (to) => {
    cancelAnimationFrame(countFrame);
    if (reduced()) return (shownTotal.value = to);
    const from = shownTotal.value;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 350));
      shownTotal.value = p < 1 ? Math.round(from + (to - from) * (1 - (1 - p) ** 3)) : to;
      if (p < 1) countFrame = requestAnimationFrame(tick);
    };
    countFrame = requestAnimationFrame(tick);
  },
);

const fab = ref(null);

// Иш убактысы: «09:00 – 23:00». Түн ортосунан ашса да (18:00 – 02:00) туура эсептелет
// Сервер да ушул эле эреже менен текшерет (shared/hours.js)
const nowTs = ref(Date.now());
const schedule = computed(() => {
  const h = parseHours(cafe.value.hours);
  return h && { ...h, passed: minutesSinceOpen(h, nowTs.value) };
});
const inHours = computed(() => !schedule.value || schedule.value.passed < schedule.value.length);
const isOpen = computed(() => !!cafe.value.accepting_orders && inHours.value);
// Заказ эмне үчүн алынбай жатат; бош сап — алынат
const blocked = computed(() => {
  if (!loaded.value) return '';
  if (!cafe.value.accepting_orders) return t('notAccepting');
  if (!inHours.value) return t('closedOrders', schedule.value);
  if (!cafe.value.shift_open) return t(isDemo ? 'noShiftDemo' : 'noShift');
  return '';
});
// Футердеги күн сызыгы. Убакыт эркин текст менен жазылса (мисалы, күндөр боюнча), сызык ордуна текст чыгат
const day = computed(() => {
  const s = schedule.value;
  if (!s || !/^\s*\d{1,2}:\d{2}\D+\d{1,2}:\d{2}\s*$/.test(cafe.value.hours)) return null;
  return { from: s.from, to: s.to, progress: isOpen.value ? s.passed / s.length : null };
});

// Себетке кошуу: тамактын сүрөтү карточкадан себетке учуп барат
async function add(it, ev) {
  const pic = ev.currentTarget.closest('.item')?.querySelector('.pic');
  const from = pic?.getBoundingClientRect();
  cart.add(it);
  if (!from || reduced()) return;
  await nextTick();
  const to = fab.value?.querySelector('.cnt').getBoundingClientRect();
  if (!to) return;
  const src = pic.querySelector('img')?.src;
  const fly = document.createElement(src ? 'img' : 'span');
  if (src) fly.src = src;
  fly.className = 'fly-dish';
  document.body.appendChild(fly);
  const x0 = from.left + from.width / 2 - 28, y0 = from.top + from.height / 2 - 28;
  // Биринчи тамакта тилке жаңы чыгып жатат, ошондуктан бийиктигин экрандын түбүнөн алабыз
  const x1 = to.left + to.width / 2 - 28, y1 = Math.min(to.top, window.innerHeight - 58) + to.height / 2 - 28;
  fly
    .animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1.3)`, opacity: 0.9 },
        { transform: `translate(${x0 + (x1 - x0) * 0.35}px, ${Math.min(y0, y1) - 40}px) scale(1)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.35)`, opacity: 0.5 },
      ],
      { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
    )
    .finished.finally(() => fly.remove());
}

function openCart() {
  sheet.value = 'cart';
}

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  const body = {
    ...form,
    ...(form.type === 'dine_in' && { customer_name: '', customer_phone: '' }),
    table_token: form.type === 'dine_in' ? tableToken.value : null,
    items: cart.lines.map((l) => ({ menu_item_id: l.id, portion: l.portion, quantity: l.quantity })),
  };
  const v = customerOrderSchema.safeParse(body);
  if (!v.success) {
    for (const i of v.error.issues) errors[i.path[0]] = true;
    await nextTick();
    formEl.value?.querySelector('[aria-invalid="true"]')?.focus();
    return;
  }
  busy.value = true;
  try {
    const o = await api.createOrder(body);
    if (form.type === 'takeaway') localStorage.setItem('cafe-customer', JSON.stringify({ name: form.customer_name, phone: form.customer_phone }));
    localStorage.setItem('cafe-last-order', JSON.stringify({ id: o.id, number: o.order_number }));
    cart.clear();
    sheet.value = null;
    router.push('/order/' + o.id);
  } catch (e) {
    toastError(e);
    if (e.code === 'table_not_found') forgetTable();
    if (['item_unavailable', 'portion_unavailable', 'no_open_shift', 'cafe_closed', 'not_accepting_orders'].includes(e.code)) load();
  } finally {
    busy.value = false;
  }
}

// QR жаңыртылса, браузерде калган эски токен жараксыз
function forgetTable() {
  tableToken.value = tableNumber.value = null;
  sessionStorage.removeItem('cafe-table-token');
  sessionStorage.removeItem('cafe-table-number');
}

// Жабылган заказдын тилкеси менюнун үстүнөн кетет
async function checkLastOrder() {
  if (!lastOrder.value) return;
  try {
    const o = await api.getOrderStatus(lastOrder.value.id);
    if (!isFinished(o.status)) return;
  } catch (e) {
    if (e.status !== 404) return; // интернет үзүлсө, тилке калат
  }
  forgetLastOrder(lastOrder.value.id);
  lastOrder.value = null;
}

// Стол QR-коду аркылуу кирсе стол номери автоматтык толтурулат
async function resolveTable() {
  const tk = route.query.table;
  if (!tk) return;
  try {
    const tbl = await api.getTableByToken(String(tk));
    tableToken.value = String(tk);
    tableNumber.value = tbl.number;
    sessionStorage.setItem('cafe-table-token', tableToken.value);
    sessionStorage.setItem('cafe-table-number', String(tbl.number));
    form.type = 'dine_in';
  } catch (e) {
    toastError(e);
  }
  router.replace({ query: {} });
}

// Кардар талааны оңдой баштаганда катасы дароо кетет
for (const k of ['customer_name', 'customer_phone']) watch(() => form[k], () => delete errors[k]);

let off;
onMounted(async () => {
  addEventListener('resize', movePill);
  addEventListener('keydown', onKey);
  await load();
  document.fonts?.ready.then(movePill);
  await resolveTable();
  checkLastOrder();
  const offs = [
    realtime.on('menu:updated', load), // админдин өзгөртүүсү жана сменанын ачылышы дароо көрүнөт
    realtime.on('order:status', (d) => d.id === lastOrder.value?.id && checkLastOrder()),
    realtime.on('sync', () => (load(), checkLastOrder())),
  ];
  if (lastOrder.value && realtime.subscribeOrder) offs.push(realtime.subscribeOrder(lastOrder.value.id));
  off = () => offs.forEach((f) => f());
});
const clock = setInterval(() => (nowTs.value = Date.now()), 30_000);
onUnmounted(() => {
  off?.();
  clearInterval(clock);
  removeEventListener('resize', movePill);
  removeEventListener('keydown', onKey);
});

const mapUrl = computed(() => 'https://2gis.kg/bishkek/search/' + encodeURIComponent(cafe.value.address || ''));
function toTop() {
  window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
}
</script>

<style scoped>
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

/* ---- Баш жак: бир сап, тамак биринчи экранда көрүнсүн ---- */
.head { background: var(--night); color: #fff; }
.head-in { display: flex; align-items: center; gap: 0.75rem; min-height: 64px; padding-top: calc(0.5rem + env(safe-area-inset-top)); padding-bottom: 0.5rem; }
.logo { width: 38px; height: 38px; border-radius: 10px; object-fit: cover; flex: none; }
.name { font-size: 1.55rem; font-weight: 700; line-height: 1.1; margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.open { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.88rem; white-space: nowrap; color: #e3e5f2; }
.head-in .hrs { overflow: hidden; }
@media (max-width: 359px) { .hrs { display: none; } }
.open i { width: 8px; height: 8px; border-radius: 50%; background: #4ade80; }
.open.shut i { background: #f87171; }
.table { background: var(--saffron); color: var(--ink); font-weight: 800; font-size: 0.9rem; padding: 0.25rem 0.6rem; border-radius: 8px; white-space: nowrap; }
.head :deep(.lang) { margin-left: auto; flex: none; background: rgba(255, 255, 255, 0.1); }
.head :deep(.lang button) { color: #c9cce0; }
.head :deep(.lang button.on) { color: var(--ink); background: #fff; }

.table-calls { padding-top: 0.8rem; padding-bottom: 0.3rem; }
.closed { background: var(--saffron); color: var(--ink); text-align: center; padding: 0.7rem; font-weight: 700; }
.active-order { display: flex; justify-content: center; align-items: baseline; gap: 0.7rem; background: var(--saffron-soft); color: var(--ink); padding: 0.7rem; font-weight: 800; text-decoration: none; }

/* ---- Категориялар жана издөө ---- */
.sticky { position: sticky; top: 0; z-index: 10; background: #fff; border-bottom: 1px solid var(--line); }
.sticky-in { display: flex; align-items: center; gap: 0.6rem; padding-top: 0.5rem; padding-bottom: 0.5rem; }
/* Телефондо эки катар, кеңири экранда бир катар: капталга сыдырылбайт */
.tabs { position: relative; flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.35rem; }
.tabs button { position: relative; min-height: 42px; border: 0; background: none; padding: 0.2rem 0.6rem; border-radius: 10px; font: inherit; font-weight: 700; line-height: 1.15; color: var(--ink); cursor: pointer; overflow-wrap: anywhere; transition: color 0.2s, background 0.2s; box-shadow: inset 0 0 0 1px var(--line); }
.tabs button.on { color: #fff; box-shadow: none; }
@media (max-width: 359px) { .tabs button { padding: 0.2rem; font-size: 0.92rem; } }
.tabs button:not(.on):hover { background: var(--bg); }
.pill { position: absolute; left: 0; top: 0; border-radius: 10px; background: var(--night); transition: transform 0.32s var(--ease-out), width 0.32s var(--ease-out), height 0.32s var(--ease-out); }
@media (min-width: 620px) { .tabs { display: flex; flex-wrap: wrap; } .tabs button { padding: 0.2rem 1.1rem; } }
.find { flex: none; width: 44px; height: 44px; margin-right: -0.6rem; border: 0; background: none; color: var(--ink); display: grid; place-items: center; cursor: pointer; border-radius: 10px; }
.find svg { width: 23px; height: 23px; }
.search { position: relative; flex: 1; display: block; }
.search svg { position: absolute; left: 0.8rem; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); color: var(--muted); }
.search input { padding-left: 2.4rem; min-height: 42px; background: var(--bg); }
.search input::-webkit-search-cancel-button { display: none; }

/* ---- Меню: сүрөт башкы орунда ---- */
.menu { padding-top: 0; min-height: 70vh; }
.cat { padding-top: 1rem; }
.next-cat { display: flex; align-items: center; gap: 0.5rem; width: 100%; min-height: 60px; margin-top: 1.8rem; padding: 0 1.1rem; border: 1px solid var(--line); border-radius: 14px; background: #fff; color: var(--ink); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.2s; }
.next-cat:hover { border-color: var(--ink); }
.next-cat span { color: var(--muted); }
.next-cat svg { width: 22px; height: 22px; margin-left: auto; }
.cat h2 { font-size: 1.4rem; font-weight: 700; margin: 0 0 0.8rem; }
.items { display: grid; gap: 1.2rem 0.8rem; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.item { position: relative; }
.pic, .ghost { position: relative; aspect-ratio: 1; border-radius: var(--radius); overflow: hidden; display: grid; place-items: center; background: #e7e9f1; }
.pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.4s, transform 0.5s var(--ease-out); }
.pic img.in { opacity: 1; }
.item:hover .pic img { transform: scale(1.04); }
.emoji { font-size: 4.2rem; }
.tone-0 { background: #fde6d6; } .tone-1 { background: #dcefd6; } .tone-2 { background: #dbe6f8; } .tone-3 { background: #f9ebc2; }
.item h3 { margin: 0.6rem 0 0.1rem; font-size: 1.02rem; line-height: 1.25; }
.cost { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.45rem; }
.price { font-family: var(--font-display); font-weight: 700; letter-spacing: -0.01em; }
.weight { color: var(--muted); font-size: 0.88rem; }
.item.off .pic img, .item.off .emoji { filter: grayscale(1); opacity: 0.55; }
.item.off h3, .item.off .price { color: var(--muted); }
.na { position: absolute; left: 8px; bottom: 8px; background: var(--night); color: #fff; font-size: 0.82rem; font-weight: 700; padding: 0.25rem 0.6rem; border-radius: 8px; }
/* Бүт карточка басылат, «+» анын үстүндө турат */
.more { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: var(--radius); }
.buy { position: absolute; left: 0; right: 0; top: 0; aspect-ratio: 1; display: flex; align-items: flex-end; justify-content: flex-end; padding: 8px; pointer-events: none; }
.buy > * { pointer-events: auto; }
.add { width: 44px; height: 44px; border-radius: 12px; border: 0; background: var(--brand); color: #fff; display: grid; place-items: center; cursor: pointer; box-shadow: 0 3px 10px rgba(28, 32, 56, 0.28); transition: background 0.2s, transform 0.15s var(--ease-out); }
.add svg { width: 22px; height: 22px; stroke-width: 2.4; }
.add:hover { background: var(--brand-dark); }
.add:active { transform: scale(0.9); }
.sizes { padding: 0 0.4rem; border-radius: 6px; background: var(--saffron-soft); color: var(--ink); font-size: 0.8rem; font-weight: 700; }
.stepper { display: inline-flex; align-items: center; justify-content: space-between; flex: none; width: 118px; height: 44px; border-radius: 12px; background: var(--night); color: #fff; }
.buy .stepper { box-shadow: 0 3px 10px rgba(28, 32, 56, 0.28); }
.stepper button { width: 44px; height: 44px; border: 0; background: none; color: inherit; font: inherit; font-size: 1.2rem; font-weight: 700; cursor: pointer; }
.stepper b { min-width: 1.4rem; text-align: center; }
.tick { display: inline-block; animation: bump 0.35s var(--ease-out); }
.empty p { margin: 0 0 1rem; }
@media (min-width: 620px) { .items { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.6rem 1.1rem; } }
@media (min-width: 940px) { .items { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2rem 1.5rem; } }

.next-enter-active, .prev-enter-active { transition: opacity 0.2s, transform 0.28s var(--ease-out); }
.next-leave-active, .prev-leave-active { transition: opacity 0.1s; }
.next-enter-from { opacity: 0; transform: translateX(28px); }
.prev-enter-from { opacity: 0; transform: translateX(-28px); }
.next-leave-to, .prev-leave-to { opacity: 0; }

.swap-enter-active, .swap-leave-active { transition: opacity 0.14s, transform 0.2s var(--ease-out); }
.swap-enter-from, .swap-leave-to { opacity: 0; transform: scale(0.92); }

/* ---- Себет тилкеси ---- */
.cart-bar { position: fixed; left: 50%; bottom: calc(1rem + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 30; width: min(calc(100vw - 2rem), 460px); display: flex; align-items: center; gap: 0.7rem; min-height: 58px; padding: 0 1.2rem; border: 0; border-radius: 14px; background: var(--brand); color: #fff; font: inherit; font-size: 1.05rem; font-weight: 700; cursor: pointer; box-shadow: 0 10px 28px rgba(28, 32, 56, 0.32); }
.cnt { min-width: 30px; height: 30px; padding: 0 0.5rem; border-radius: 8px; background: #fff; color: var(--brand); display: grid; place-items: center; font-weight: 800; font-size: 0.98rem; animation: bump 0.4s var(--ease-out) 0.35s; }
.sum { margin-left: auto; font-family: var(--font-display); font-weight: 700; }
.rise-enter-active { transition: transform 0.4s var(--ease-out), opacity 0.2s; }
.rise-leave-active { transition: transform 0.25s ease-in, opacity 0.2s; }
.rise-enter-from, .rise-leave-to { transform: translate(-50%, 140%); opacity: 0; }

/* ---- Себет жана заказ берүү ---- */
.sheet-leave-active, .sheet-leave-active .modal { transition: opacity 0.2s, transform 0.2s ease-in; }
.sheet-leave-to { opacity: 0; }
.sheet-leave-to .modal { transform: translateY(12px); }
.step-enter-active, .step-leave-active { transition: opacity 0.15s, transform 0.22s var(--ease-out); }
.step-enter-from { opacity: 0; transform: translateX(18px); }
.step-leave-to { opacity: 0; transform: translateX(-18px); }
.sheet-top { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 1rem; }
.sheet-top h2 { margin: 0; font-size: 1.4rem; font-weight: 700; }
.round { width: 44px; height: 44px; border: 0; border-radius: 12px; background: var(--bg); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
.round svg { width: 22px; height: 22px; }
h2 + .round { margin-left: auto; }
.lines { list-style: none; padding: 0; margin: 0 0 1.2rem; position: relative; }
.lines li { display: flex; align-items: center; gap: 0.8rem; padding: 0.7rem 0; border-bottom: 1px solid var(--line); background: #fff; }
.line-move, .line-leave-active { transition: transform 0.28s var(--ease-out), opacity 0.2s; }
.line-leave-active { position: absolute; left: 0; right: 0; }
.line-leave-to { opacity: 0; transform: translateX(-24px); }
.em { width: 56px; height: 56px; border-radius: 12px; background: var(--bg); display: grid; place-items: center; font-size: 1.8rem; flex: none; overflow: hidden; }
.em img { width: 100%; height: 100%; object-fit: cover; }
.ln { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; }
.go { width: 100%; min-height: 56px; justify-content: space-between; padding: 0 1.2rem; font-size: 1.05rem; }
.go + .btn { margin-top: 0.4rem; color: var(--muted); }
.note { margin: 1rem 0 0; padding: 0.8rem 1rem; border-radius: 12px; background: var(--saffron-soft); color: var(--ink); }
form .field { margin-top: 1rem; }
form .field > span, form legend { font-size: 0.95rem; font-weight: 700; color: var(--ink); }
form input:not([type='radio']), form textarea { scroll-margin-top: 4rem; min-height: 48px; border-color: #c4c8d6; }
.bad input { border-color: var(--danger) !important; animation: nudge 0.3s var(--ease-out); }
@keyframes nudge { 25% { transform: translateX(-5px); } 60% { transform: translateX(4px); } }
.field .err { font-size: 0.9rem; font-weight: 600; }
.wide { display: flex; }
.wide button { flex: 1; min-height: 42px; }
.from-qr { display: flex; align-items: center; gap: 0.6rem; margin: 1rem 0 0; font-weight: 600; }
.from-qr b { background: var(--saffron); border-radius: 8px; padding: 0.15rem 0.7rem; font-family: var(--font-display); font-size: 1.1rem; }
.pays { border: 0; padding: 0; margin: 1rem 0 0; min-width: 0; }
.pays legend { padding: 0; margin-bottom: 0.4rem; }
.radio { display: flex; align-items: center; gap: 0.7rem; min-height: 50px; padding: 0 0.9rem; border: 1px solid #c4c8d6; border-radius: 10px; cursor: pointer; font-weight: 600; transition: border-color 0.2s, box-shadow 0.2s; }
.radio:has(input:checked) { border-color: var(--night); box-shadow: inset 0 0 0 1px var(--night); }
.radio input { accent-color: var(--brand); width: 20px; height: 20px; margin: 0; }
form .go { margin-top: 1.3rem; }
/* ---- Футер: үстү шырдактын жээги, анан кардарга керектүүсү — ачыкпы, кантип чалат, кайда барат ---- */
.site-foot { background: var(--night); color: #c9cce0; margin-top: 3.5rem; padding-bottom: calc(1.2rem + env(safe-area-inset-bottom)); }
.site-foot.has-cart { padding-bottom: calc(6.5rem + env(safe-area-inset-bottom)); }
.sf-main { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 2.2rem 5rem; align-items: center; padding-top: 3rem; padding-bottom: 3rem; }
.sf-now { font-family: var(--font-display); font-weight: 700; font-size: clamp(1.9rem, 8vw, 3rem); line-height: 1.12; letter-spacing: -0.02em; color: #fff; margin: 0; text-wrap: balance; }
.sf-day { display: flex; align-items: center; gap: 0.8rem; margin-top: 1.4rem; max-width: 460px; color: #fff; font-weight: 600; }
.sf-track { flex: 1; height: 6px; border-radius: 3px; background: #3b4166; }
.sf-track i { position: relative; display: block; height: 100%; min-width: 6px; border-radius: 3px; background: var(--saffron); }
.sf-track i::after { content: ''; position: absolute; right: -8px; top: 50%; width: 16px; height: 16px; margin-top: -8px; border-radius: 50%; background: var(--saffron); box-shadow: 0 0 0 4px var(--night); }
.sf-hours { margin: 1rem 0 0; color: #fff; }
.sf-reach { font-style: normal; }
.sf-reach a { display: flex; align-items: center; gap: 1.1rem; padding: 1.1rem 0; color: #fff; text-decoration: none; }
.sf-reach a + a { border-top: 1px solid #343a5c; }
.sf-reach svg { width: 28px; height: 28px; flex: none; fill: none; stroke: var(--saffron); stroke-width: 1.7; stroke-linejoin: round; }
.sf-reach b { display: block; font-size: 1.25rem; font-weight: 700; line-height: 1.3; }
.sf-reach small { font-size: 0.9rem; color: var(--saffron); }
.sf-reach a:hover small { text-decoration: underline; text-underline-offset: 3px; }
.sf-bottom { display: flex; flex-wrap: wrap; align-items: center; gap: 0.9rem 1.8rem; border-top: 1px solid #343a5c; padding-left: 0; padding-right: 0; padding-top: 1.3rem; padding-bottom: 0.9rem; font-size: 0.9rem; width: calc(100% - 2rem); max-width: calc(1200px - 2rem); }
.sf-name { font-family: var(--font-display); font-weight: 700; font-size: 1.15rem; letter-spacing: -0.02em; color: #fff; margin: 0; }
.sf-links { display: flex; flex-wrap: wrap; gap: 0.4rem 1.5rem; }
.sf-links a { color: #c9cce0; text-decoration: none; padding: 0.35rem 0; }
.sf-links a:hover { color: #fff; text-decoration: underline; text-underline-offset: 3px; }
.to-top { margin-left: auto; background: transparent; color: #fff; border: 1px solid #4a5078; border-radius: 10px; min-height: 40px; padding: 0.4rem 0.9rem; font: inherit; font-weight: 700; cursor: pointer; transition: background 0.2s; }
.to-top:hover { background: var(--night-2); }
.to-top:focus-visible, .site-foot a:focus-visible { outline: 2px solid var(--saffron); outline-offset: 3px; border-radius: 4px; }
/* Жогорку «Чалуу» кафенин номери, бул болсо сайтты жасаган адамдыкы, ошондуктан майда жана өзүнчө */
.sf-author { display: flex; flex-wrap: wrap; align-items: center; gap: 0 1.5rem; padding-top: 0; padding-bottom: 0.7rem; font-style: normal; font-size: 0.9rem; color: #c9cce0; }
.sf-author b { color: #fff; font-weight: 700; }
.sf-author a { display: inline-flex; align-items: center; min-height: 44px; color: #c9cce0; text-decoration: none; }
.sf-author a:hover { color: #fff; text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 639px) { .sf-author span { width: 100%; padding-top: 0.4rem; } }
.demo-note { color: #9a9fbd; padding-top: 0; padding-bottom: 0.4rem; margin: 0 auto; }
/* Телефондо аталыш менен «Өйдө» бир катарда, шилтемелер астында */
@media (max-width: 639px) { .sf-links { order: 3; width: 100%; } }
</style>
