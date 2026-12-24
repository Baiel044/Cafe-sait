<template>
  <div>
    <StaffBar :title="t('cashier')">
      <button v-if="!soundOk" class="btn btn-sm" @click="enableSound">🔔 {{ t('soundOn') }}</button>
      <select v-model="printerWidth" class="pw" aria-label="printer width">
        <option value="80">🖨 80 мм</option>
        <option value="58">🖨 58 мм</option>
      </select>
    </StaffBar>

    <div class="container">
      <!-- Смена ачык эмес -->
      <form v-if="loaded && !shift" class="card stack open-shift" @submit.prevent="doOpenShift">
        <h2>{{ t('openShift') }}</h2>
        <p class="muted">{{ t('shiftClosedHint') }}</p>
        <label class="field"><span>{{ t('openingCash') }}</span><input v-model.number="openingCash" type="number" min="0" step="0.01" /></label>
        <button class="btn btn-primary btn-lg">{{ t('openShift') }}</button>
      </form>

      <template v-if="shift">
        <section class="shiftbar card">
          <div class="stat"><span>{{ t('shift') }} #{{ shift.id }}</span><b>{{ formatTime(shift.opened_at) }}</b></div>
          <div class="stat"><span>{{ t('ordersCount') }}</span><b class="num">{{ shift.totals.orders }}</b></div>
          <div class="stat"><span>{{ t('total') }}</span><b class="num">{{ formatSom(shift.totals.total) }}</b></div>
          <div class="stat"><span>💵 {{ t('cash') }}</span><b class="num">{{ formatSom(shift.totals.total_cash) }}</b></div>
          <div class="stat"><span>💳 {{ t('card') }}</span><b class="num">{{ formatSom(shift.totals.total_card) }}</b></div>
          <div class="stat"><span>📱 QR</span><b class="num">{{ formatSom(shift.totals.total_qr) }}</b></div>
          <div class="stat"><span>{{ t('cancelled') }}</span><b class="num">{{ shift.totals.cancelled.count }}</b></div>
          <div class="spacer"></div>
          <button class="btn btn-primary" @click="openManual">＋ {{ t('createOrder') }}</button>
          <button class="btn" @click="modal = 'close'">{{ t('closeShift') }}</button>
        </section>

        <!-- Столдордун чакыруулары -->
        <section v-if="calls.length" class="tcalls" :aria-label="t('callsTitle')">
          <h2>🔔 {{ t('callsTitle') }}</h2>
          <ul>
            <li v-for="c in calls" :key="c.id">
              <b class="no">{{ t('tableNo') }}{{ c.table_number }}</b>
              <span>{{ c.kind === 'bill' ? '🧾 ' + t('callBill') : '🙋 ' + t('callWaiter') }}</span>
              <span class="small muted">{{ ago(c) }}</span>
              <button class="btn btn-ok btn-sm" @click="finishCall(c)">✓ {{ t('callDone') }}</button>
            </li>
          </ul>
        </section>

        <!-- 0. Сайттан «Алып кетүү»: ырасталмайынча кухняга кетпейт -->
        <section v-if="pending.length" class="confirm">
          <h2>📞 {{ t('toConfirm') }} <span class="badge b-pending">{{ pending.length }}</span></h2>
          <p class="small muted">{{ t('confirmHint') }}</p>
          <div class="confirm-list">
            <article v-for="o in pending" :key="o.id" class="ocard card" :class="{ flash: fresh.has(o.id) }">
              <header class="row">
                <b class="no">№{{ o.order_number }}</b>
                <span class="small">{{ o.customer_name }}</span>
                <div class="spacer"></div>
                <span class="small muted">{{ formatTime(o.created_at) }}</span>
              </header>
              <a class="call num" :href="'tel:' + o.customer_phone.replace(/[^+\d]/g, '')">{{ o.customer_phone }}</a>
              <PayBadge :order="o" />
              <OrderItems :items="o.items" />
              <p v-if="o.comment" class="comment">💬 {{ o.comment }}</p>
              <footer class="row">
                <b class="sum num">{{ formatSom(o.total_amount) }}</b>
                <div class="spacer"></div>
                <button class="btn btn-danger btn-sm" @click="startCancel(o)">{{ t('reject') }}</button>
                <button v-if="o.payment_claimed_at" class="btn btn-sm" @click="startPay(o)">{{ t('pay') }}</button>
                <button class="btn btn-ok" @click="setStatus(o, 'accepted')">{{ t('confirmOrder') }}</button>
              </footer>
            </article>
          </div>
        </section>

        <div class="cols">
          <!-- 1. Жаңы жана кухняда даярдалып жаткан заказдар -->
          <section class="col">
            <h2>🔥 {{ t('inKitchen') }} <span class="badge b-cooking">{{ cooking.length }}</span></h2>
            <p v-if="!cooking.length" class="empty">{{ t('noOrders') }}</p>
            <article v-for="o in cooking" :key="o.id" class="ocard card" :class="{ flash: fresh.has(o.id) }">
              <header class="row">
                <b class="no">№{{ o.order_number }}</b>
                <span class="badge" :class="'b-' + o.status">{{ t(o.status === 'accepted' ? 'st_new' : 'st_' + o.status) }}</span>
                <div class="spacer"></div>
                <span class="small muted">{{ formatTime(o.created_at) }}</span>
              </header>
              <div class="small muted">
                {{ [where(o), who(o)].filter(Boolean).join(' · ') }}
              </div>
              <PayBadge :order="o" />
              <OrderItems :items="o.items" />
              <p v-if="o.comment" class="comment">💬 {{ o.comment }}</p>
              <footer class="row">
                <b class="sum num">{{ formatSom(o.total_amount) }}</b>
                <div class="spacer"></div>
                <button v-if="!o.paid_at" class="btn btn-danger btn-sm" @click="startCancel(o)">{{ t('cancel') }}</button>
                <button v-if="!o.paid_at" class="btn btn-sm" :class="{ 'btn-ok': o.payment_claimed_at }" @click="startPay(o)">{{ t('prepay') }}</button>
              </footer>
            </article>
          </section>

          <!-- 2. Даяр — кардарга берүү -->
          <section class="col">
            <h2>✅ {{ t('readyToServe') }} <span class="badge b-ready">{{ ready.length }}</span></h2>
            <p v-if="!ready.length" class="empty">{{ t('noOrders') }}</p>
            <article v-for="o in ready" :key="o.id" class="ocard card ready">
              <header class="row">
                <b class="no">№{{ o.order_number }}</b>
                <span class="small">{{ where(o) }}</span>
                <div class="spacer"></div>
                <span class="small muted">{{ o.customer_name }}</span>
              </header>
              <PayBadge :order="o" />
              <OrderItems :items="o.items" :show-price="false" />
              <button class="btn btn-ok btn-block" @click="setStatus(o, 'served')">{{ t('markServed') }}</button>
              <button v-if="!o.paid_at" class="btn btn-sm btn-block" @click="startPay(o)">{{ t('prepay') }} · {{ formatSom(o.total_amount) }}</button>
            </article>
          </section>

          <!-- 3. Берилди — төлөм күтүүдө (төлөм акырында) -->
          <section class="col">
            <h2>💰 {{ t('waiting') }} <span class="badge b-accepted">{{ waiting.length }}</span></h2>
            <p v-if="!waiting.length" class="empty">{{ t('noOrders') }}</p>
            <article v-for="o in waiting" :key="o.id" class="ocard card">
              <header class="row">
                <b class="no">№{{ o.order_number }}</b>
                <span class="badge" :class="o.type === 'dine_in' ? 'b-paid' : 'b-cooking'">{{ where(o) }}</span>
                <div class="spacer"></div>
                <span class="small muted">{{ formatTime(o.created_at) }}</span>
              </header>
              <div class="small muted">
                {{ [who(o), `${methodIcon[o.payment_method]} ${t(o.payment_method)}`].filter(Boolean).join(' · ') }}
              </div>
              <PayBadge :order="o" />
              <OrderItems :items="o.items" />
              <footer class="row">
                <b class="sum num">{{ formatSom(o.total_amount) }}</b>
                <div class="spacer"></div>
                <button class="btn btn-danger btn-sm" @click="startCancel(o)">{{ t('cancel') }}</button>
                <button class="btn btn-ok" @click="startPay(o)">{{ t('pay') }}</button>
              </footer>
            </article>

            <details class="hist">
              <summary>{{ t('history') }} ({{ history.length }})</summary>
              <table class="tbl small">
                <tr v-for="o in history" :key="o.id">
                  <td>№{{ o.order_number }}</td>
                  <td><span class="badge" :class="'b-' + o.status">{{ t('st_' + o.status) }}</span></td>
                  <td class="num right">{{ formatSom(o.total_amount) }}</td>
                  <td><button v-if="o.receipt_number" class="btn btn-sm" @click="reprint(o)">🖨</button></td>
                </tr>
              </table>
            </details>
          </section>
        </div>
      </template>
    </div>

    <!-- Төлөм -->
    <div v-if="modal === 'pay' && current" class="modal-bg" @click.self="modal = null">
      <form class="modal stack" @submit.prevent="doPay">
        <h2>{{ t('pay') }} — №{{ current.order_number }}</h2>
        <div class="row big"><span>{{ t('total') }}</span><div class="spacer" /><b class="num">{{ formatSom(current.total_amount) }}</b></div>
        <div class="seg">
          <button v-for="m in ['cash', 'card', 'qr']" :key="m" type="button" :class="{ on: payMethod === m }" @click="payMethod = m">{{ methodIcon[m] }} {{ t(m) }}</button>
        </div>
        <template v-if="payMethod === 'cash'">
          <label class="field"><span>{{ t('received') }}</span><input ref="recvInput" v-model.number="received" type="number" min="0" step="0.01" inputmode="decimal" /></label>
          <div class="row">
            <button v-for="v in quickCash" :key="v" type="button" class="btn btn-sm" @click="received = v">{{ formatSom(v, false) }}</button>
          </div>
          <div class="row big change"><span>{{ t('changeDue') }}</span><div class="spacer" /><b class="num">{{ changeDue >= 0 ? formatSom(changeDue) : '—' }}</b></div>
        </template>
        <p v-if="payMethod === 'qr'" class="small muted">{{ t('qrHint') }}</p>
        <div class="row">
          <button type="button" class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" />
          <button class="btn btn-ok btn-lg" :disabled="busy || (payMethod === 'cash' && changeDue < 0)">✓ {{ t('paid') }}</button>
        </div>
      </form>
    </div>

    <!-- Чек -->
    <div v-if="modal === 'receipt' && receipt" class="modal-bg" @click.self="modal = null">
      <div class="modal stack">
        <h2>{{ t('receipt') }} №{{ receipt.receipt.receipt_number }}</h2>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="receipt-preview" v-html="receiptHtml(receipt)"></div>
        <div class="row"><button class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" /><button class="btn btn-primary" @click="printReceipt(receipt, Number(printerWidth))">🖨 {{ t('print') }}</button></div>
      </div>
    </div>

    <!-- Жокко чыгаруу -->
    <div v-if="modal === 'cancel' && current" class="modal-bg" @click.self="modal = null">
      <form class="modal stack" @submit.prevent="doCancel">
        <h2>{{ t('cancel') }} — №{{ current.order_number }}</h2>
        <label class="field"><span>{{ t('reason') }} *</span><textarea v-model="reason" required minlength="3"></textarea></label>
        <label v-if="askPin" class="field">
          <span>{{ t('adminPin') }} *</span>
          <input v-model="pin" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required />
          <small class="muted">{{ t('adminPinHint') }}</small>
        </label>
        <div class="row"><button type="button" class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" /><button class="btn btn-danger" :disabled="reason.trim().length < 3 || (askPin && pin.length < 4)">{{ t('cancel') }}</button></div>
      </form>
    </div>

    <!-- Сменаны жабуу -->
    <div v-if="modal === 'close' && shift" class="modal-bg" @click.self="modal = null">
      <form class="modal stack" @submit.prevent="doCloseShift">
        <h2>{{ t('closeShift') }} — {{ t('xReport') }}</h2>
        <table class="tbl">
          <tr><td>{{ t('ordersCount') }}</td><td class="right num">{{ shift.totals.orders }}</td></tr>
          <tr><td>{{ t('total') }}</td><td class="right num"><b>{{ formatSom(shift.totals.total) }}</b></td></tr>
          <tr><td>{{ t('cash') }}</td><td class="right num">{{ formatSom(shift.totals.total_cash) }}</td></tr>
          <tr><td>{{ t('card') }}</td><td class="right num">{{ formatSom(shift.totals.total_card) }}</td></tr>
          <tr><td>QR</td><td class="right num">{{ formatSom(shift.totals.total_qr) }}</td></tr>
          <tr><td>{{ t('cancelled') }}</td><td class="right num">{{ shift.totals.cancelled.count }} / {{ formatSom(shift.totals.cancelled.amount) }}</td></tr>
          <tr><td>{{ t('refunded') }}</td><td class="right num">{{ shift.totals.refunds.count }} / {{ formatSom(shift.totals.refunds.amount) }}</td></tr>
          <tr><td>{{ t('openingCash') }}</td><td class="right num">{{ formatSom(shift.opening_cash) }}</td></tr>
          <tr><td><b>{{ t('expectedCash') }}</b></td><td class="right num"><b>{{ formatSom(shift.totals.expected_cash) }}</b></td></tr>
        </table>
        <p v-if="waiting.length" class="warnbox small">⚠ {{ t('waiting') }}: {{ waiting.length }}</p>
        <label class="field"><span>{{ t('closingCash') }}</span><input v-model.number="closingCash" type="number" min="0" step="0.01" /></label>
        <div class="row"><button type="button" class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" /><button class="btn btn-primary">{{ t('closeShift') }} + {{ t('zReport') }}</button></div>
      </form>
    </div>

    <!-- Z-отчет -->
    <div v-if="modal === 'z' && zShift" class="modal-bg" @click.self="modal = null">
      <div class="modal stack">
        <h2>{{ t('zReport') }} — {{ t('shift') }} #{{ zShift.id }}</h2>
        <table class="tbl">
          <tr><td>{{ t('total') }}</td><td class="right num"><b>{{ formatSom(zShift.z_report.total) }}</b></td></tr>
          <tr><td>{{ t('expectedCash') }}</td><td class="right num">{{ formatSom(zShift.z_report.expected_cash) }}</td></tr>
          <tr><td>{{ t('closingCash') }}</td><td class="right num">{{ formatSom(zShift.closing_cash) }}</td></tr>
          <tr><td><b>{{ t('difference') }}</b></td><td class="right num" :class="{ bad: zShift.z_report.difference !== 0 }"><b>{{ formatSom(zShift.z_report.difference) }}</b></td></tr>
        </table>
        <div class="row"><button class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" /><button class="btn btn-primary" @click="printZReport(zShift, cafeName, Number(printerWidth))">🖨 {{ t('print') }}</button></div>
      </div>
    </div>

    <!-- Кассадан заказ түзүү -->
    <div v-if="modal === 'manual'" class="modal-bg" @click.self="modal = null">
      <form class="modal stack wide" @submit.prevent="doManual">
        <h2>{{ t('createOrder') }}</h2>
        <input v-model="manualQ" type="search" :placeholder="t('search')" />
        <div class="mlist">
          <button v-for="it in manualItems" :key="it.key" type="button" class="mitem" :disabled="!it.item.is_available" @click="addManual(it.key)">
            <span>{{ it.item.emoji }} {{ withPortion(loc(it.item), it.portion) }}</span><span class="num muted">{{ formatSom(it.price, false) }}</span>
            <b v-if="manual.lines[it.key]" class="cnt">{{ manual.lines[it.key] }}</b>
          </button>
        </div>
        <ul class="mlines">
          <li v-for="(q, id) in manual.lines" :key="id" class="row">
            <span>{{ withPortion(loc(menuMap[id].item), menuMap[id].portion) }}</span><div class="spacer" />
            <button type="button" class="btn btn-sm" @click="decManual(id)">−</button><b class="num">{{ q }}</b>
            <button type="button" class="btn btn-sm" @click="addManual(id)">+</button>
          </li>
        </ul>
        <div class="seg">
          <button type="button" :class="{ on: manual.type === 'dine_in' }" @click="manual.type = 'dine_in'">{{ t('dine_in') }}</button>
          <button type="button" :class="{ on: manual.type === 'takeaway' }" @click="manual.type = 'takeaway'">{{ t('takeaway') }}</button>
        </div>
        <label v-if="manual.type === 'dine_in'" class="field"><span>{{ t('tableNo') }}</span><input v-model.number="manual.table_number" type="number" min="1" /></label>
        <label class="field"><span>{{ t('comment') }}</span><input v-model="manual.comment" type="text" /></label>
        <div class="row big"><span>{{ t('total') }}</span><div class="spacer" /><b class="num">{{ formatSom(manualTotal) }}</b></div>
        <div class="row"><button type="button" class="btn" @click="modal = null">{{ t('close') }}</button><div class="spacer" /><button class="btn btn-primary" :disabled="!Object.keys(manual.lines).length">{{ t('createOrder') }}</button></div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { api, realtime } from '../api/index.js';
