<template>
  <div class="page">
    <header class="hero">
      <div class="container hero-in">
        <div class="logo" aria-hidden="true">
          <img v-if="isImg(cafe.logo)" :src="cafe.logo" alt="" />
          <span v-else>{{ cafe.logo || '☕' }}</span>
        </div>
        <div class="info">
          <h1>{{ cafe.name }}</h1>
          <div class="meta small">
            <span>📍 {{ cafe.address }}</span>
            <span>🕘 {{ cafe.hours }}</span>
            <a :href="'tel:' + (cafe.phone || '').replace(/\s/g, '')">📞 {{ cafe.phone }}</a>
          </div>
        </div>
        <div class="hero-tools">
          <LangSwitch />
          <router-link to="/login" class="staff small">{{ t('staffLogin') }}</router-link>
        </div>
      </div>
    </header>

    <div v-if="!cafe.accepting_orders" class="closed">{{ t('notAccepting') }}</div>
    <router-link v-if="lastOrder" :to="'/order/' + lastOrder.id" class="active-order">
      {{ t('orderNo') }}{{ lastOrder.number }} — {{ t('statusTitle') }} →
    </router-link>

    <div class="sticky">
      <div class="container sticky-in">
        <input v-model="q" type="search" :placeholder="t('search')" :aria-label="t('search2')" />
        <div class="chips" role="tablist">
          <button :class="{ on: activeCat === null }" @click="activeCat = null">{{ t('all') }}</button>
          <button v-for="c in categories" :key="c.id" :class="{ on: activeCat === c.id }" @click="activeCat = c.id">
            {{ catName(c) }}
          </button>
        </div>
      </div>
    </div>

    <main class="container">
      <p v-if="tableNumber" class="table-note">🪑 {{ t('tableNo') }}{{ tableNumber }}</p>
      <section v-for="c in visibleCats" :key="c.id" class="cat">
        <h2>{{ catName(c) }}</h2>
        <div class="items">
          <article v-for="it in itemsOf(c.id)" :key="it.id" class="item" :class="{ off: !it.is_available }">
            <div class="pic">
              <img v-if="it.image_url" :src="it.image_url" :alt="it.name" loading="lazy" />
              <span v-else aria-hidden="true">{{ it.emoji }}</span>
              <span v-if="!it.is_available" class="badge b-cancelled na">{{ t('unavailable') }}</span>
            </div>
            <div class="body">
              <h3>{{ it.name }}</h3>
              <p class="desc small muted">{{ it.description }}</p>
              <div class="foot">
                <div>
                  <div class="price num">{{ formatSom(it.price) }}</div>
                  <div class="small muted">{{ it.weight }}</div>
                </div>
                <template v-if="it.is_available && cafe.accepting_orders">
                  <div v-if="cart.qtyOf(it.id)" class="qty">
                    <button class="btn btn-sm" aria-label="−" @click="cart.dec(it.id)">−</button>
                    <b class="num">{{ cart.qtyOf(it.id) }}</b>
                    <button class="btn btn-sm" aria-label="+" @click="cart.add(it)">+</button>
                  </div>
                  <button v-else class="btn btn-primary btn-sm" @click="cart.add(it)">+ {{ t('add') }}</button>
                </template>
              </div>
            </div>
          </article>
        </div>
      </section>
      <p v-if="!visibleCats.length" class="empty">{{ t('noData') }}</p>
      <p class="demo-note small muted">{{ t('demoBanner') }}</p>
    </main>

    <button v-if="cart.count" class="cart-fab btn btn-primary btn-lg" @click="openCart">
      🛒 {{ t('cart') }} · {{ cart.count }} · <span class="num">{{ formatSom(cart.total) }}</span>
    </button>

    <!-- Себет жана заказ берүү -->
    <div v-if="sheet" class="modal-bg" @click.self="sheet = null">
      <div class="modal" role="dialog" aria-modal="true">
        <template v-if="sheet === 'cart'">
          <div class="row"><h2>{{ t('cart') }}</h2><div class="spacer" /><button class="btn btn-ghost" @click="sheet = null">✕</button></div>
          <p v-if="!cart.count" class="empty">{{ t('cartEmpty') }}</p>
          <ul class="lines">
            <li v-for="l in cart.lines" :key="l.id">
              <span class="em">{{ l.emoji }}</span>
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
            <button class="btn btn-primary btn-lg" :disabled="!cart.count || !cafe.accepting_orders" @click="sheet = 'checkout'">{{ t('checkout') }} →</button>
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
const itemsOf = (cid) => filtered.value.filter((i) => i.category_id === cid);
const visibleCats = computed(() =>
  categories.value.filter((c) => (activeCat.value === null || c.id === activeCat.value) && itemsOf(c.id).length),
);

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
onUnmounted(() => off?.());
</script>

