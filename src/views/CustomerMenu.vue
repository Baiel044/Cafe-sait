<template>
  <div class="page">
    <header class="hero">
      <div class="container hero-top">
        <router-link to="/login" class="staff small">{{ t('staffLogin') }}</router-link>
        <LangSwitch />
      </div>
      <div class="container hero-in">
        <img v-if="isImg(cafe.logo)" class="logo" :src="cafe.logo" alt="" />
        <h1 class="name">{{ cafe.name }}</h1>
        <p class="tagline">{{ t('tagline') }}</p>
        <div class="facts">
          <span class="open" :class="{ shut: !isOpen }"><i aria-hidden="true"></i>{{ isOpen ? t('openNow') : t('closedNow') }}<template v-if="cafe.hours">, {{ cafe.hours }}</template></span>
          <span v-if="cafe.address">{{ cafe.address }}</span>
          <a v-if="cafe.phone" :href="'tel:' + cafe.phone.replace(/\s/g, '')">{{ cafe.phone }}</a>
        </div>
      </div>
      <div class="orn-wrap"><Ornament draw /></div>
    </header>

    <div v-if="!cafe.accepting_orders" class="closed">{{ t('notAccepting') }}</div>
    <router-link v-if="lastOrder" :to="'/order/' + lastOrder.id" class="active-order">
      <span>{{ t('orderNo') }}{{ lastOrder.number }}</span><span class="small">{{ t('statusTitle') }}</span>
    </router-link>

    <div class="sticky">
      <div class="container sticky-in">
        <label class="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input v-model="q" type="search" :placeholder="t('search')" :aria-label="t('search2')" />
        </label>
        <div class="chips" role="tablist">
          <button role="tab" :aria-selected="activeCat === null" :class="{ on: activeCat === null }" @click="activeCat = null">{{ t('all') }}</button>
          <button v-for="c in categories" :key="c.id" role="tab" :aria-selected="activeCat === c.id" :class="{ on: activeCat === c.id }" @click="activeCat = c.id">
            {{ catName(c) }}
          </button>
        </div>
      </div>
    </div>

    <main class="container">
      <p v-if="tableNumber" class="table-note">{{ t('tableNo') }}{{ tableNumber }}</p>
      <section v-for="c in visibleCats" :key="c.id" class="cat">
        <h2>{{ catName(c) }} <span class="count">{{ itemsOf(c.id).length }}</span></h2>
        <div class="items">
          <article v-for="it in itemsOf(c.id)" :key="it.id" class="item" :class="{ off: !it.is_available, incart: cart.qtyOf(it.id) }">
            <div class="pic" :class="'tone-' + (((c.sort_order ?? c.id) - 1) % 4)">
              <img v-if="it.image_url" :src="it.image_url" :alt="it.name" loading="lazy" decoding="async" @load="(e) => e.target.classList.add('in')" @error="it.image_url = null" />
              <span v-else class="emoji" aria-hidden="true">{{ it.emoji }}</span>
              <span v-if="!it.is_available" class="na">{{ t('unavailable') }}</span>
            </div>
            <div class="body">
              <h3>{{ it.name }}</h3>
              <p class="desc">{{ it.description }}</p>
              <div class="foot">
                <div class="pw">
                  <span class="price num">{{ formatSom(it.price) }}</span>
                  <span v-if="it.weight" class="weight">{{ it.weight }}</span>
                </div>
                <template v-if="it.is_available && cafe.accepting_orders">
                  <Transition name="swap" mode="out-in">
                    <div v-if="cart.qtyOf(it.id)" key="q" class="stepper">
                      <button :aria-label="'− ' + it.name" @click="cart.dec(it.id)">−</button>
                      <b :key="cart.qtyOf(it.id)" class="num tick">{{ cart.qtyOf(it.id) }}</b>
                      <button :aria-label="'+ ' + it.name" @click="add(it, $event)">+</button>
                    </div>
                    <button v-else key="a" class="add" :aria-label="t('addToCart') + ': ' + it.name" @click="add(it, $event)">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    </button>
                  </Transition>
                </template>
              </div>
            </div>
          </article>
        </div>
      </section>
      <p v-if="!visibleCats.length" class="empty">{{ t('noData') }}</p>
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
      <p v-if="isDemo" class="container demo-note small">{{ t('demoBanner') }}</p>
    </footer>

    <Transition name="rise">
      <button v-if="cart.count" ref="fab" class="cart-bar" :aria-label="t('yourOrder')" @click="openCart">
        <span :key="cart.count" class="cnt num">{{ cart.count }}</span>
        <span class="lbl">{{ t('cart') }}</span>
        <span class="sum num">{{ formatSom(cart.total) }}</span>
      </button>
    </Transition>

    <!-- Себет жана заказ берүү -->
    <div v-if="sheet" class="modal-bg" @click.self="sheet = null">
      <div class="modal" role="dialog" aria-modal="true">
        <template v-if="sheet === 'cart'">
          <div class="row"><h2>{{ t('cart') }}</h2><div class="spacer" /><button class="btn btn-ghost" @click="sheet = null">✕</button></div>
          <p v-if="!cart.count" class="empty">{{ t('cartEmpty') }}</p>
          <ul class="lines">
            <li v-for="l in cart.lines" :key="l.id">
              <span class="em"><img v-if="imgOf(l.id)" :src="imgOf(l.id)" alt="" /><template v-else>{{ l.emoji }}</template></span>
              <div class="ln">
                <b>{{ l.name }}</b>
                <div class="small muted num">{{ formatSom(l.price) }} × {{ l.quantity }} = {{ formatSom(mul(l.price, l.quantity)) }}</div>
              </div>
              <div class="qty">
                <button class="btn btn-sm" @click="cart.dec(l.id)">−</button>
                <b class="num">{{ l.quantity }}</b>
                <button class="btn btn-sm" @click="cart.add(l)">+</button>
              </div>
              <button class="btn btn-ghost btn-sm" :aria-label="t('delete')" @click="cart.remove(l.id)">🗑</button>
            </li>
          </ul>
          <div class="total row"><span>{{ t('total') }}</span><div class="spacer" /><b class="num">{{ formatSom(cart.total) }}</b></div>
          <div class="row">
            <button class="btn" :disabled="!cart.count" @click="cart.clear()">{{ t('clear') }}</button>
            <div class="spacer" />
            <button class="btn btn-primary btn-lg" :disabled="!cart.count || !cafe.accepting_orders" @click="sheet = 'checkout'">{{ t('checkout') }}</button>
          </div>
        </template>

        <form v-else-if="sheet === 'checkout'" class="stack" novalidate @submit.prevent="submit">
          <div class="row"><button type="button" class="btn btn-ghost" @click="sheet = 'cart'">← {{ t('back') }}</button><h2>{{ t('checkout') }}</h2></div>
          <div class="field">
            <span>{{ t('orderType') }}</span>
            <div class="seg">
              <button type="button" :class="{ on: form.type === 'dine_in' }" @click="form.type = 'dine_in'">🍽 {{ t('dine_in') }}</button>
              <button type="button" :class="{ on: form.type === 'takeaway' }" @click="form.type = 'takeaway'">🥡 {{ t('takeaway') }}</button>
            </div>
          </div>
          <label v-if="form.type === 'dine_in'" class="field">
            <span>{{ t('tableNo') }} *</span>
            <input v-model.number="form.table_number" type="number" min="1" inputmode="numeric" :disabled="!!tableToken" />
            <small v-if="errors.table_number" class="err">{{ t('required') }}</small>
          </label>
          <label class="field">
            <span>{{ t('yourName') }} *</span>
            <input v-model="form.customer_name" type="text" autocomplete="name" maxlength="60" />
            <small v-if="errors.customer_name" class="err">{{ t('required') }}</small>
          </label>
          <label class="field">
            <span>{{ t('phone') }} *</span>
            <input v-model="form.customer_phone" type="tel" autocomplete="tel" placeholder="+996 ___ ___ ___" />
            <small v-if="errors.customer_phone" class="err">{{ t('required') }}</small>
          </label>
          <label class="field">
            <span>{{ t('comment') }}</span>
            <textarea v-model="form.comment" :placeholder="t('commentHint')" maxlength="300"></textarea>
          </label>
          <div class="field">
            <span>{{ t('paymentMethod') }}</span>
            <label class="radio"><input v-model="form.payment_method" type="radio" value="cash" /> 💵 {{ t('cashAtDesk') }}</label>
            <label class="radio"><input v-model="form.payment_method" type="radio" value="card" /> 💳 {{ t('cardAtDesk') }}</label>
            <label class="radio"><input v-model="form.payment_method" type="radio" value="qr" /> 📱 {{ t('qrPay') }}</label>
          </div>
          <div v-if="form.payment_method === 'qr'" class="qrbox">
            <img :src="cafe.payment_qr_image || payQr" alt="QR" width="180" height="180" />
            <p class="small muted">{{ t('qrHint') }}</p>
          </div>
          <div class="total row"><span>{{ t('total') }}</span><div class="spacer" /><b class="num">{{ formatSom(cart.total) }}</b></div>
          <button class="btn btn-primary btn-lg btn-block" :disabled="busy">{{ t('placeOrder') }}</button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, realtime } from '../api/index.js';