import { t, loc } from '../i18n.js';
import { portionsOf, withPortion } from '../../shared/portions.js';
import { matcher } from '../utils/search.js';
import { cafeName, setCafeName } from '../utils/cafe.js';
import { useAuth } from '../stores/auth.js';
import { formatSom, sub, mul, sum } from '../utils/money.js';
import { formatTime, dayKey } from '../utils/time.js';
import { beep, unlockSound } from '../utils/sound.js';
import { printReceipt, printZReport, receiptHtml } from '../utils/print.js';
import { toast, toastError } from '../utils/toast.js';
import StaffBar from '../components/StaffBar.vue';
import OrderItems from '../components/OrderItems.vue';
import PayBadge from '../components/PayBadge.vue';

const methodIcon = { cash: '💵', card: '💳', qr: '📱' };
const orders = ref([]);
const shift = ref(null);
const loaded = ref(false);
const modal = ref(null);
const current = ref(null);
const busy = ref(false);
const openingCash = ref(0);
const closingCash = ref(0);
const payMethod = ref('cash');
const received = ref(0);
const recvInput = ref(null);
const reason = ref('');
const receipt = ref(null);
const zShift = ref(null);
const pin = ref('');
const fresh = reactive(new Set());
const soundOk = ref(false);
const printerWidth = ref(localStorage.getItem('cafe-printer-width') || '80');
watch(printerWidth, (v) => localStorage.setItem('cafe-printer-width', v));

