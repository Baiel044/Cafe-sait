<template>
  <div class="owner">
    <StaffBar :title="cafeName || t('owner')">
      <template v-if="tab === 'dashboard'">
        <label class="search">
          <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input v-model="q" type="search" :placeholder="t('findOrder')" :aria-label="t('findOrder')" />
        </label>
        <button class="btn btn-sm refresh" :disabled="loading" @click="loadDashboard">
          <svg class="ic" :class="{ turning: loading }" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4L3 10M3 4v6h6M4 13a8 8 0 0 0 14.3 4l2.7-3m0 6v-6h-6" /></svg>
          {{ t('refreshBtn') }}
        </button>
      </template>
    </StaffBar>
    <div class="container">
      <div class="row tabs">
        <div class="seg">
          <button v-for="tb in ['dashboard', 'reports', 'shifts']" :key="tb" :class="{ on: tab === tb }" @click="tab = tb">{{ t(tb) }}</button>
        </div>
        <div class="spacer" />
        <button class="btn btn-sm" @click="demo">{{ t('demoData') }}</button>
      </div>

      <!-- ============ ДАШБОРД ============ -->
      <template v-if="tab === 'dashboard' && summ && rep">
        <div class="title-row">
          <div>
            <h1>{{ t('inc_' + summ.period) }}</h1>
            <p class="small muted">{{ rangeText }}. <span class="nowrap">{{ t('updatedAt') }}: {{ formatTime(updatedAt) }}</span></p>
          </div>
          <div class="seg periods" role="group" :aria-label="t('period')">
            <button v-for="p in PERIODS" :key="p" :class="{ on: period === p }" :aria-pressed="period === p" @click="period = p">{{ t('p_' + p) }}</button>
          </div>
        </div>

        <section class="card main" :aria-label="t('income')">
          <h2 class="lbl">{{ t('income') }}</h2>
          <p class="hero num">{{ formatSom(cur.turnover) }}</p>
          <p class="cmp"><TrendBadge :value="summ.change.turnover" /> <template v-if="summ.change.turnover !== null">{{ t('vs_' + summ.period) }}</template></p>
          <div v-if="cur.turnover" class="split" aria-hidden="true">
            <span v-for="s in sources" v-show="s.value" :key="s.key" :class="s.key" :style="{ flexGrow: s.value }"></span>
          </div>
          <dl class="parts">
            <div v-for="s in sources" :key="s.key">
              <dt><i :class="s.key" aria-hidden="true"></i>{{ s.label }}</dt>
              <dd class="num">{{ formatSom(s.value) }} <span>{{ share(s.value) }}</span></dd>
            </div>
          </dl>
        </section>

        <div class="stats">
          <section v-for="k in stats" :key="k.label" class="card" :aria-label="k.label">
            <div class="stat-top"><h2 class="lbl">{{ k.label }}</h2><TrendBadge :value="k.change" :unit="k.unit" :inverse="k.inverse" /></div>
            <p class="val num">{{ k.value }}</p>
            <p class="hint">{{ k.hint }}, {{ t('was') }} {{ k.before }}</p>
          </section>
        </div>

        <section class="card block">
          <h2>{{ chartTitle }}</h2>
          <ChartBox v-if="cur.turnover" :config="mainChart" :label="chartTitle" />
          <p v-else class="empty">{{ t('noData') }}</p>
        </section>

        <section class="card block">
          <div class="stat-top">
            <h2>{{ t('lastOrders') }} <span class="hint">{{ t('lastOrdersHint') }}</span></h2>
            <span v-if="q.trim()" class="hint" role="status">{{ t('found') }}: {{ found.length }}</span>
          </div>
          <table v-if="shown.length" class="orders">
            <thead><tr><th>{{ t('customer') }}</th><th class="wide">{{ t('date') }}</th><th class="right">{{ t('sum') }}</th></tr></thead>
            <tbody>
              <tr v-for="o in shown" :key="o.id">
                <td>
                  {{ o.who }}
                  <span v-if="o.status !== 'paid'" class="badge" :class="'b-' + o.status">{{ t('st_' + o.status) }}</span>
                  <span class="hint narrow">{{ o.when }}</span>
                </td>
                <td class="wide muted">{{ o.when }}</td>
                <td class="right num nowrap"><b>{{ formatSom(o.total_amount) }}</b></td>
              </tr>
            </tbody>
          </table>
          <p v-else class="empty">{{ q.trim() ? t('nothingFound') : t('noOrders') }}</p>
          <button v-if="!q.trim() && recent.length > SHORT_LIST" class="btn btn-block" @click="allOrders = !allOrders">
            {{ allOrders ? t('collapse') : `${t('showAll')} (${recent.length})` }}
          </button>
        </section>
      </template>

      <!-- ============ ОТЧЕТТОР ============ -->
      <template v-if="tab === 'reports'">
        <div class="card row filters">
          <label class="field"><span>{{ t('from') }}</span><input v-model="from" type="date" /></label>
          <label class="field"><span>{{ t('to') }}</span><input v-model="to" type="date" /></label>
          <label class="field"><span>{{ t('status') }}</span>
            <select v-model="fStatus"><option value="">{{ t('allF') }}</option><option v-for="s in statuses" :key="s" :value="s">{{ t('st_' + s) }}</option></select>
          </label>
          <label class="field"><span>{{ t('cashierCol') }}</span>
            <select v-model.number="fCashier"><option :value="0">{{ t('allF') }}</option><option v-for="u in cashiers" :key="u.id" :value="u.id">{{ u.name }}</option></select>
          </label>
          <label class="field"><span>{{ t('method') }}</span>
            <select v-model="fMethod"><option value="">{{ t('allF') }}</option><option v-for="m in ['cash', 'card', 'qr']" :key="m" :value="m">{{ t(m) }}</option></select>
          </label>
          <button class="btn btn-primary" @click="loadReports">{{ t('apply') }}</button>
          <button class="btn" :disabled="!range" @click="exportXlsx">{{ t('exportXlsx') }}</button>
          <button class="btn" :disabled="!range" @click="exportPdf">{{ t('exportPdf') }}</button>
        </div>

        <template v-if="range">
          <div class="kpis mt">
            <div class="card kpi"><span class="lbl">{{ t('turnover') }}</span><b class="val num">{{ formatSom(range.summary.turnover) }}</b></div>
            <div class="card kpi"><span class="lbl">{{ t('ordersCount') }}</span><b class="val num">{{ range.summary.orders }}</b></div>
            <div class="card kpi"><span class="lbl">{{ t('avgCheck') }}</span><b class="val num">{{ formatSom(range.summary.average) }}</b></div>
          </div>
          <div class="grid grid-2 mt">
            <div class="card"><h3>{{ t('byDay') }}</h3><ChartBox :config="rangeDayChart" /></div>
            <div class="card">
              <h3>{{ t('byCashier') }}</h3>
              <table class="tbl">
                <thead><tr><th>{{ t('cashierCol') }}</th><th class="right">{{ t('ordersCount') }}</th><th class="right">{{ t('sum') }}</th></tr></thead>
                <tr v-for="c in range.by_cashier" :key="c.cashier_id"><td>{{ c.cashier }}</td><td class="right num">{{ c.orders }}</td><td class="right num">{{ formatSom(c.total) }}</td></tr>
              </table>
              <p v-if="!range.by_cashier.length" class="empty">{{ t('noData') }}</p>
            </div>
          </div>
          <div class="grid grid-2 mt">
            <div class="card"><h3>{{ t('byHourRange') }}</h3><ChartBox :config="rangeHourChart" :label="t('byHourRange')" /></div>
            <div class="card">
              <h3>{{ t('byMethod') }}</h3>
              <BarList :rows="['cash', 'card', 'qr'].map((m) => ({ name: t(m), value: range.summary.by_method[m], text: formatSom(range.summary.by_method[m]) }))" />
              <h3 class="mt">{{ t('cancelled') }} / {{ t('refunded') }}</h3>
              <table class="tbl">
                <tr><td>{{ t('cancelled') }}</td><td class="right num">{{ range.summary.cancelled.count }}</td><td class="right num">{{ formatSom(range.summary.cancelled.amount) }}</td></tr>
                <tr><td>{{ t('refunded') }}</td><td class="right num">{{ range.summary.refunded.count }}</td><td class="right num">{{ formatSom(range.summary.refunded.amount) }}</td></tr>
              </table>
            </div>
            <div class="card">
              <h3>{{ t('top10') }}</h3>
              <BarList :rows="range.top_items.map((x) => ({ name: x.name, value: x.quantity, text: `${x.quantity} · ${formatSom(x.total)}` }))" />
            </div>
            <div class="card">
              <h3>{{ t('byCategory') }}</h3>
              <BarList :rows="range.by_category.map((x) => ({ name: x.category, value: x.total, text: `${x.share}% · ${formatSom(x.total)}` }))" />
            </div>
          </div>
          <h3 class="mt">{{ t('orderList') }} ({{ orderRows.length }})</h3>
          <div class="tbl-wrap list">
            <table class="tbl small">
              <thead><tr><th>{{ t('date') }}</th><th>№</th><th>{{ t('status') }}</th><th>{{ t('cashierCol') }}</th><th>{{ t('method') }}</th><th>{{ t('items') }}</th><th class="right">{{ t('sum') }}</th></tr></thead>
              <tbody>
                <tr v-for="o in orderRows.slice(0, 500)" :key="o.id">
                  <td class="nowrap">{{ formatDateTime(o.created_at) }}</td><td>{{ o.order_number }}</td>
                  <td><span class="badge" :class="'b-' + o.status">{{ t('st_' + o.status) }}</span></td>
                  <td>{{ o.cashier }}</td><td>{{ o.paid_method ? t(o.paid_method) : '—' }}</td>
                  <td>{{ o.items.length }}</td><td class="right num">{{ formatSom(o.total_amount) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </template>

      <!-- ============ SHIFTS ============ -->
      <template v-if="tab === 'shifts'">
        <div class="tbl-wrap">
          <table class="tbl small">
            <thead><tr><th>#</th><th>{{ t('cashierCol') }}</th><th>{{ t('opened') }}</th><th>{{ t('closed') }}</th><th class="right">{{ t('ordersCount') }}</th><th class="right">{{ t('total') }}</th><th class="right">{{ t('cash') }}</th><th class="right">{{ t('card') }}</th><th class="right">QR</th><th class="right">{{ t('difference') }}</th><th></th></tr></thead>
            <tbody>
              <tr v-for="s in shifts" :key="s.id">
                <td>{{ s.id }}</td><td>{{ s.cashier_name }}</td>
                <td class="nowrap">{{ formatDateTime(s.opened_at) }}</td>
                <td class="nowrap">{{ s.closed_at ? formatDateTime(s.closed_at) : '🟢' }}</td>
                <td class="right num">{{ (s.z_report || s.totals).orders }}</td>
                <td class="right num"><b>{{ formatSom((s.z_report || s.totals).total) }}</b></td>
                <td class="right num">{{ formatSom((s.z_report || s.totals).total_cash) }}</td>
                <td class="right num">{{ formatSom((s.z_report || s.totals).total_card) }}</td>
                <td class="right num">{{ formatSom((s.z_report || s.totals).total_qr) }}</td>
                <td class="right num" :class="{ bad: s.z_report && s.z_report.difference !== 0 }">{{ s.z_report ? formatSom(s.z_report.difference) : '—' }}</td>
                <td><button v-if="s.z_report" class="btn btn-sm" @click="printZReport(s, cafeName)">Z</button></td>
              </tr>
            </tbody>
          </table>
          <p v-if="!shifts.length" class="empty">{{ t('noData') }}</p>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { api, realtime } from '../api/index.js';
import { t, locale } from '../i18n.js';
import { formatSom, sum } from '../utils/money.js';
import { formatDateTime, formatDate, formatTime, dayKey, addDays, DAY } from '../utils/time.js';
import { printZReport, printHtml, esc } from '../utils/print.js';
import { downloadXlsx } from '../utils/export.js';
import { toast, toastError } from '../utils/toast.js';
import StaffBar from '../components/StaffBar.vue';
import ChartBox from '../components/owner/ChartBox.vue';
import TrendBadge from '../components/owner/TrendBadge.vue';
import BarList from '../components/owner/BarList.vue';
import '@fontsource-variable/onest';

const statuses = ['accepted', 'cooking', 'ready', 'served', 'paid', 'cancelled', 'refunded'];
const PERIODS = ['day', 'week', 'days30', 'year'];
const SHORT_LIST = 8;

const tab = ref('dashboard');
const period = ref('days30');
const summ = ref(null);
const rep = ref(null);
const recent = ref([]);
const updatedAt = ref(0);
const loading = ref(false);
const q = ref('');
const allOrders = ref(false);
const cafeName = ref('');
const today = dayKey(Date.now());

const cur = computed(() => summ.value.current);
const rangeText = computed(() => {
  const [a, b] = [formatDate(summ.value.range.from), formatDate(summ.value.range.to)];
  return a === b ? a : `${a} – ${b}`;
});
const sources = computed(() => [
  { key: 'site', label: t('srcSite'), value: cur.value.by_source.site },
  { key: 'cashier', label: t('srcCashier'), value: cur.value.by_source.cashier },
]);
const dec1 = (v) => v.toFixed(1).replace('.', ',');
const share = (v) => (cur.value.turnover ? dec1((v / cur.value.turnover) * 100) + '%' : '');

// Жокко чыгарылгандардын бардык заказдагы үлүшү
const cancelRate = (s) => {
  const all = s.orders + s.cancelled.count;
  return all ? (s.cancelled.count / all) * 100 : 0;
};
const stats = computed(() => {
  const { current: c, previous: p, change } = summ.value;
  return [
    { label: t('ordersCount'), value: c.orders, before: p.orders, change: change.orders, hint: t('paidOrders') },
    { label: t('avgCheck'), value: formatSom(c.average), before: formatSom(p.average), change: c.orders ? change.average : null, hint: t('perOrder') },
    {
      label: t('cancelRate'),
      value: dec1(cancelRate(c)) + '%',
      before: dec1(cancelRate(p)) + '%',
      change: p.orders + p.cancelled.count ? Math.round((cancelRate(c) - cancelRate(p)) * 10) / 10 : null,
      unit: t('ppShort'),
      inverse: true, // көбөйгөнү жаман
      hint: t('cancelHint'),
    },
  ];
});

let request = 0;
async function loadDashboard() {
  const id = ++request; // мезгил тез которулса, эски жооп жаңысын баспасын
  loading.value = true;
  try {
    const s = await api.reportSummary(period.value);
    const now = s.range.to;
    // Кафенин «күнү» түн ортосунан кийин башталышы мүмкүн (day_start_hour), ошондуктан акыркы күн from'дон саналат
    const first = dayKey(s.range.from);
    const last = addDays(first, Math.floor((now - s.range.from) / DAY));
    const r = await api.reportRange(first, last, locale.value);
    const orders = await api.reportOrders({ from: now - 7 * DAY, to: now });
    if (id !== request) return;
    summ.value = s;
    rep.value = r;
    recent.value = orders;
    updatedAt.value = Date.now();
  } catch (e) {
    if (id === request) toastError(e);
  } finally {
    if (id === request) loading.value = false;
  }
}

const orderDay = (ts) => {
  const key = dayKey(ts);
  const now = dayKey(updatedAt.value);
  const day = key === now ? t('today') : key === addDays(now, -1) ? t('yesterday') : formatDate(ts);
  return `${day}, ${formatTime(ts)}`;
};
const rows = computed(() =>
  recent.value.map((o) => ({ ...o, who: o.customer_name || t('walkIn'), when: orderDay(o.created_at) })),
);
const found = computed(() => {
  const text = q.value.trim().toLowerCase();
  if (!text) return rows.value;
  const digits = text.replace(/\s|сом/g, '');
  return rows.value.filter((o) => o.who.toLowerCase().includes(text) || (/^\d+$/.test(digits) && String(o.total_amount).includes(digits)));
});
const shown = computed(() => (q.value.trim() ? found.value.slice(0, 100) : allOrders.value ? found.value : found.value.slice(0, SHORT_LIST)));

// ---- графиктер: бир акцент түс, акыркы (бүтө элек) мамыча өңү ачык ----
const chartTitle = computed(() => t({ day: 'revHour', year: 'revMonth' }[summ.value?.period] || 'revDay'));
const bars = (labels, values, openLast = false) => ({
  type: 'bar',
  data: {
    labels,
    datasets: [{ data: values, backgroundColor: values.map((_, i) => (openLast && i === values.length - 1 ? '#7f601f' : '#f2b035')) }],
  },
  options: {
    plugins: {
      tooltip: {
        callbacks: {
          label: (c) => formatSom(c.raw),
          footer: (c) => (openLast && c[0].dataIndex === values.length - 1 ? t('notFinished') : ''),
        },
      },
    },
  },
});
const shortDay = (key) => key.slice(5).split('-').reverse().join('.');
const dayBars = (days, openLast) => bars(days.map((d) => shortDay(d.date)), days.map((d) => d.total), openLast);
const hourBars = (hours) => {
  const sold = hours.filter((h) => h.total).map((h) => h.hour);
  const lo = Math.min(8, ...sold);
  const hi = Math.max(22, ...sold);
  const list = hours.filter((h) => h.hour >= lo && h.hour <= hi);
  return bars(list.map((h) => String(h.hour).padStart(2, '0') + ':00'), list.map((h) => h.total));
};
const mainChart = computed(() => {
  if (summ.value.period === 'day') return hourBars(rep.value.by_hour);
  if (summ.value.period === 'year') {
    const months = new Map();
    for (const d of rep.value.by_day) {
      const key = d.date.slice(0, 7);
      months.set(key, sum([months.get(key) || 0, d.total]));
    }
    return bars([...months.keys()].map((k) => `${k.slice(5)}.${k.slice(2, 4)}`), [...months.values()], true);
  }
  return dayBars(rep.value.by_day, true);
});

// ---- отчеттор ----
const from = ref(addDays(today, -6));
const to = ref(today);
const fStatus = ref('');
const fCashier = ref(0);
const fMethod = ref('');
const range = ref(null);
const orderRows = ref([]);
const cashiers = ref([]);
const rangeDayChart = computed(() => dayBars(range.value.by_day, false));
const rangeHourChart = computed(() => hourBars(range.value.by_hour));

async function loadReports() {
  try {
    if (from.value > to.value) [from.value, to.value] = [to.value, from.value];
    range.value = await api.reportRange(from.value, to.value, locale.value);
    // Иш күнүнүн чектери (day_start_hour) — отчеттогудай эле
    orderRows.value = await api.reportOrders({ from: range.value.from, to: range.value.to, ...activeFilters() });
    cashiers.value = (await api.listStaff()).filter((u) => ['cashier', 'owner', 'admin'].includes(u.role));
  } catch (e) {
    toastError(e);
  }
}

function activeFilters() {
  return {
    status: fStatus.value || undefined,
    cashier_id: fCashier.value || undefined,
    method: fMethod.value || undefined,
  };
}

async function exportXlsx() {
  const r = range.value;
  try {
    if (api.exportReport) return await api.exportReport(from.value, to.value, 'xlsx', locale.value, activeFilters());
    await downloadXlsx(`report_${from.value}_${to.value}.xlsx`, [
      {
        name: 'Жыйынтык',
        columns: [{ header: 'Көрсөткүч', key: 'k', width: 34 }, { header: 'Маани', key: 'v', width: 18, money: true }],
        rows: [
          { k: `Мезгил: ${from.value} — ${to.value}`, v: null },
          { k: 'Оборот', v: r.summary.turnover },
          { k: 'Заказдар', v: r.summary.orders },
          { k: 'Орточо чек', v: r.summary.average },
          { k: 'Накталай', v: r.summary.by_method.cash },
          { k: 'Карта', v: r.summary.by_method.card },
          { k: 'QR', v: r.summary.by_method.qr },
          { k: `Жокко чыгарылган (${r.summary.cancelled.count})`, v: r.summary.cancelled.amount },
          { k: `Кайтарылган (${r.summary.refunded.count})`, v: r.summary.refunded.amount },
        ],
      },
      { name: 'Күндөр', columns: [{ header: 'Күнү', key: 'date', width: 14 }, { header: 'Заказ', key: 'orders' }, { header: 'Оборот', key: 'total', money: true }], rows: r.by_day },
      { name: 'Сааттар', columns: [{ header: 'Саат', key: 'hour' }, { header: 'Заказ', key: 'orders' }, { header: 'Оборот', key: 'total', money: true }], rows: r.by_hour },
      { name: 'ТОП позициялар', columns: [{ header: 'Аты', key: 'name', width: 28 }, { header: 'Саны', key: 'quantity' }, { header: 'Суммасы', key: 'total', money: true }], rows: r.top_items },
      { name: 'Категориялар', columns: [{ header: 'Категория', key: 'category', width: 24 }, { header: 'Суммасы', key: 'total', money: true }, { header: '%', key: 'share' }], rows: r.by_category },
      { name: 'Кассирлер', columns: [{ header: 'Кассир', key: 'cashier', width: 24 }, { header: 'Заказ', key: 'orders' }, { header: 'Суммасы', key: 'total', money: true }], rows: r.by_cashier },
      {
        name: 'Заказдар',
        columns: [
          { header: 'Күнү', key: 'date', width: 18 }, { header: '№', key: 'order_number' }, { header: 'Статус', key: 'status', width: 14 },
          { header: 'Кассир', key: 'cashier', width: 20 }, { header: 'Ыкма', key: 'paid_method' }, { header: 'Позициялар', key: 'items', width: 40 },
          { header: 'Сумма', key: 'total_amount', money: true },
        ],
        rows: orderRows.value.map((o) => ({ ...o, date: formatDateTime(o.created_at), status: t('st_' + o.status), items: o.items.map((i) => `${i.item_name}×${i.quantity}`).join(', ') })),
      },
    ]);
  } catch (e) {
    toastError(e);
  }
}

async function exportPdf() {
  if (api.exportReport) {
    try {
      return await api.exportReport(from.value, to.value, 'pdf', locale.value);
    } catch (e) {
      return toastError(e);
    }
  }
  const r = range.value;
  const row = (a, b) => `<tr><td>${esc(a)}</td><td class="r">${esc(b)}</td></tr>`;
  const html = `
    <h1>${esc(cafeName.value)} — ${esc(t('reports'))}</h1>
    <p>${from.value} — ${to.value}</p>
    <h2>${esc(t('turnover'))}</h2>
    <table>${row(t('turnover'), formatSom(r.summary.turnover))}${row(t('ordersCount'), r.summary.orders)}${row(t('avgCheck'), formatSom(r.summary.average))}
      ${row(t('cash'), formatSom(r.summary.by_method.cash))}${row(t('card'), formatSom(r.summary.by_method.card))}${row('QR', formatSom(r.summary.by_method.qr))}
      ${row(t('cancelled'), r.summary.cancelled.count + ' / ' + formatSom(r.summary.cancelled.amount))}${row(t('refunded'), r.summary.refunded.count + ' / ' + formatSom(r.summary.refunded.amount))}</table>
    <h2>${esc(t('byDay'))}</h2><table>${r.by_day.map((d) => row(d.date, `${d.orders} · ${formatSom(d.total)}`)).join('')}</table>
    <h2>${esc(t('top10'))}</h2><table>${r.top_items.map((x, i) => row(`${i + 1}. ${x.name}`, `${x.quantity} · ${formatSom(x.total)}`)).join('')}</table>
    <h2>${esc(t('byCategory'))}</h2><table>${r.by_category.map((x) => row(x.category, `${x.share}% · ${formatSom(x.total)}`)).join('')}</table>
    <h2>${esc(t('byCashier'))}</h2><table>${r.by_cashier.map((x) => row(x.cashier, `${x.orders} · ${formatSom(x.total)}`)).join('')}</table>`;
  printHtml(html, {
    title: `report_${from.value}_${to.value}`,
    css: `@page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;font-size:11pt;color:#222}h1{font-size:16pt}h2{font-size:12pt;margin-top:14pt;border-bottom:1px solid #ccc}
      table{width:100%;border-collapse:collapse}td{padding:3pt 4pt;border-bottom:1px solid #eee}.r{text-align:right}`,
  });
}

// ---- сменалар ----
const shifts = ref([]);
async function loadShifts() {
  try {
    shifts.value = await api.listShifts();
  } catch (e) {
    toastError(e);
  }
}

async function demo() {
  try {
    await api.generateDemoHistory();
    toast('✓ ' + t('demoData'));
    refresh();
  } catch (e) {
    toastError(e);
  }
}

function refresh() {
  if (tab.value === 'dashboard') loadDashboard();
  if (tab.value === 'reports') loadReports();
  if (tab.value === 'shifts') loadShifts();
}

watch([tab, period, locale], refresh);
const offs = [];
onMounted(async () => {
  refresh();
  try {
    cafeName.value = (await api.settings()).name;
  } catch {
    /* */
  }
});
for (const ev of ['order:new', 'order:paid', 'order:status']) {
  offs.push(realtime.on(ev, () => tab.value === 'dashboard' && loadDashboard()));
}
onUnmounted(() => offs.forEach((off) => off?.()));
</script>

<style scoped>
/* Караңгы тема: жалпы өзгөрмөлөр ушул баракта гана башкача. Акцент — бир шафран түсү. */
.owner {
  --bg: #0b0b0c;
  --surface: #141416;
  --raised: #1f1f22;
  --ink: #ededef;
  --muted: #a3a3ab;
  --line: #28282c;
  --accent: #f2b035;
  --brand: var(--accent);
  --brand-dark: #d99a22;
  --brand-ink: #141416;
  --ok: #4ade80;
  --danger: #f87171;
  --radius: 16px;
  --radius-sm: 8px;
  --shadow: none;
  --font-body: 'Onest Variable', 'Cafe Emoji', system-ui, sans-serif;
  --font-display: var(--font-body);
  color-scheme: dark;
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-body);
  font-variant-numeric: tabular-nums;
}
:global(html:has(.owner)) { background: #0b0b0c; }

/* ---- Жогорку тилке ---- */
.owner :deep(.bar) { background: var(--bg); border-bottom: 1px solid var(--line); }
.owner :deep(.bar .mark) { display: none; }
.owner :deep(.links a) { color: var(--muted); }
.owner :deep(.links a.router-link-exact-active) { background: var(--raised); color: var(--ink); }
.owner :deep(.who) { color: var(--muted); }
.search { position: relative; flex: 0 1 220px; }
.search .ic { position: absolute; left: 0.7rem; top: 50%; transform: translateY(-50%); }
.search input { padding-left: 2.2rem; min-height: 38px; }
.ic { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.turning { animation: turn 0.8s linear infinite; }
@keyframes turn { to { transform: rotate(360deg); } }

/* ---- Жалпы элементтер ---- */
.owner :deep(.btn) { border-radius: var(--radius-sm); }
.owner :deep(.btn:hover) { border-color: #45454c; }
.owner :deep(.btn-sm) { min-height: 38px; }
.owner :deep(.seg) { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius-sm); }
.owner :deep(.seg button) { color: var(--muted); border-radius: 6px; }
.owner :deep(.seg button.on) { background: var(--raised); color: var(--ink); }
.owner :deep(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
.owner input, .owner select { background: var(--surface); }
.owner input:focus, .owner select:focus { border-color: var(--muted); }
.tbl th { background: var(--raised); }
.tbl-wrap { background: var(--surface); }
.badge { border-radius: 6px; background: none; border: 1px solid var(--line); color: var(--muted); font-weight: 600; }
.b-cancelled, .b-refunded { color: var(--danger); }
h1 { font-size: 1.7rem; font-weight: 700; margin: 0 0 0.2rem; }
h2 { font-size: 1.05rem; font-weight: 600; margin: 0; }
p { margin: 0; }
.hint { font-size: 0.8rem; font-weight: 400; color: var(--muted); }

/* ---- Дашборд ---- */
.tabs { margin-bottom: 1.4rem; }
.title-row { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; margin-bottom: 1.2rem; }
.lbl { font-size: 0.9rem; font-weight: 500; color: var(--muted); letter-spacing: 0; }
.main { padding: 1.7rem; }
.hero { font-size: clamp(2.1rem, 10vw, 4rem); font-weight: 700; line-height: 1; letter-spacing: -0.03em; color: var(--accent); margin: 0.6rem 0 1rem; white-space: nowrap; }
.cmp { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; font-size: 0.9rem; color: var(--muted); }
.split { display: flex; gap: 2px; height: 8px; margin-top: 1.5rem; }
.split span { flex-basis: 0; border-radius: 2px; }
.split .site, .parts i.site { background: var(--accent); }
.split .cashier, .parts i.cashier { background: #6a6a73; }
.parts { display: grid; gap: 1rem; margin: 1.1rem 0 0; }
.parts dt { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9rem; color: var(--muted); }
.parts i { width: 8px; height: 8px; border-radius: 50%; }
.parts dd { margin: 0.2rem 0 0; font-size: 1.15rem; font-weight: 600; }
.parts dd span { margin-left: 0.3rem; font-size: 0.88rem; font-weight: 400; color: var(--muted); }
.stats, .kpis { display: grid; gap: 1rem; margin-top: 1rem; }
.stats .card, .kpi { padding: 1.25rem; }
.kpi { display: flex; flex-direction: column; }
.tbl .num { white-space: nowrap; }
.stat-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; }
.val { font-size: 1.6rem; font-weight: 600; letter-spacing: -0.02em; color: var(--accent); margin: 0.6rem 0 0.2rem; white-space: nowrap; }
.block { margin-top: 1rem; padding: 1.4rem; }
.block > h2 { margin-bottom: 1rem; }

.orders { width: 100%; border-collapse: collapse; font-size: 0.93rem; margin-top: 0.6rem; }
.orders th { text-align: left; font-size: 0.8rem; font-weight: 500; color: var(--muted); padding: 0.5rem 0.75rem 0.5rem 0; }
.orders td { padding: 0.75rem 0.75rem 0.75rem 0; }
.orders tr { border-bottom: 1px solid var(--line); }
.orders tbody tr:last-child { border-bottom: 0; }
.orders .right { text-align: right; padding-right: 0; }
.orders .badge { margin-left: 0.4rem; }
.orders .wide { display: none; }
.orders .narrow { display: block; margin-top: 0.15rem; }
.orders + .btn { margin-top: 0.8rem; }

@media (min-width: 640px) {
  .parts { grid-template-columns: 1fr 1fr; }
  .orders .wide { display: table-cell; }
  .orders .narrow { display: none; }
}
@media (min-width: 720px) { .stats, .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 639px) {
  .main { padding: 1.3rem; }
  .search { order: 11; flex: 1 0 100%; }
  .periods { width: 100%; }
  .periods button { flex: 1 1 auto; padding-left: 0.5rem; padding-right: 0.5rem; }
}

/* ---- Отчеттор жана сменалар ---- */
.mt { margin-top: 1rem; }
.filters { align-items: flex-end; }
.filters .field { min-width: 140px; }
.list { max-height: 520px; overflow: auto; }
.bad { color: var(--danger); font-weight: 700; }
</style>
