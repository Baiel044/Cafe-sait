import { Router } from 'express';
import { z } from 'zod';
import { ah, parse } from '../lib/errors.js';
import { send } from '../lib/serialize.js';
import { requireRole, publicUser } from '../lib/auth.js';
import { prisma } from '../db.js';
import * as S from '../../../shared/schemas.js';
import * as R from '../services/reports.js';
import { getSettings } from '../services/settings.js';
import { reportPdf } from '../services/pdf.js';
import { reportXlsx } from '../services/excel.js';
import { generateDemoHistory } from '../services/demo.js';

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeQ = z
  .object({ from: dateKey, to: dateKey, lang: z.enum(['ky', 'ru']).optional().default('ky') })
  .refine((q) => q.from <= q.to, { message: 'range', path: ['from'] });
const filtersQ = z.object({
  status: z
    .enum(['pending', 'accepted', 'cooking', 'ready', 'served', 'paid', 'cancelled', 'refunded'])
    .optional(),
  cashier_id: z.coerce.number().int().positive().optional(),
  method: z.enum(['cash', 'card', 'qr']).optional(),
});
const ordersQ = z
  .object({ from: z.coerce.number().int(), to: z.coerce.number().int() })
  .and(filtersQ);

export function reportRoutes({ config, telegram }) {
  const r = Router();
  r.use(requireRole('owner'));

  r.get(
    '/reports/summary',
    ah(async (req, res) => {
      const { period } = parse(z.object({ period: z.enum(['day', 'week', 'month']) }), req.query);
      send(res, await R.reportSummary(period));
    }),
  );

  // Бардык отчет бир сурамда (дашборд үчүн)
  r.get(
    '/reports/range',
    ah(async (req, res) => {
      const q = parse(rangeQ, req.query);
      send(res, await R.reportRange(q.from, q.to, q.lang));
    }),
  );

  const sub = (key) =>
    ah(async (req, res) => {
      const q = parse(rangeQ, req.query);
      send(res, (await R.reportRange(q.from, q.to, q.lang))[key]);
    });
  r.get('/reports/top-items', sub('top_items'));
  r.get('/reports/by-hour', sub('by_hour'));
  r.get('/reports/by-day', sub('by_day'));
  r.get('/reports/by-category', sub('by_category'));
  r.get('/reports/by-cashier', sub('by_cashier'));

  r.get(
    '/reports/orders',
    ah(async (req, res) => send(res, await R.reportOrders(parse(ordersQ, req.query)))),
  );

  r.get(
    '/reports/export',
    ah(async (req, res) => {
      const q = parse(
        rangeQ.and(z.object({ format: z.enum(['xlsx', 'pdf']) })).and(filtersQ),
        req.query,
      );
      const s = await getSettings();
      const data = await R.reportRange(q.from, q.to, q.lang);
      const name = `report_${q.from}_${q.to}`;
      if (q.format === 'pdf') {
        res
          .type('application/pdf')
          .set('Content-Disposition', `attachment; filename="${name}.pdf"`)
          .send(await reportPdf(s.name, q.from, q.to, data));
      } else {
        // Ээси таблицага койгон фильтрлер экспортко да колдонулат
        const orders = await R.reportOrders({
          from: data.from,
          to: data.to,
          status: q.status,
          cashier_id: q.cashier_id,
          method: q.method,
        });
        res
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .set('Content-Disposition', `attachment; filename="${name}.xlsx"`)
          .send(await reportXlsx(q.from, q.to, data, orders));
      }
    }),
  );

  r.get(
    '/staff',
    ah(async (req, res) =>
      send(res, (await prisma.user.findMany({ orderBy: { id: 'asc' } })).map(publicUser)),
    ),
  );

  // ---- Telegram ----
  const target = (req) => parse(S.telegramTargetSchema, req.body).target;
  r.get(
    '/telegram',
    ah(async (req, res) => send(res, await telegram.status())),
  );
  r.patch(
    '/telegram',
    ah(async (req, res) => {
      const { report_at } = parse(S.telegramSchema, req.body);
      send(res, await telegram.setReportAt(req.user, report_at));
    }),
  );
  r.post(
    '/telegram/link',
    ah(async (req, res) => send(res, await telegram.link(target(req)))),
  );
  r.post(
    '/telegram/check',
    ah(async (req, res) => send(res, await telegram.check(req.user, target(req)))),
  );
  r.post(
    '/telegram/unlink',
    ah(async (req, res) => send(res, await telegram.unlink(req.user, target(req)))),
  );
  r.post(
    '/telegram/send-now',
    ah(async (req, res) => {
      await telegram.sendNow();
      res.status(204).end();
    }),
  );

  r.post(
    '/dev/demo-history',
    ah(async (req, res) => {
      if (!config.enableDemo) return res.status(404).json({ error: 'not_found' });
      await generateDemoHistory(req.user, 45);
      res.status(204).end();
    }),
  );

  return r;
}
