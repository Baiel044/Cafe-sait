<template>
  <div>
    <StaffBar :title="t('owner')" />
    <div class="container">
      <div class="row head">
        <div class="seg">
          <button v-for="tb in ['dashboard', 'reports', 'shifts', 'telegram']" :key="tb" :class="{ on: tab === tb }" @click="tab = tb">{{ tb === 'telegram' ? 'Telegram' : t(tb) }}</button>
        </div>
        <div class="spacer" />
        <button class="btn btn-sm" @click="demo">🧪 {{ t('demoData') }}</button>
      </div>

      <!-- ============ DASHBOARD ============ -->
      <template v-if="tab === 'dashboard'">
        <div class="seg">
          <button v-for="p in ['day', 'week', 'month']" :key="p" :class="{ on: period === p }" @click="period = p">{{ t(p) }}</button>
        </div>
        <p class="small muted">{{ periodHint }} · {{ formatDateTime(summ?.range.from) }} — {{ formatDateTime(summ?.range.to) }}</p>

        <div v-if="summ" class="kpis">
          <div v-for="k in kpis" :key="k.key" class="card kpi">
            <span class="lbl">{{ t(k.label) }}</span>
            <b class="val num">{{ k.fmt(summ.current[k.key]) }}</b>
            <span class="delta" :class="deltaCls(summ.change[k.key])">{{ deltaText(summ.change[k.key]) }}</span>
            <span class="small muted">{{ t('vsPrev') }}: {{ k.fmt(summ.previous[k.key]) }}</span>
          </div>
        </div>

        <div v-if="summ" class="grid grid-2 mt">
          <div class="card">
            <h3>{{ t('byMethod') }}</h3>
            <table class="tbl">
              <tr v-for="m in ['cash', 'card', 'qr']" :key="m"><td>{{ methodIcon[m] }} {{ t(m) }}</td><td class="right num">{{ formatSom(summ.current.by_method[m]) }}</td><td class="right small muted">{{ share(summ.current.by_method[m]) }}</td></tr>
            </table>
          </div>
          <div class="card">
            <h3>{{ t('cancelled') }} / {{ t('refunded') }}</h3>
            <table class="tbl">
              <tr><td>{{ t('cancelled') }}</td><td class="right num">{{ summ.current.cancelled.count }}</td><td class="right num">{{ formatSom(summ.current.cancelled.amount) }}</td></tr>
              <tr><td>{{ t('refunded') }}</td><td class="right num">{{ summ.current.refunded.count }}</td><td class="right num">{{ formatSom(summ.current.refunded.amount) }}</td></tr>
            </table>
          </div>
        </div>

        <div v-if="rep" class="grid grid-2 mt">
          <div class="card"><h3>{{ period === 'day' ? t('byHour') : t('byDay') }}</h3><ChartBox :config="mainChart" /></div>
          <div class="card"><h3>{{ t('byCategory') }}</h3><ChartBox :config="catChart" /></div>
          <div class="card span2">
            <h3>{{ t('top10') }}</h3>
            <div class="grid grid-2">
              <ChartBox :config="topChart" />
              <table class="tbl small">
                <thead><tr><th>#</th><th>{{ t('name') }}</th><th class="right">{{ t('qty') }}</th><th class="right">{{ t('sum') }}</th></tr></thead>
                <tr v-for="(r, i) in rep.top_items" :key="r.menu_item_id"><td>{{ i + 1 }}</td><td>{{ r.name }}</td><td class="right num">{{ r.quantity }}</td><td class="right num">{{ formatSom(r.total) }}</td></tr>
              </table>
            </div>
          </div>
        </div>
      </template>

      <!-- ============ REPORTS ============ -->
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
          <div class="spacer" />
          <button class="btn" :disabled="!range" @click="exportXlsx">⬇ {{ t('exportXlsx') }}</button>
          <button class="btn" :disabled="!range" @click="exportPdf">⬇ {{ t('exportPdf') }}</button>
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

      <TelegramPanel v-if="tab === 'telegram'" :cafe="cafeName" class="mt" />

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
                <td><button v-if="s.z_report" class="btn btn-sm" @click="printZReport(s, cafeName)">🖨 Z</button></td>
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
import { formatSom } from '../utils/money.js';
import { formatDateTime, dayKey, addDays } from '../utils/time.js';
import { printZReport, printHtml, esc } from '../utils/print.js';
import { downloadXlsx } from '../utils/export.js';
import { toast, toastError } from '../utils/toast.js';
import StaffBar from '../components/StaffBar.vue';
import TelegramPanel from '../components/owner/TelegramPanel.vue';
import ChartBox from '../components/owner/ChartBox.vue';

const methodIcon = { cash: '💵', card: '💳', qr: '📱' };
const statuses = ['pending', 'accepted', 'cooking', 'ready', 'served', 'paid', 'cancelled', 'refunded'];
const PALETTE = ['#c62b32', '#f2b035', '#1c2038', '#1f7a55', '#5b6bbf', '#e07a3c', '#7b84a8', '#9a6200'];

