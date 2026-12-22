import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, RefreshCw, Search } from 'lucide-react';
import RevenueChart from './RevenueChart.jsx';
import { createStore, PERIODS, refreshStore, summarize } from './data.js';
import { decimal, num, orderDate, percent, range, tenge, time } from './format.js';

const VISIBLE_ORDERS = 8;
const block = 'rounded-block border border-line bg-card';

/** Рост зелёный, падение красное, без изменений — серое. points: разница в процентных пунктах. */
function Delta({ now, before, points = false }) {
  if (!before) return null;
  const value = points ? now - before : ((now - before) / before) * 100;
  const rounded = Math.round(value * 10) / 10;
  const Icon = rounded > 0 ? ArrowUp : ArrowDown;
  const tone = rounded > 0 ? 'text-up border-up/30' : rounded < 0 ? 'text-down border-down/30' : 'text-soft border-line';
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-badge border px-1.5 py-0.5 text-xs font-medium ${tone}`}>
      {rounded !== 0 && <Icon size={12} aria-hidden="true" />}
      <span className="sr-only">{rounded > 0 ? 'Рост' : rounded < 0 ? 'Падение' : 'Без изменений'}</span>
      {decimal(Math.abs(rounded))}
      {'\u00a0'}
      {points ? 'п.п.' : '%'}
    </span>
  );
}

function Header({ query, onQuery, onRefresh, refreshing }) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <span className="text-lg font-bold tracking-tight">Байэл</span>
        <label className="relative order-last w-full sm:order-none sm:mx-auto sm:w-80">
          <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-soft" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Клиент или сумма заказа"
            aria-label="Поиск по заказам"
            className="h-10 w-full rounded-control border border-line bg-card pl-9 pr-3 text-base placeholder:text-soft sm:text-sm"
          />
        </label>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="ml-auto inline-flex h-10 items-center gap-2 rounded-control border border-line bg-card px-3 text-sm font-medium hover:bg-raised disabled:text-soft sm:ml-0"
        >
          <RefreshCw size={16} aria-hidden="true" className={`text-soft ${refreshing ? 'motion-safe:animate-spin' : ''}`} />
          Обновить
        </button>
        <span role="img" aria-label="Байэл Асанов, владелец" title="Байэл Асанов, владелец" className="grid size-10 place-items-center rounded-full border border-line bg-raised text-sm font-semibold text-soft">
          БА
        </span>
      </div>
    </header>
  );
}

function PeriodSwitch({ value, onChange }) {
  return (
    <div role="group" aria-label="Период" className="flex w-full rounded-control border border-line bg-card p-1 sm:w-auto">
      {PERIODS.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === value}
          onClick={() => onChange(p.id)}
          className={`h-9 flex-1 whitespace-nowrap rounded-badge px-3 text-sm font-medium ${p.id === value ? 'bg-raised text-ink' : 'text-soft hover:text-ink'}`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

function RevenueCard({ now, before, previous }) {
  const parts = [
    { label: 'Онлайн', value: now.online, bar: 'bg-accent' },
    { label: 'В офлайне', value: now.offline, bar: 'bg-rest' },
  ];
  const share = (v) => (now.revenue ? (v / now.revenue) * 100 : 0);
  return (
    <section aria-label="Доход" className={`${block} p-5 sm:p-7`}>
      <h2 className="text-sm font-medium text-soft">Доход</h2>
      <p className="mt-2 whitespace-nowrap text-[clamp(2.1rem,10.5vw,4rem)] font-bold leading-none tracking-tight text-accent">{tenge(now.revenue)}</p>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-soft">
        <Delta now={now.revenue} before={before.revenue} /> {previous}
      </p>
      <div className="mt-6 flex h-2 gap-0.5" aria-hidden="true">
        {parts.map((p) => (
          <span key={p.label} className={`rounded-xs ${p.bar}`} style={{ width: `${share(p.value)}%` }} />
        ))}
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {parts.map((p) => (
          <div key={p.label}>
            <dt className="flex items-center gap-2 text-sm text-soft">
              <span className={`size-2 rounded-full ${p.bar}`} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold">
              {tenge(p.value)} <span className="ml-1 text-sm font-normal text-soft">{percent(share(p.value))}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function StatCard({ label, hint, value, before, children }) {
  return (
    <section aria-label={label} className={`${block} p-5`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm font-medium text-soft">{label}</h2>
        {children}
      </div>
      <p className="mt-3 whitespace-nowrap text-2xl font-semibold tracking-tight text-accent">{value}</p>
      <p className="mt-1 text-xs text-soft">
        {hint}, было {before}
      </p>
    </section>
  );
}

function Orders({ orders, query, now }) {
  const [all, setAll] = useState(false);
  const q = query.trim().toLowerCase();
  const digits = q.replace(/[\s₸]/g, '');
  const found = q
    ? orders.filter((o) => o.client.toLowerCase().includes(q) || (/^\d+$/.test(digits) && String(o.total).includes(digits)))
    : orders;
  const shown = all || q ? found : found.slice(0, VISIBLE_ORDERS);

  return (
    <section aria-label="Последние заказы" className={`${block} p-5 sm:p-6`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Последние заказы</h2>
        {q && <span role="status" className="text-sm text-soft">Найдено: {found.length}</span>}
      </div>
      {shown.length > 0 ? (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-soft">
              <th className="py-2 font-medium">Клиент</th>
              <th className="hidden py-2 font-medium sm:table-cell">Дата</th>
              <th className="py-2 text-right font-medium">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o.id} className="border-b border-line last:border-0">
                <td className="py-3 pr-3">
                  {o.client}
                  <span className="mt-0.5 block text-xs text-soft sm:hidden">{orderDate(o.date, now)}</span>
                </td>
                <td className="hidden py-3 pr-3 text-soft sm:table-cell">{orderDate(o.date, now)}</td>
                <td className="whitespace-nowrap py-3 text-right font-semibold">{tenge(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="py-8 text-sm text-soft">По запросу «{query.trim()}» заказов нет. Проверьте имя или сумму.</p>
      )}
      {!q && orders.length > VISIBLE_ORDERS && (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 h-10 w-full rounded-control border border-line text-sm font-medium hover:bg-raised">
          {all ? 'Свернуть' : `Показать все (${orders.length})`}
        </button>
      )}
    </section>
  );
}

export default function Dashboard() {
  const [store, setStore] = useState(() => createStore());
  const [periodId, setPeriodId] = useState('30d');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const period = PERIODS.find((p) => p.id === periodId);
  const { from, to, now, before, points } = useMemo(() => summarize(store, periodId), [store, periodId]);

  function refresh() {
    setRefreshing(true);
    // Пауза вместо запроса к серверу
    setTimeout(() => {
      setStore(refreshStore);
      setRefreshing(false);
    }, 600);
  }

  return (
    <>
      <Header query={query} onQuery={setQuery} onRefresh={refresh} refreshing={refreshing} />
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{period.title}</h1>
            <p className="mt-1 text-sm text-soft">
              {range(from, to)}. <span className="whitespace-nowrap" aria-live="polite">Обновлено в {time(store.updatedAt)}</span>
            </p>
          </div>
          <PeriodSwitch value={periodId} onChange={setPeriodId} />
        </div>

        <RevenueCard now={now} before={before} previous={period.previous} />

        <div className="grid gap-4 md:grid-cols-3">
          <StatCard label="Заказы" hint="Онлайн и офлайн" value={num(now.orders)} before={num(before.orders)}>
            <Delta now={now.orders} before={before.orders} />
          </StatCard>
          <StatCard label="Конверсия" hint="Из посетителей сайта в заказ" value={percent(now.conversion)} before={percent(before.conversion)}>
            <Delta now={now.conversion} before={before.conversion} points />
          </StatCard>
          <StatCard label="Средний чек" hint="На один заказ" value={tenge(now.check)} before={tenge(before.check)}>
            <Delta now={now.check} before={before.check} />
          </StatCard>
        </div>

        <section aria-label={period.chart} className={`${block} p-5 sm:p-6`}>
          <h2 className="mb-4 font-semibold">{period.chart}</h2>
          <RevenueChart points={points} monthly={periodId === 'year'} />
        </section>

        <Orders orders={store.orders} query={query} now={store.updatedAt} />
      </main>
    </>
  );
}