const byTime = (a, b) => a.created_at - b.created_at;
const where = (o) => (o.type === 'dine_in' ? t('tableNo') + o.table_number : t('takeaway'));
// Столдогу кардардан аты-жөнү суралбайт
const who = (o) => (o.source === 'cashier' ? t('walkIn') : [o.customer_name, o.customer_phone].filter(Boolean).join(' · '));
const pending = computed(() => orders.value.filter((o) => o.status === 'pending').sort(byTime));
const cooking = computed(() => orders.value.filter((o) => ['accepted', 'cooking'].includes(o.status)).sort(byTime));
const ready = computed(() => orders.value.filter((o) => o.status === 'ready').sort(byTime));
const waiting = computed(() => orders.value.filter((o) => o.status === 'served').sort(byTime));
const history = computed(() =>
  orders.value.filter((o) => ['paid', 'cancelled', 'refunded'].includes(o.status)).sort((a, b) => b.updated_at - a.updated_at),
);
const changeDue = computed(() => (current.value ? sub(received.value || 0, current.value.total_amount) : 0));
const quickCash = computed(() => {
  if (!current.value) return [];
  const tot = current.value.total_amount;
  const set = new Set([tot, Math.ceil(tot / 100) * 100, Math.ceil(tot / 500) * 500, Math.ceil(tot / 1000) * 1000, 5000]);
  return [...set].filter((v) => v >= tot).sort((a, b) => a - b).slice(0, 5);
});

