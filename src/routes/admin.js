// Rutas del administrador: reservas de todos, conductores, invitaciones, visitas y ajustes.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const uploads = require('../uploads');
const qr = require('../qr');
const db = require('../db');
const v = require('../validate');
const settings = require('../settings');
const reservations = require('../reservations');
const { sendVisits } = require('../visits');
const { admin, router } = require('../helpers');

const r = router();
r.use(admin);

const idBySlug = (slug) => (slug ? db.get('SELECT id FROM drivers WHERE slug = ?', [String(slug)]) : null);
const liveDriver = (id) => db.get('SELECT * FROM drivers WHERE id = ? AND archived_at IS NULL', [Number(id)]);

/* ---------- Reservas y resumen ---------- */
r.get('/stats', async (req, res) => res.json(await reservations.stats(null)));
r.get('/reservations', async (req, res) => {
  const d = await idBySlug(req.query.driver);
  res.json(await reservations.list(d ? d.id : null, req.query));
});
r.patch('/reservations/:id', async (req, res) => {
  const ok = await reservations.update(Number(req.params.id), null, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});

/* ---------- Conductores ---------- */
const photoUrl = (f) => (f ? '/uploads/' + f : null);
r.get('/drivers', async (req, res) => {
  const rows = await db.all(
    `SELECT d.id, d.slug, d.name, d.full_name, d.phone, d.is_admin, d.active, d.show_public,
       d.photo, d.car_photo, d.qr_file, d.qr_target, d.vehicle_make, d.vehicle_model, d.vehicle_color, d.vehicle_seats, d.bio,
       (SELECT COUNT(*) FROM reservations WHERE driver_id = d.id) AS reservations,
       (SELECT COUNT(*) FROM reservations WHERE driver_id = d.id AND status IN ('pendiente','confirmada')) AS active_reservations,
       (SELECT COUNT(*) FROM visits WHERE driver_id = d.id) AS visits
     FROM drivers d WHERE d.archived_at IS NULL ORDER BY d.id`
  );
  res.json(
    rows.map(({ qr_file, ...d }) => ({
      ...d,
      photo: photoUrl(d.photo),
      car_photo: photoUrl(d.car_photo),
      qr: photoUrl(qr_file),
      qr_expected: `${qr.baseUrl(req)}/${d.slug}`, // si no coincide con qr_target, conviene volver a crearlo
    }))
  );
});
r.post('/drivers', async (req, res) => {
  const b = req.body || {};
  const slug = v.str(b.slug, 30).toLowerCase();
  const name = v.str(b.name, 40), full = v.str(b.full_name, 80), phone = v.digits(b.phone);
  const pass = typeof b.password === 'string' ? b.password : '';
  if (!v.validSlug(slug)) return res.status(400).json({ error: 'Código no válido (3-30 letras minúsculas, números o guiones)' });
  if (!name || !full) return res.status(400).json({ error: 'Falta el nombre' });
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'Teléfono no válido (con código de país)' });
  if (pass.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  if (await db.get('SELECT 1 x FROM drivers WHERE slug = ?', [slug])) return res.status(409).json({ error: 'Ese código ya existe' });
  const info = await db.run('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,?)', [
    slug, name, full, phone, bcrypt.hashSync(pass, 10), b.is_admin ? 1 : 0,
  ]);
  await qr.generateQuietly(info.insertId, qr.baseUrl(req)); // el QR se crea solo al agregar el conductor
  res.status(201).json({ ok: true, id: info.insertId });
});
r.patch('/drivers/:id', async (req, res) => {
  const id = Number(req.params.id);
  const cur = await liveDriver(id);
  if (!cur) return res.status(404).json({ error: 'No existe' });
  const b = req.body || {};
  const name = v.str(b.name, 40) || cur.name;
  const full = v.str(b.full_name, 80) || cur.full_name;
  const phone = b.phone !== undefined ? v.digits(b.phone) : cur.phone;
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'Teléfono no válido' });
  const active = b.active === undefined ? cur.active : b.active ? 1 : 0;
  if (id === req.me.id && !active) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
  if (typeof b.password === 'string' && b.password && b.password.length < 8)
    return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  // Datos de la página pública "Conductores"
  const text = (key, max) => (b[key] !== undefined ? v.str(b[key], max) || null : cur[key]);
  let seats = cur.vehicle_seats;
  if (b.vehicle_seats !== undefined) {
    seats = b.vehicle_seats === '' || b.vehicle_seats === null ? null : parseInt(b.vehicle_seats, 10);
    if (seats !== null && !(seats >= 1 && seats <= 50)) return res.status(400).json({ error: 'Pasajeros: un número entre 1 y 50' });
  }
  const showPublic = b.show_public === undefined ? cur.show_public : b.show_public ? 1 : 0;
  await db.run(
    `UPDATE drivers SET name=?, full_name=?, phone=?, active=?, show_public=?,
       vehicle_make=?, vehicle_model=?, vehicle_color=?, vehicle_seats=?, bio=? WHERE id=?`,
    [name, full, phone, active, showPublic, text('vehicle_make', 40), text('vehicle_model', 40), text('vehicle_color', 30), seats, text('bio', 300), id]
  );
  if (typeof b.password === 'string' && b.password) {
    await db.run('UPDATE drivers SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(b.password, 10), id]);
  }
  res.json({ ok: true });
});

