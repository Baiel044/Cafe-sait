import { Router } from 'express';
import { ah, parse, ApiError } from '../lib/errors.js';
import { send, plain } from '../lib/serialize.js';
import { requireRole } from '../lib/auth.js';
import * as S from '../../../shared/schemas.js';
import * as orders from '../services/orders.js';
import * as calls from '../services/calls.js';
import * as shifts from '../services/shifts.js';
import { getSettings } from '../services/settings.js';
import { receiptPdf, zReportPdf, saveFile } from '../services/pdf.js';
import { prisma } from '../db.js';

const width = (q) => (Number(q) === 58 ? 58 : 80);

export function staffRoutes({ bus, config, telegram }) {
  const r = Router();

  r.get(
    '/settings',
    requireRole('cashier', 'cook', 'admin'),
    ah(async (req, res) => send(res, await getSettings())),
  );

  r.get(
    '/orders',
    requireRole('cashier', 'cook', 'admin'),
    ah(async (req, res) => {
      const { status, date, from, to } = req.query;
      send(res, await orders.listOrders(req.user, { status, date, from, to }));
    }),
  );

  r.post(
    '/orders/:id/pay',
    requireRole('cashier'),
    ah(async (req, res) => {
      const body = parse(S.paySchema, req.body);
      const result = await orders.payOrder(req.user, req.params.id, body, bus);
      // Чек PDF катары сакталат (ката болсо төлөмгө тоскоол болбойт)
      orders
        .getReceipt(result.order.id, { markPrinted: false })
        .then(async (rc) => {
          const p = await saveFile(
            config.receiptsDir,
            `${rc.receipt.receipt_number}.pdf`,
            await receiptPdf(plain(rc), 80),
          );
          await prisma.receipt.update({ where: { id: rc.receipt.id }, data: { pdf_path: p } });
        })
        .catch((e) => console.error('receipt pdf', e));
      send(res, result);
    }),
  );

  r.post(
    '/orders/:id/cancel',
    requireRole('cashier', 'admin'),
    ah(async (req, res) => {
      const body = parse(S.cancelSchema, req.body);
      send(res, await orders.cancelOrder(req.user, req.params.id, body, bus, telegram));
    }),
  );

  r.post(
    '/orders/:id/refund',
    requireRole('admin'),
    ah(async (req, res) => {
      const { reason } = parse(S.reasonSchema, req.body);
      send(res, await orders.refundOrder(req.user, req.params.id, reason, bus, telegram));
    }),
  );

  r.patch(
    '/orders/:id/status',
    requireRole('cook', 'cashier'),
    ah(async (req, res) => {
      const { status } = parse(S.statusSchema, req.body);
      send(res, await orders.setStatus(req.user, req.params.id, status, bus));
    }),
  );

  r.get(
    '/calls',
    requireRole('cashier'),
    ah(async (req, res) => send(res, await calls.activeCalls())),
  );
  r.post(
    '/calls/:id/done',
    requireRole('cashier'),
    ah(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0 || id > 2 ** 31 - 1)
        throw new ApiError(404, 'not_found');
      await calls.finishCall(req.user, id, bus);
      res.status(204).end();
    }),
  );

  r.get(
    '/receipts/:orderId',
    requireRole('cashier', 'admin'),
    ah(async (req, res) => send(res, await orders.getReceipt(req.params.orderId))),
  );

  r.get(
    '/receipts/:orderId/pdf',
    requireRole('cashier', 'admin'),
    ah(async (req, res) => {
      const rc = await orders.getReceipt(req.params.orderId);
      const buf = await receiptPdf(plain(rc), width(req.query.width));
      res
        .type('application/pdf')
        .set('Content-Disposition', `inline; filename="check-${rc.receipt.receipt_number}.pdf"`)
        .send(buf);
    }),
  );

  r.get(
    '/shifts/current',
    requireRole('cashier'),
    ah(async (req, res) => send(res, await shifts.currentShift(req.user))),
  );

  r.post(
    '/shifts/open',
    requireRole('cashier'),
    ah(async (req, res) => {
      const { opening_cash } = parse(S.shiftOpenSchema, req.body);
      const s = await shifts.openShift(req.user, opening_cash);
      bus.emit('menu:updated', {}); // кардар сайты заказды ачат
      send(res, s, 201);
    }),
  );

  r.post(
    '/shifts/close',
    requireRole('cashier'),
    ah(async (req, res) => {
      const { closing_cash } = parse(S.shiftCloseSchema, req.body);
      const s = await shifts.closeShift(req.user, closing_cash);
      bus.emit('menu:updated', {});
      send(res, s);
    }),
  );

  r.get(
    '/shifts',
    requireRole('owner'),
    ah(async (req, res) => send(res, await shifts.listShifts())),
  );

  r.get(
    '/shifts/:id/z-report.pdf',
    requireRole('cashier', 'owner'),
    ah(async (req, res) => {
      const s = await prisma.shift.findUnique({
        where: { id: Number(req.params.id) },
        include: { cashier: true },
      });
      if (!s?.z_report || (req.user.role === 'cashier' && s.cashier_id !== req.user.id))
        return res.status(404).json({ error: 'not_found' });
      const settings = await getSettings();
      const buf = await zReportPdf(
        {
          ...s,
          cashier_name: s.cashier.name,
          opened_at: s.opened_at.getTime(),
          closed_at: s.closed_at.getTime(),
          opening_cash: Number(s.opening_cash),
          closing_cash: Number(s.closing_cash),
        },
        settings.name,
        width(req.query.width),
      );
      res.type('application/pdf').send(buf);
    }),
  );

  return r;
}