async function load() {
  try {
    const today = dayKey(Date.now());
    const [active, todays, sh] = await Promise.all([
      api.listOrders({ status: 'pending,accepted,cooking,ready,served' }),
      api.listOrders({ date: today }),
      api.currentShift(),
    ]);
    const map = new Map([...todays, ...active].map((o) => [o.id, o]));
    orders.value = [...map.values()];
    shift.value = sh;
  } catch (e) {
    toastError(e);
  }
  loaded.value = true;
}

// ---- столдордун чакыруулары ----
const calls = ref([]);
const nowTs = ref(Date.now());
const ago = (c) => {
  const n = Math.floor((nowTs.value - c.created_at) / 60_000);
  return n < 1 ? t('callNow') : t('callAgo', { n });
};
async function loadCalls() {
  try {
    calls.value = await api.listCalls();
    nowTs.value = Date.now();
  } catch (e) {
    toastError(e);
  }
}
async function finishCall(c) {
  try {
    await api.finishCall(c.id);
  } catch (e) {
    toastError(e);
  }
  await loadCalls();
}
const clock = setInterval(loadCalls, 60_000); // «мүнөт мурун» жана эскирген чакыруулар

async function loadCafe() {
  try {
    setCafeName((await api.settings()).name);
  } catch {
    /* */
  }
}