import { useCart } from '../stores/cart.js';
import { t, catName } from '../i18n.js';
import { formatSom, mul } from '../utils/money.js';
import { qrDataUrl } from '../utils/qr.js';
import { toastError } from '../utils/toast.js';
import { customerOrderSchema } from '../../shared/schemas.js';
import LangSwitch from '../components/LangSwitch.vue';
import Ornament from '../components/Ornament.vue';
import FeltBand from '../components/FeltBand.vue';
import { TZ_OFFSET_MS } from '../utils/time.js';

const isDemo = import.meta.env.VITE_API_MODE !== 'http';
const year = new Date().getFullYear();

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
const payQr = ref('');
const errors = reactive({});
const tableToken = ref(sessionStorage.getItem('cafe-table-token'));
const tableNumber = ref(Number(sessionStorage.getItem('cafe-table-number')) || null);
const lastOrder = ref(JSON.parse(localStorage.getItem('cafe-last-order') || 'null'));

const saved = JSON.parse(localStorage.getItem('cafe-customer') || '{}');
const form = reactive({
  type: tableNumber.value ? 'dine_in' : 'takeaway',
  table_number: tableNumber.value,
  customer_name: saved.name || '',
  customer_phone: saved.phone || '',
  comment: '',
  payment_method: 'cash',
});

