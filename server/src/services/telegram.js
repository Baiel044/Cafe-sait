// Telegram: ээсине күндүк киреше, жокко чыгаруу жана кайтаруу; официанттарга столдун чакыруусу.
// Telegram иштебей калса да касса токтобойт: билдирүүлөр фондо жөнөтүлөт.
import crypto from 'node:crypto';
import { prisma } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { TZ_OFFSET_MS } from '../../../shared/time.js';
import {
  dailyText,
  cancelText,
  refundText,
  callText,
  reportDay,
} from '../../../shared/telegram.js';
import { getSettings } from './settings.js';
import { reportRange } from './reports.js';

const LINK_TTL_MS = 15 * 60_000;
const FIELD = { owner: 'owner_chat', staff: 'staff_chat' };

export function createTelegram({ token, apiUrl, retryMs = 5000 }) {
  let bot = null;
  // Туташтыруу коддору эстутумда: 15 мүнөт жарактуу, сервер кайра иштесе жаңысы алынат
  const links = new Map();

  async function call(method, body) {
    let res;
    try {
      res = await fetch(`${apiUrl}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      // Катанын текстине токени бар дарек түшпөшү керек
      throw new ApiError(502, 'telegram_unavailable');
    }
    const data = await res.json().catch(() => ({}));
    if (data.ok) return data.result;
    console.error(`telegram ${method}: ${res.status} ${data.description || ''}`);
    const err = new ApiError(502, res.status === 401 ? 'telegram_bad_token' : 'telegram_failed');
    // Чат өчүрүлсө же бот бөгөттөлсө, кайталоонун пайдасы жок
    err.permanent = [400, 401, 403].includes(res.status);
    throw err;
  }

  const row = () => prisma.telegram.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  const send = (chat_id, text) => call('sendMessage', { chat_id, text });
  const username = async () => (bot ??= (await call('getMe')).username);
  const need = () => {
    if (!token) throw new ApiError(409, 'telegram_no_token');
  };

  async function notify(target, text) {
    if (!token) return;
    try {
      const chat = (await row())[FIELD[target]];
      if (!chat) return;
      for (let i = 1; ; i++) {
        try {
          return await send(chat, text);
        } catch (e) {
          if (e.permanent || i === 3) throw e;
          await new Promise((r) => setTimeout(r, retryMs * i));
        }
      }
    } catch (e) {
      console.error('telegram notify', e.code || e.message);
    }
  }

  async function buildDaily(now) {
    const s = await getSettings();
    const day = reportDay(now, s.day_start_hour);
    const rep = await reportRange(day, day);
    const open_shifts = await prisma.shift.count({ where: { closed_at: null } });
    return dailyText({ cafe: s.name, day, ...rep, open_shifts });
  }

  return {
    orderCancelled: (data) => notify('owner', cancelText(data)),
    orderRefunded: (data) => notify('owner', refundText(data)),
    tableCall: (data) => notify('staff', callText(data)),

    async status() {
      const r = await row();
      return {
        enabled: !!token,
        owner_linked: !!r.owner_chat,
        staff_linked: !!r.staff_chat,
        report_at: r.report_at,
      };
    },

    /** Чатты туташтыруучу шилтеме: ээси ачып «Start» басат, топко болсо ботту кошот. */
    async link(target) {
      need();
      const name = await username();
      const code = crypto.randomBytes(12).toString('hex');
      links.set(target, { code, until: Date.now() + LINK_TTL_MS });
      return { url: `https://t.me/${name}?${target === 'staff' ? 'startgroup' : 'start'}=${code}` };
    },

    /** Ботко келген «/start <код>» билдирүүсүн издейт. Табылса, чат сакталат. */
    async check(user, target) {
      need();
      const l = links.get(target);
      if (!l || l.until < Date.now()) throw new ApiError(409, 'telegram_link_expired');
      const updates = await call('getUpdates', { offset: -100, allowed_updates: ['message'] });
      const hit = updates.find((u) => {
        const [cmd, code] = String(u.message?.text || '').split(/\s+/);
        return /^\/start(@\w+)?$/.test(cmd) && code === l.code;
      });
      if (!hit) throw new ApiError(409, 'telegram_not_started');
      const chat = String(hit.message.chat.id);
      const { name } = await getSettings();
      await send(chat, `✅ ${name}: билдирүүлөр ушул чатка келет.`);
      await row();
      await prisma.telegram.update({ where: { id: 1 }, data: { [FIELD[target]]: chat } });
      await audit(prisma, user, 'telegram_link', 'telegram', target);
      links.delete(target);
      return this.status();
    },

    async unlink(user, target) {
      await row();
      await prisma.telegram.update({ where: { id: 1 }, data: { [FIELD[target]]: null } });
      await audit(prisma, user, 'telegram_unlink', 'telegram', target);
      return this.status();
    },

    async setReportAt(user, report_at) {
      const old = await row();
      await prisma.telegram.update({ where: { id: 1 }, data: { report_at } });
      if (old.report_at !== report_at)
        await audit(prisma, user, 'telegram_time', 'telegram', null, old.report_at, report_at);
      return this.status();
    },

    /** «Азыр жөнөтүү» — отчетту дароо жөнөтөт, катасы болсо ээсине көрүнөт. */
    async sendNow(now = Date.now()) {
      need();
      const { owner_chat } = await row();
      if (!owner_chat) throw new ApiError(409, 'telegram_not_linked');
      await send(owner_chat, await buildDaily(now));
    },

    /** Мүнөт сайын чакырылат. Күнүнө бир жолу, убактысы келгенде жөнөтөт; ката болсо кайталайт. */
    async tick(now = Date.now()) {
      if (!token) return false;
      const r = await row();
      const local = new Date(now + TZ_OFFSET_MS).toISOString();
      const today = local.slice(0, 10);
      if (!r.owner_chat || r.last_report_day === today || local.slice(11, 16) < r.report_at)
        return false;
      // Алгач белгилейбиз: эки процесс иштесе да отчет бир эле жолу кетет
      const mine = await prisma.telegram.updateMany({
        where: { id: 1, OR: [{ last_report_day: null }, { last_report_day: { not: today } }] },
        data: { last_report_day: today },
      });
      if (!mine.count) return false;
      try {
        await send(r.owner_chat, await buildDaily(now));
        return true;
      } catch (e) {
        if (!e.permanent)
          await prisma.telegram.update({
            where: { id: 1 },
            data: { last_report_day: r.last_report_day },
          });
        throw e;
      }
    },
  };
}
