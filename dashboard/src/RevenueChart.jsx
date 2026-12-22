import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { compact, dayMonthYear, tenge } from './format.js';

const tick = { fill: 'var(--color-soft)', fontSize: 12 };

export default function RevenueChart({ points, monthly }) {
  const last = points.length - 1;
  const axisLabel = (ms) =>
    monthly
      ? new Date(ms).toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')
      : new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
  const fullLabel = (date) =>
    monthly ? date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }) : dayMonthYear(date);
  const data = points.map((p) => ({ ...p, key: p.date.getTime() }));

  return (
    <>
      <div className="h-64 sm:h-72" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%" accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="key" tickFormatter={axisLabel} tick={tick} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} minTickGap={16} tickMargin={8} />
            <YAxis tickFormatter={compact} tick={tick} tickLine={false} axisLine={false} width={68} tickCount={5} />
            <Tooltip
              cursor={{ fill: 'var(--color-raised)', stroke: 'none' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                return (
                  <div className="rounded-control border border-line bg-raised px-3 py-2 text-sm shadow-float">
                    <div className="font-semibold">{tenge(p.revenue)}</div>
                    <div className="text-xs text-soft">{fullLabel(p.date)}</div>
                    {p.key === data[last].key && (
                      <div className="text-xs text-soft">{monthly ? 'Месяц' : 'День'} ещё не закончен</div>
                    )}
                  </div>
                );
              }}
            />
            <Bar dataKey="revenue" maxBarSize={40} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {data.map((p, i) => (
                <Cell key={p.key} fill="var(--color-accent)" fillOpacity={i === last ? 0.45 : 1} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Выручка {monthly ? 'по месяцам' : 'по дням'}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.date.getTime()}>
              <th scope="row">{fullLabel(p.date)}</th>
              <td>{tenge(p.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