const isImg = (s) => typeof s === 'string' && (s.startsWith('data:') || s.startsWith('/uploads/') || s.startsWith('https://'));

async function load() {
  const m = await api.getMenu();
  cafe.value = m.cafe;
  categories.value = m.categories;
  items.value = m.items;
  cart.syncWithMenu(m.items);
  payQr.value = await qrDataUrl(m.cafe.payment_qr_text || 'demo', 360);
}

const filtered = computed(() => {
  const s = q.value.trim().toLowerCase();
  return items.value.filter((i) => !s || i.name.toLowerCase().includes(s));
});
const imgOf = (id) => items.value.find((i) => i.id === id)?.image_url || null;
const itemsOf = (cid) => filtered.value.filter((i) => i.category_id === cid);
const visibleCats = computed(() =>
  categories.value.filter((c) => (activeCat.value === null || c.id === activeCat.value) && itemsOf(c.id).length),
);

const fab = ref(null);

// «Азыр ачык»: иш убактысы «09:00 – 23:00» форматында болсо Бишкек убактысы менен салыштырат
// Иш убактысы: «09:00 – 23:00». Түн ортосунан ашса да (18:00 – 02:00) туура эсептелет
const minuteNow = ref(bishkekMinute());
function bishkekMinute() {
  return Math.floor((Date.now() + TZ_OFFSET_MS) / 60_000) % 1440;
}
const schedule = computed(() => {
  const m = String(cafe.value.hours || '').match(/(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const start = +m[1] * 60 + +m[2];
  const length = (+m[3] * 60 + +m[4] - start + 1440) % 1440 || 1440;
  return { from: `${m[1]}:${m[2]}`, to: `${m[3]}:${m[4]}`, passed: (minuteNow.value - start + 1440) % 1440, length };
});
const isOpen = computed(() => {
  if (!cafe.value.accepting_orders) return false;
  return !schedule.value || schedule.value.passed < schedule.value.length;
});
// Футердеги күн сызыгы. Убакыт эркин текст менен жазылса (мисалы, күндөр боюнча), сызык ордуна текст чыгат
const day = computed(() => {
  const s = schedule.value;
  if (!s || !/^\s*\d{1,2}:\d{2}\D+\d{1,2}:\d{2}\s*$/.test(cafe.value.hours)) return null;
  return { from: s.from, to: s.to, progress: isOpen.value ? s.passed / s.length : null };
});

// Себетке кошуу: баскычтан себетке «учуп» барган тегерек (кыймыл азайтылса — жок)
function add(it, ev) {
  const first = !cart.count;
  cart.add(it);
  if (first || !fab.value || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = ev.currentTarget.getBoundingClientRect();
  const to = fab.value.querySelector('.cnt').getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'fly-dot';
  document.body.appendChild(dot);
  const x0 = from.left + from.width / 2 - 9, y0 = from.top + from.height / 2 - 9;
  const x1 = to.left + to.width / 2 - 9, y1 = to.top + to.height / 2 - 9;
  const lift = Math.min(160, Math.abs(y1 - y0) * 0.6 + 40);
  dot
    .animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1)` },
        { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - lift}px) scale(1.15)`, offset: 0.45 },
        { transform: `translate(${x1}px, ${y1}px) scale(0.5)`, opacity: 0.6 },
      ],
      { duration: 620, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
    )
    .finished.then(() => dot.remove());
}