function enableSound() {
  soundOk.value = unlockSound();
  beep(1);
}

async function doOpenShift() {
  try {
    shift.value = await api.openShift(Number(openingCash.value) || 0);
  } catch (e) {
    toastError(e);
  }
}

function startPay(o) {
  current.value = o;
  payMethod.value = o.payment_method || 'cash';
  received.value = o.total_amount;
  modal.value = 'pay';
  nextTick(() => recvInput.value?.select());
}

async function doPay() {
  busy.value = true;
  try {
    await api.payOrder(current.value.id, { method: payMethod.value, received_amount: payMethod.value === 'cash' ? Number(received.value) : undefined });
    // «Төлөндү» — заказдын акыркы кадамы: чек түзүлөт жана басылат
    receipt.value = await api.getReceipt(current.value.id);
    modal.value = 'receipt';
    printReceipt(receipt.value, Number(printerWidth.value));
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busy.value = false;
  }
}

async function reprint(o) {
  try {
    printReceipt(await api.getReceipt(o.id), Number(printerWidth.value));
  } catch (e) {
    toastError(e);
  }
}

function startCancel(o) {
  current.value = o;
  reason.value = '';
  pin.value = '';
  modal.value = 'cancel';
}
// Тамак даяр болгондон кийин кассир өз алдынча жокко чыгара албайт (сервер да текшерет)
const auth = useAuth();
const askPin = computed(() => auth.role === 'cashier' && ['ready', 'served'].includes(current.value?.status));

