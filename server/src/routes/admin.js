import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { ah, parse, ApiError } from '../lib/errors.js';
import { send } from '../lib/serialize.js';
import { requireRole } from '../lib/auth.js';
import * as S from '../../../shared/schemas.js';
import * as A from '../services/admin.js';

const id = (req) => {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(404, 'not_found');
  return n;
};

export function adminRoutes({ bus, config }) {
  const r = Router();
  r.use(requireRole('admin'));
  const menuChanged = () => bus.emit('menu:updated', {});

  fs.mkdirSync(config.uploadDir, { recursive: true });
  const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
  const upload = multer({
    storage: multer.diskStorage({
      destination: config.uploadDir,
      filename: (req, file, cb) =>
        cb(null, crypto.randomBytes(12).toString('hex') + EXT[file.mimetype]),
    }),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) =>
      EXT[file.mimetype] ? cb(null, true) : cb(new ApiError(400, 'invalid_file_type')),
  });

  r.get(
    '/data',
    ah(async (req, res) => send(res, await A.adminData(req.user))),
  );

  r.post(
    '/upload',
    upload.single('image'),
    ah(async (req, res) => {
      if (!req.file) throw new ApiError(400, 'no_file');
      // Файлдын башын текшерүү: MIME түрү гана эмес, чыныгы сүрөт экени
      const fd = await fs.promises.open(req.file.path);
      const { buffer } = await fd.read(Buffer.alloc(12), 0, 12, 0);
      await fd.close();
      const isImg =
        buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
        buffer
          .subarray(0, 8)
          .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
        (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP');
      if (!isImg) {
        await fs.promises.unlink(req.file.path);
        throw new ApiError(400, 'invalid_file_type');
      }
      send(res, { url: '/uploads/' + path.basename(req.file.path) }, 201);
    }),
  );

  r.post(
    '/categories',
    ah(async (req, res) => {
      const c = await A.saveCategory(req.user, null, parse(S.categorySchema, req.body));
      menuChanged();
      send(res, c, 201);
    }),
  );
  r.put(
    '/categories/order',
    ah(async (req, res) => {
      await A.reorderCategories(req.user, parse(S.reorderSchema, req.body).ids);
      menuChanged();
      res.status(204).end();
    }),
  );
  r.put(
    '/categories/:id',
    ah(async (req, res) => {
      const c = await A.saveCategory(req.user, id(req), parse(S.categorySchema, req.body));
      menuChanged();
      send(res, c);
    }),
  );
  r.delete(
    '/categories/:id',
    ah(async (req, res) => {
      await A.deleteCategory(req.user, id(req));
      menuChanged();
      res.status(204).end();
    }),
  );

  r.post(
    '/menu-items',
    ah(async (req, res) => {
      const it = await A.saveMenuItem(req.user, null, parse(S.menuItemSchema, req.body));
      menuChanged();
      send(res, it, 201);
    }),
  );
  r.put(
    '/menu-items/:id',
    ah(async (req, res) => {
      const it = await A.saveMenuItem(req.user, id(req), parse(S.menuItemSchema, req.body));
      menuChanged();
      send(res, it);
    }),
  );
  r.patch(
    '/menu-items/:id',
    ah(async (req, res) => {
      const it = await A.setItemFlags(req.user, id(req), parse(S.itemFlagsSchema, req.body));
      menuChanged();
      send(res, it);
    }),
  );

  r.post(
    '/tables',
    ah(async (req, res) => send(res, await A.addTable(req.user), 201)),
  );
  r.delete(
    '/tables/:id',
    ah(async (req, res) => {
      await A.deleteTable(req.user, id(req));
      res.status(204).end();
    }),
  );
  r.post(
    '/tables/:id/regenerate',
    ah(async (req, res) => send(res, await A.regenerateTableQr(req.user, id(req)))),
  );

  r.post(
    '/users',
    ah(async (req, res) =>
      send(res, await A.createUser(req.user, parse(S.userSchema, req.body)), 201),
    ),
  );
  r.patch(
    '/users/:id',
    ah(async (req, res) =>
      send(res, await A.updateUser(req.user, id(req), parse(S.userPatchSchema, req.body))),
    ),
  );

  r.put(
    '/settings',
    ah(async (req, res) => {
      const s = await A.saveSettings(req.user, parse(S.settingsSchema, req.body));
      menuChanged();
      send(res, s);
    }),
  );

  r.get(
    '/audit',
    ah(async (req, res) => send(res, await A.auditLog())),
  );
  return r;
}