function openCart() {
  sheet.value = 'cart';
}

async function submit() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  const body = {
    ...form,
    table_number: form.type === 'dine_in' && !tableToken.value ? form.table_number || null : null,
    table_token: form.type === 'dine_in' ? tableToken.value : null,
    items: cart.lines.map((l) => ({ menu_item_id: l.id, quantity: l.quantity })),
  };
  const v = customerOrderSchema.safeParse(body);
  if (!v.success) {
    for (const i of v.error.issues) errors[i.path[0]] = true;
    return;
  }
  busy.value = true;
  try {
    const o = await api.createOrder(body);
    localStorage.setItem('cafe-customer', JSON.stringify({ name: form.customer_name, phone: form.customer_phone }));
    localStorage.setItem('cafe-last-order', JSON.stringify({ id: o.id, number: o.order_number }));
    cart.clear();
    sheet.value = null;
    router.push('/order/' + o.id);
  } catch (e) {
    toastError(e);
    if (e.code === 'item_unavailable') load();
  } finally {
    busy.value = false;
  }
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
    form.table_number = tbl.number;
  } catch (e) {
    toastError(e);
  }
  router.replace({ query: {} });
}

watch(() => form.type, (v) => { if (v === 'dine_in' && tableNumber.value) form.table_number = tableNumber.value; });

let off;
onMounted(async () => {
  await load();
  await resolveTable();
  off = realtime.on('menu:updated', load); // админдин өзгөртүүсү дароо көрүнөт
});
const clock = setInterval(() => (minuteNow.value = bishkekMinute()), 30_000);
onUnmounted(() => {
  off?.();
  clearInterval(clock);
});

const mapUrl = computed(() => 'https://2gis.kg/bishkek/search/' + encodeURIComponent(cafe.value.address || ''));
function toTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}
</script>

<style scoped>
.page { min-height: 100vh; display: flex; flex-direction: column; }
.page > main { flex: 1; width: 100%; }