const tab = ref('dashboard');
const period = ref('day');
const summ = ref(null);
const rep = ref(null);
const cafeName = ref('');
const today = dayKey(Date.now());

const periodHint = computed(() => ({ day: t('today'), week: t('last7'), month: t('thisMonth') })[period.value]);
const kpis = [
  { key: 'turnover', label: 'turnover', fmt: (v) => formatSom(v) },
  { key: 'orders', label: 'ordersCount', fmt: (v) => String(v) },
  { key: 'average', label: 'avgCheck', fmt: (v) => formatSom(v) },
];
const deltaText = (v) => (v === null ? t('percentNA') : (v > 0 ? '▲ +' : v < 0 ? '▼ ' : '') + v + '%');
const deltaCls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');
const share = (v) => (summ.value?.current.turnover ? Math.round((v / summ.value.current.turnover) * 100) + '%' : '');

async function loadDashboard() {
  try {
    summ.value = await api.reportSummary(period.value);
    const r = summ.value.range;
    rep.value = await api.reportRange(dayKey(r.from), dayKey(r.to), locale.value);
    if (period.value === 'day') {
      // саат боюнча — бүгүнкү күн
      rep.value.by_hour = (await api.reportRange(today, today, locale.value)).by_hour;
    }
  } catch (e) {
    toastError(e);
  }
}

const money = (v) => formatSom(v);
const mainChart = computed(() => {
  if (!rep.value) return { type: 'bar', data: { labels: [], datasets: [] } };
  if (period.value === 'day') {
    const rows = rep.value.by_hour.filter((h, i, a) => h.total || a.slice(0, i).some((x) => x.total) && a.slice(i).some((x) => x.total) || (h.hour >= 8 && h.hour <= 23));
    return {
      type: 'bar',
      data: { labels: rows.map((h) => String(h.hour).padStart(2, '0') + ':00'), datasets: [{ label: t('turnover'), data: rows.map((h) => h.total), backgroundColor: '#1c2038', borderRadius: 6 }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(c.raw) } } }, scales: { y: { beginAtZero: true } } },
    };
  }
  return lineCfg(rep.value.by_day);
});
const lineCfg = (days) => ({
  type: 'line',
  data: {
    labels: days.map((d) => d.date.slice(5).split('-').reverse().join('.')),
    datasets: [{ label: t('turnover'), data: days.map((d) => d.total), borderColor: '#c62b32', backgroundColor: 'rgba(198,43,50,0.1)', fill: true, tension: 0.3, pointRadius: 3 }],
  },
  options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(c.raw) } } }, scales: { y: { beginAtZero: true } } },
});
const catChart = computed(() => ({
  type: 'doughnut',
  data: { labels: rep.value?.by_category.map((c) => `${c.category} (${c.share}%)`) || [], datasets: [{ data: rep.value?.by_category.map((c) => c.total) || [], backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff' }] },
  options: { plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${money(c.raw)}` } } } },
}));
const topChart = computed(() => ({
  type: 'bar',
  data: { labels: rep.value?.top_items.map((r) => r.name) || [], datasets: [{ label: t('qty'), data: rep.value?.top_items.map((r) => r.quantity) || [], backgroundColor: '#f2b035', borderRadius: 6 }] },
  options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } },
}));

// ---- отчеттор ----
const from = ref(addDays(today, -6));
const to = ref(today);
const fStatus = ref('');
const fCashier = ref(0);
const fMethod = ref('');
const range = ref(null);
const orderRows = ref([]);
const cashiers = ref([]);
const rangeDayChart = computed(() => lineCfg(range.value?.by_day || []));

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
let off;
onMounted(async () => {
  refresh();
  try {
    cafeName.value = (await api.settings()).name;
  } catch {
    /* */
  }
  off = realtime.on('order:status', () => tab.value === 'dashboard' && loadDashboard());
});
onUnmounted(() => off?.());
</script>

<style scoped>
.head { margin-bottom: 1rem; }
.mt { margin-top: 1rem; }
.kpis { display: grid; gap: 1rem; grid-template-columns: minmax(0, 1fr); margin-top: 0.75rem; }
@media (min-width: 720px) { .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.kpi { display: flex; flex-direction: column; gap: 0.2rem; }
.lbl { font-size: 0.88rem; color: var(--muted); font-weight: 700; }
.val { font-family: var(--font-display); font-size: 1.9rem; font-weight: 600; letter-spacing: -0.02em; }
.delta { font-weight: 700; color: var(--muted); }
.delta.up { color: var(--ok); }
.delta.down { color: var(--danger); }
@media (min-width: 720px) { .span2 { grid-column: span 2; } }
.filters { align-items: flex-end; }
.filters .field { min-width: 140px; }
.list { max-height: 520px; overflow: auto; }
.bad { color: var(--danger); font-weight: 700; }
</style>