// Fotos: el cuerpo es la imagen tal cual (Content-Type image/jpeg, image/png o image/webp).
const KINDS = { driver: 'photo', car: 'car_photo' };
const rawImage = express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: uploads.MAX_BYTES });
r.put('/drivers/:id/photo/:kind', rawImage, async (req, res) => {
  const col = KINDS[req.params.kind];
  const cur = await liveDriver(req.params.id);
  if (!col || !cur) return res.status(404).json({ error: 'No existe' });
  let name;
  try {
    name = await uploads.save(req.body, `d${cur.id}-${req.params.kind}`);
  } catch (e) {
    if (e.user) return res.status(400).json({ error: e.message });
    throw e;
  }
  await db.run(`UPDATE drivers SET ${col} = ? WHERE id = ?`, [name, cur.id]);
  await uploads.remove(cur[col]);
  res.json({ ok: true, url: photoUrl(name) });
});
r.delete('/drivers/:id/photo/:kind', async (req, res) => {
  const col = KINDS[req.params.kind];
  const cur = await liveDriver(req.params.id);
  if (!col || !cur) return res.status(404).json({ error: 'No existe' });
  await db.run(`UPDATE drivers SET ${col} = NULL WHERE id = ?`, [cur.id]);
  await uploads.remove(cur[col]);
  res.json({ ok: true });
});

// QR del conductor: crear (o volver a crear) la imagen. Se usa para los conductores que aún no tienen QR
// o si cambió el dominio. El QR siempre abre tudominio.com/<código>.
r.post('/drivers/:id/qr', async (req, res) => {
  const d = await liveDriver(req.params.id);
  if (!d) return res.status(404).json({ error: 'No existe' });
  const out = await qr.generate(d.id, qr.baseUrl(req));
  res.json({ ok: true, qr: '/uploads/' + out.file, qr_target: out.target });
});

// "Eliminar" = archivar: deja de aparecer, su QR y su acceso dejan de funcionar, y su historial se conserva.
// Las reservas activas (pendientes y confirmadas) pasan al conductor que elija el administrador.
r.post('/drivers/:id/archive', async (req, res) => {
  const id = Number(req.params.id);
  const cur = await liveDriver(id);
  if (!cur) return res.status(404).json({ error: 'No existe' });
  if (id === req.me.id) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
  const { n: pending } = await db.get("SELECT COUNT(*) n FROM reservations WHERE driver_id = ? AND status IN ('pendiente','confirmada')", [id]);
  const toId = Number((req.body || {}).reassign_to) || null;
  let target = null;
  if (pending) {
    target = toId && (await db.get('SELECT id, full_name FROM drivers WHERE id = ? AND id != ? AND active = 1 AND archived_at IS NULL', [toId, id]));
    if (!target) return res.status(400).json({ error: `Tiene ${pending} reserva(s) activa(s): elige a qué conductor pasarlas` });
  }
  await db.tx(async (t) => {
    if (target) {
      await t.run(
        `UPDATE reservations SET driver_id = ?, updated_at = UTC_TIMESTAMP(),
           driver_notes = TRIM(CONCAT('[Reasignada de ', ?, '] ', COALESCE(driver_notes, '')))
         WHERE driver_id = ? AND status IN ('pendiente','confirmada')`,
        [target.id, cur.full_name, id]
      );
    }
    await t.run('UPDATE drivers SET archived_at = UTC_TIMESTAMP(), active = 0, show_public = 0 WHERE id = ?', [id]);
  });
  res.json({ ok: true, moved: pending, to: target ? target.full_name : null });
});

/* ---------- Invitaciones ---------- */
r.get('/invites', async (req, res) => {
  res.json(
    await db.all(
      `SELECT i.id, i.code, i.note, i.created_at, i.expires_at, i.used_at, d.full_name AS used_by_name,
        CASE WHEN i.used_by IS NOT NULL THEN 'usada' WHEN i.expires_at <= UTC_TIMESTAMP() THEN 'vencida' ELSE 'activa' END AS state
       FROM invites i LEFT JOIN drivers d ON d.id = i.used_by ORDER BY i.id DESC LIMIT 100`
    )
  );
});
r.post('/invites', async (req, res) => {
  const code = crypto.randomBytes(5).toString('hex').toUpperCase();
  await db.run('INSERT INTO invites (code, note, created_by, expires_at) VALUES (?,?,?, UTC_TIMESTAMP() + INTERVAL 7 DAY)', [
    code, v.str((req.body || {}).note, 80), req.me.id,
  ]);
  res.status(201).json({ ok: true, code });
});
r.delete('/invites/:id', async (req, res) => {
  await db.run('DELETE FROM invites WHERE id = ? AND used_by IS NULL', [Number(req.params.id)]);
  res.json({ ok: true });
});

/* ---------- Visitas ---------- */
r.get('/visits', async (req, res) => {
  const d = await idBySlug(req.query.driver);
  await sendVisits(res, d ? d.id : null, req.query);
});

/* ---------- Ajustes ---------- */
r.get('/settings', async (req, res) => res.json(await settings.all()));
r.patch('/settings', async (req, res) => {
  const b = req.body || {};
  let phone, name;
  if (b.admin_whatsapp !== undefined) {
    phone = v.digits(b.admin_whatsapp);
    if (!v.validPhone(phone)) return res.status(400).json({ error: 'WhatsApp no válido (con código de país)' });
  }
  if (b.admin_name !== undefined) {
    name = v.str(b.admin_name, 40);
    if (!name) return res.status(400).json({ error: 'Falta el nombre' });
  }
  if (phone) await settings.set('admin_whatsapp', phone);
  if (name) await settings.set('admin_name', name);
  res.json(await settings.all());
});

module.exports = r;