/* ---- Баш тилке: түнкү индиго, чоң аталыш, шырдак оюму ---- */
.hero { background: var(--night); color: #fff; position: relative; overflow: hidden; padding-bottom: 1.6rem; }
.hero-top { display: flex; justify-content: flex-end; align-items: center; gap: 0.9rem; padding-bottom: 0; }
.hero-top :deep(.seg) { background: rgba(255, 255, 255, 0.1); }
.hero-top :deep(.seg button) { color: #c9cce0; }
.hero-top :deep(.seg button.on) { color: var(--ink); background: #fff; }
.staff { color: #c9cce0; text-decoration: none; border-bottom: 1px solid rgba(255, 255, 255, 0.25); }
.staff:hover { color: #fff; }
.hero-in { padding-top: 1.4rem; padding-bottom: 1.2rem; text-align: center; }
.logo { width: 72px; height: 72px; border-radius: 20px; object-fit: cover; margin: 0 auto 0.8rem; display: block; }
.name { font-size: 3.6rem; font-weight: 700; line-height: 0.95; letter-spacing: -0.03em; margin: 0; color: #fff; }
.tagline { margin: 0.6rem 0 1.1rem; color: var(--saffron); font-weight: 700; font-size: 1.05rem; }
.facts { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; font-size: 0.9rem; }
.facts > * { background: rgba(255, 255, 255, 0.08); border-radius: 999px; padding: 0.35rem 0.8rem; color: #e3e5f2; text-decoration: none; }
.facts a:hover { background: rgba(255, 255, 255, 0.16); }
.open { display: inline-flex; align-items: center; gap: 0.45rem; }
.open i { width: 8px; height: 8px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.25); }
.open.shut i { background: #f87171; box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.25); }
.orn-wrap { color: var(--saffron); overflow: hidden; }

.closed { background: var(--brand); color: #fff; text-align: center; padding: 0.7rem; font-weight: 700; }
.active-order { display: flex; justify-content: center; align-items: baseline; gap: 0.7rem; background: var(--saffron); color: var(--ink); padding: 0.7rem; font-weight: 800; text-decoration: none; }

/* ---- Издөө жана категориялар ---- */
.sticky { position: sticky; top: 0; z-index: 10; background: rgba(243, 244, 248, 0.9); backdrop-filter: saturate(1.4) blur(12px); -webkit-backdrop-filter: saturate(1.4) blur(12px); border-bottom: 1px solid var(--line); }
.sticky-in { padding-top: 0.7rem; padding-bottom: 0.7rem; display: flex; flex-direction: column; gap: 0.6rem; }
.search { position: relative; display: block; }
.search svg { position: absolute; left: 0.85rem; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; }
.search input { padding-left: 2.5rem; border-radius: 999px; min-height: 44px; background: #fff; }
.chips { display: flex; gap: 0.45rem; overflow-x: auto; scrollbar-width: none; margin: 0 -1rem; padding: 0 1rem; }
.chips::-webkit-scrollbar { display: none; }
.chips button { flex: none; border: 1px solid var(--line); background: #fff; color: var(--ink); border-radius: 999px; padding: 0.45rem 1rem; font: inherit; font-weight: 700; font-size: 0.92rem; cursor: pointer; min-height: 38px; transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.12s; }
.chips button:active { transform: scale(0.96); }
.chips button.on { background: var(--night); color: #fff; border-color: var(--night); }

/* ---- Меню ---- */
.table-note { display: inline-block; font-weight: 800; background: var(--night); color: #fff; padding: 0.35rem 0.9rem; border-radius: 999px; }
.cat { margin-top: 1.8rem; scroll-margin-top: 140px; }
.cat h2 { display: flex; align-items: baseline; gap: 0.5rem; font-size: 1.3rem; margin-bottom: 0.9rem; }
.count { font-family: var(--font-body); font-size: 0.85rem; font-weight: 700; color: var(--muted); }
/* Карточка бардык экранда бирдей: кенен экранда жөн гана катарга көбүрөөк батат */
.items { display: grid; gap: 0.8rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); }

.item { display: flex; gap: 0.9rem; background: var(--surface); border-radius: var(--radius); padding: 0.6rem; box-shadow: var(--shadow); border: 1px solid transparent; transition: border-color 0.25s, box-shadow 0.25s; }
.item.incart { border-color: var(--saffron); }
.item.off { opacity: 0.55; }
.item.off .pic { filter: grayscale(1); }
.pic { position: relative; width: 116px; aspect-ratio: 1; flex: none; border-radius: 12px; display: grid; place-items: center; overflow: hidden; align-self: flex-start; }
.pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transform: scale(1.04); transition: opacity 0.5s, transform 0.8s var(--ease-out); }
.pic img.in { opacity: 1; transform: none; }
.emoji { font-size: 3.4rem; filter: drop-shadow(0 6px 8px rgba(28, 32, 56, 0.18)); }
.tone-0 { background: radial-gradient(circle at 30% 25%, #fff2e3, #fbd9c4); }
.tone-1 { background: radial-gradient(circle at 30% 25%, #f1faec, #cfe9c7); }
.tone-2 { background: radial-gradient(circle at 30% 25%, #eef4ff, #cddcf6); }
.tone-3 { background: radial-gradient(circle at 30% 25%, #fff7e0, #f6e0a8); }
.na { position: absolute; left: 6px; bottom: 6px; background: var(--night); color: #fff; font-size: 0.72rem; font-weight: 700; padding: 0.15rem 0.5rem; border-radius: 999px; }
.body { flex: 1; display: flex; flex-direction: column; min-width: 0; padding: 0.15rem 0.1rem 0.1rem 0; }
.body h3 { margin: 0 0 0.25rem; font-size: 1.02rem; line-height: 1.25; }
.desc { margin: 0 0 0.6rem; flex: 1; color: var(--muted); font-size: 0.86rem; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.foot { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.pw { display: flex; flex-direction: column; }
.price { font-family: var(--font-display); font-weight: 600; font-size: 1.05rem; letter-spacing: -0.01em; }
.weight { color: var(--muted); font-size: 0.8rem; }

/* «+» баскычы жана −/+ */
.add { width: 42px; height: 42px; border-radius: 50%; border: 0; background: var(--brand); color: #fff; display: grid; place-items: center; cursor: pointer; flex: none; transition: transform 0.15s var(--ease-spring), background 0.2s; box-shadow: 0 4px 12px rgba(198, 43, 50, 0.32); }
.add svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; }
.add:hover { background: var(--brand-dark); transform: rotate(90deg); }
.add:active { transform: scale(0.9); }
.stepper { display: inline-flex; align-items: center; background: var(--night); color: #fff; border-radius: 999px; padding: 3px; }
.stepper button { width: 36px; height: 36px; border-radius: 50%; border: 0; background: transparent; color: #fff; font: inherit; font-size: 1.2rem; font-weight: 700; cursor: pointer; }
.stepper button:hover { background: rgba(255, 255, 255, 0.12); }
.stepper b { min-width: 1.6rem; text-align: center; font-family: var(--font-display); font-weight: 600; }
.tick { animation: bump 0.35s var(--ease-out); }
.swap-enter-active, .swap-leave-active { transition: opacity 0.16s, transform 0.22s var(--ease-spring); }
.swap-enter-from, .swap-leave-to { opacity: 0; transform: scale(0.6); }

/* ---- Себет тилкеси ---- */
.cart-bar { position: fixed; left: 50%; bottom: calc(1rem + env(safe-area-inset-bottom)); transform: translateX(-50%); z-index: 30; width: min(calc(100vw - 2rem), 480px); display: flex; align-items: center; gap: 0.8rem; padding: 0.55rem 1.2rem 0.55rem 0.55rem; min-height: 60px; border: 0; border-radius: 999px; background: var(--night); color: #fff; font: inherit; cursor: pointer; box-shadow: 0 0 0 1px #4a5078, 0 14px 34px rgba(28, 32, 56, 0.38); }
.cart-bar .cnt { width: 46px; height: 46px; border-radius: 50%; background: var(--saffron); color: var(--ink); display: grid; place-items: center; font-family: var(--font-display); font-weight: 700; font-size: 1.05rem; animation: bump 0.4s var(--ease-out); }
.cart-bar .lbl { font-weight: 800; font-size: 1.05rem; }
.cart-bar .sum { margin-left: auto; font-family: var(--font-display); font-weight: 600; font-size: 1.1rem; }
.rise-enter-active { transition: transform 0.45s var(--ease-spring), opacity 0.2s; }
.rise-leave-active { transition: transform 0.25s ease-in, opacity 0.2s; }
.rise-enter-from, .rise-leave-to { transform: translate(-50%, 140%); opacity: 0; }

/* ---- Себет жана заказ ---- */
.lines { list-style: none; padding: 0; margin: 0 0 1rem; }
.lines li { display: flex; align-items: center; gap: 0.7rem; padding: 0.7rem 0; border-bottom: 1px solid var(--line); }
.em { width: 44px; height: 44px; border-radius: 12px; background: var(--saffron-soft); display: grid; place-items: center; font-size: 1.5rem; flex: none; overflow: hidden; }
.em img { width: 100%; height: 100%; object-fit: cover; }
.ln { flex: 1; min-width: 0; }
.qty { display: inline-flex; align-items: center; gap: 0.5rem; }
.qty b { min-width: 1.2rem; text-align: center; }
.total { font-size: 1.15rem; padding: 0.7rem 0; }
.total b { font-family: var(--font-display); font-weight: 600; }
.radio { display: flex; align-items: center; gap: 0.6rem; padding: 0.7rem 0.8rem; border: 1px solid var(--line); border-radius: 12px; cursor: pointer; transition: border-color 0.2s, background 0.2s; }
.radio:has(input:checked) { border-color: var(--night); background: #f7f8fb; }
.radio input { accent-color: var(--brand); }
.qrbox { display: flex; gap: 1rem; align-items: center; background: #f7f8fb; border-radius: 12px; padding: 0.8rem; }
.qrbox img { width: 140px; height: 140px; border-radius: 8px; background: #fff; }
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
.demo-note { color: #9a9fbd; padding-top: 0; padding-bottom: 0.4rem; margin: 0 auto; }
/* Телефондо аталыш менен «Өйдө» бир катарда, шилтемелер астында */
@media (max-width: 639px) { .sf-links { order: 3; width: 100%; } }
</style>