async function doCancel() {
  try {
    await api.cancelOrder(current.value.id, { reason: reason.value, ...(askPin.value && { pin: pin.value }) });
    modal.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function setStatus(o, status) {
  try {
    await api.setOrderStatus(o.id, status);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function doCloseShift() {
  try {
    zShift.value = await api.closeShift(Number(closingCash.value) || 0);
    shift.value = null;
    modal.value = 'z';
    printZReport(zShift.value, cafeName.value, Number(printerWidth.value));
  } catch (e) {
    toastError(e);
  }
}

// ---- кассадан заказ ----
const menu = ref([]);
// Ар бир порция өзүнчө баскыч: «Лагман», «Лагман (0,7)», «Лагман (0,5)»
const entries = (items) => items.flatMap((item) => portionsOf(item).map((p) => ({ ...p, item, key: `${item.id}:${p.portion}` })));
const menuMap = computed(() => Object.fromEntries(entries(menu.value).map((e) => [e.key, e])));
const manualQ = ref('');
const manual = reactive({ lines: {}, type: 'takeaway', table_number: null, comment: '' });
const manualItems = computed(() => entries(menu.value.filter(matcher(manualQ.value))));
const manualTotal = computed(() => sum(Object.entries(manual.lines).map(([id, q]) => mul(menuMap.value[id]?.price || 0, q))));

async function openManual() {
  menu.value = (await api.getMenu()).items;
  Object.assign(manual, { lines: {}, type: 'takeaway', table_number: null, comment: '' });
  manualQ.value = '';
  modal.value = 'manual';
}
const addManual = (key) => (manual.lines[key] = (manual.lines[key] || 0) + 1);
function decManual(id) {
  if (--manual.lines[id] <= 0) delete manual.lines[id];
}
async function doManual() {
  try {
    const o = await api.createOrderAsCashier({
      type: manual.type,
      table_number: manual.type === 'dine_in' ? manual.table_number : null,
      comment: manual.comment,
      items: Object.entries(manual.lines).map(([key, q]) => ({ menu_item_id: menuMap.value[key].item.id, portion: menuMap.value[key].portion, quantity: q })),
    });
    modal.value = null;
    await load();
    // Кассадан түзүлгөн заказ да ошол замат кухняга кетет; төлөм тамак берилгенден кийин
    fresh.add(o.id);
    setTimeout(() => fresh.delete(o.id), 15000);
  } catch (e) {
    toastError(e);
  }
}

// ---- реалдуу убакыт ----
const offs = [];
onMounted(() => {
  load();
  loadCalls();
  loadCafe();
  soundOk.value = unlockSound();
  offs.push(
    realtime.on('order:new', async (d) => {
      await load();
      fresh.add(d.id);
      setTimeout(() => fresh.delete(d.id), 15000);
      beep(3);
      toast(`🔔 ${t('newOrder')} №${d.order_number}`);
    }),
    realtime.on('table:call', async (d) => {
      await loadCalls();
      beep(2);
      toast(`${d.kind === 'bill' ? '🧾' : '🔔'} ${t('tableNo')}${d.table_number}: ${t(d.kind === 'bill' ? 'callBill' : 'callWaiter')}`);
    }),
    realtime.on('table:call_done', loadCalls),
    realtime.on('order:claim', async (d) => {
      await load();
      beep(2);
      toast(`📱 №${d.order_number}: ${t('claimed')}`);
    }),
    realtime.on('order:status', (d) => {
      if (d.status === 'ready') beep(1);
      load();
    }),
    realtime.on('db:reset', load),
    realtime.on('sync', () => (load(), loadCalls())),
  );
});
onUnmounted(() => {
  clearInterval(clock);
  offs.forEach((f) => f());
});
</script>

<style scoped>
.pw { width: auto; min-height: 32px; padding: 0.2rem 0.4rem; background: rgba(255, 255, 255, 0.12); color: #fff; border-color: transparent; }
.pw option { color: #000; }
.open-shift { max-width: 420px; margin: 2rem auto; }
.shiftbar { display: flex; flex-wrap: wrap; gap: 0.75rem 1.25rem; align-items: center; margin-bottom: 1rem; }
.stat { display: flex; flex-direction: column; }
.stat span { font-size: 0.8rem; font-weight: 600; color: var(--muted); }
.stat b { font-family: var(--font-display); font-weight: 600; }
.stat b { font-size: 1.05rem; }
.tcalls { margin-bottom: 1.2rem; }
.tcalls ul { list-style: none; margin: 0.5rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.6rem; }
.tcalls li { display: flex; align-items: center; gap: 0.7rem; padding: 0.5rem 0.6rem 0.5rem 0.9rem; border-radius: 12px; background: var(--warn-soft); border: 1px solid var(--warn); animation: pop-in 0.35s var(--ease-out); }
.confirm { margin-bottom: 1.2rem; }
.confirm h2 { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.2rem; }
.confirm-list { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); margin-top: 0.6rem; }
.confirm-list .ocard { margin: 0; border-color: var(--warn); }
.call { display: inline-block; padding: 0.3rem 0; font-weight: 700; font-size: 1.1rem; }
.cols { display: grid; gap: 1rem; }
@media (min-width: 900px) { .cols { grid-template-columns: 1.3fr 1fr 1fr; } }
.col h2 { display: flex; align-items: center; gap: 0.5rem; }
.ocard { margin-bottom: 0.75rem; padding: 0.8rem; }
.ocard.flash { animation: flash 1s ease-in-out 6; border-color: var(--warn); box-shadow: 0 0 0 3px var(--warn-soft); }
@keyframes flash { 50% { background: var(--warn-soft); } }
.ocard.ready { border-color: var(--ok); }
.ocard.ready .btn { margin-top: 0.4rem; }
.no { font-family: var(--font-display); font-size: 1.2rem; font-weight: 700; }
.ocard { animation: pop-in 0.35s var(--ease-out); }
.sum { font-family: var(--font-display); font-size: 1.1rem; font-weight: 600; }
.comment { background: var(--warn-soft); padding: 0.4rem 0.6rem; border-radius: 8px; margin: 0.3rem 0; font-size: 0.9rem; }
.hist { margin-top: 1rem; }
.hist summary { cursor: pointer; font-weight: 700; padding: 0.4rem 0; }
.big { font-size: 1.2rem; }
.change b { color: var(--ok); font-size: 1.5rem; }
.receipt-preview { background: #fff; border: 1px dashed #bbb; padding: 0.8rem; font-family: 'Courier New', monospace; font-size: 12px; max-width: 320px; margin: 0 auto; }
.receipt-preview :deep(h1) { font-size: 1.2em; text-align: center; }
.receipt-preview :deep(table) { width: 100%; }
.receipt-preview :deep(.r) { text-align: right; }
.receipt-preview :deep(.c) { text-align: center; }
.receipt-preview :deep(hr) { border: 0; border-top: 1px dashed #000; }
.warnbox { background: var(--warn-soft); color: var(--warn); padding: 0.5rem; border-radius: 8px; }
.bad { color: var(--danger); }
.wide { max-width: 640px; }
.mlist { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 0.4rem; max-height: 260px; overflow: auto; }
.mitem { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem; text-align: left; padding: 0.5rem; border: 1px solid var(--line); border-radius: 10px; background: #fff; cursor: pointer; font: inherit; }
.mitem:disabled { opacity: 0.4; }
.cnt { position: absolute; top: 4px; right: 6px; background: var(--brand); color: #fff; border-radius: 999px; padding: 0 0.45rem; font-size: 0.8rem; }
.mlines { list-style: none; padding: 0; margin: 0; }
.mlines li { padding: 0.25rem 0; border-bottom: 1px solid var(--line); }
</style>