<style scoped>
.page { padding-bottom: 6rem; }
.hero { background: linear-gradient(135deg, #8a3b12, #b4561f); color: #fff; }
.hero-in { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; padding-top: 1.2rem; padding-bottom: 1.2rem; }
.logo { width: 64px; height: 64px; border-radius: 16px; background: rgba(255, 255, 255, 0.16); display: grid; place-items: center; font-size: 2.2rem; overflow: hidden; flex: none; }
.logo img { width: 100%; height: 100%; object-fit: cover; }
.info { flex: 1; min-width: 200px; }
.info h1 { margin: 0 0 0.25rem; font-size: 1.6rem; }
.meta { display: flex; gap: 0.3rem 1rem; flex-wrap: wrap; opacity: 0.92; }
.meta a { color: #fff; text-decoration: none; }
.hero-tools { display: flex; align-items: center; gap: 0.75rem; }
.hero-tools :deep(.seg) { background: rgba(255, 255, 255, 0.16); }
.hero-tools :deep(.seg button) { color: #fff; }
.hero-tools :deep(.seg button.on) { color: var(--ink); }
.staff { color: #fde7d6; }
.closed { background: var(--danger); color: #fff; text-align: center; padding: 0.6rem; font-weight: 700; }
.active-order { display: block; text-align: center; background: var(--info-soft); color: var(--info); padding: 0.6rem; font-weight: 700; text-decoration: none; }
.sticky { position: sticky; top: 0; z-index: 10; background: rgba(247, 242, 236, 0.95); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
.sticky-in { padding-top: 0.6rem; padding-bottom: 0.6rem; display: flex; flex-direction: column; gap: 0.5rem; }
.chips { display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; }
.chips button { flex: none; border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 0.4rem 0.9rem; font: inherit; font-weight: 600; cursor: pointer; min-height: 36px; }
.chips button.on { background: var(--ink); color: #fff; border-color: var(--ink); }
.table-note { font-weight: 700; color: var(--brand); }
.cat { margin-top: 1.2rem; }
.items { display: grid; gap: 0.8rem; grid-template-columns: 1fr; }
@media (min-width: 560px) { .items { grid-template-columns: 1fr 1fr; } }
@media (min-width: 960px) { .items { grid-template-columns: repeat(3, 1fr); } }
.item { display: flex; gap: 0.8rem; background: #fff; border: 1px solid var(--line); border-radius: var(--radius); padding: 0.7rem; box-shadow: var(--shadow); }
.item.off { opacity: 0.6; }
.pic { position: relative; width: 96px; height: 96px; flex: none; border-radius: 12px; background: var(--brand-soft); display: grid; place-items: center; font-size: 3rem; overflow: hidden; }
.pic img { width: 100%; height: 100%; object-fit: cover; }
.na { position: absolute; bottom: 4px; left: 4px; }
.body { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.body h3 { margin: 0 0 0.2rem; }
.desc { margin: 0 0 0.4rem; flex: 1; }
.foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 0.5rem; }
.price { font-weight: 800; font-size: 1.05rem; }
.qty { display: inline-flex; align-items: center; gap: 0.5rem; }
.qty b { min-width: 1.2rem; text-align: center; }
.cart-fab { position: fixed; left: 50%; bottom: calc(1rem + env(safe-area-inset-bottom)); transform: translateX(-50%); border-radius: 999px; box-shadow: 0 10px 30px rgba(138, 59, 18, 0.4); z-index: 30; width: min(92vw, 460px); }
.lines { list-style: none; padding: 0; margin: 0 0 1rem; }
.lines li { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0; border-bottom: 1px solid var(--line); }
.em { font-size: 1.6rem; }
.ln { flex: 1; min-width: 0; }
.total { font-size: 1.15rem; padding: 0.6rem 0; }
.radio { display: flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0.7rem; border: 1px solid var(--line); border-radius: 10px; cursor: pointer; }
.qrbox { display: flex; gap: 1rem; align-items: center; background: #fbf8f5; border-radius: 12px; padding: 0.8rem; }
.qrbox img { width: 140px; height: 140px; border-radius: 8px; background: #fff; }
.demo-note { margin-top: 2rem; text-align: center; }
</style>
