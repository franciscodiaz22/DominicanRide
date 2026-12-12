// Rutas del administrador: reservas de todos, conductores, invitaciones, visitas y ajustes.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../db');
const v = require('../validate');
const settings = require('../settings');
const reservations = require('../reservations');
const { sendVisits } = require('../visits');
const { admin } = require('../helpers');

const r = express.Router();
r.use(admin);

const idBySlug = (slug) => (slug ? db.prepare('SELECT id FROM drivers WHERE slug = ?').get(String(slug)) : null);

/* ---------- Reservas y resumen ---------- */
r.get('/stats', (req, res) => res.json(reservations.stats(null)));
r.get('/reservations', (req, res) => {
  const d = idBySlug(req.query.driver);
  res.json(reservations.list(d ? d.id : null, req.query));
});
r.patch('/reservations/:id', (req, res) => {
  const ok = reservations.update(Number(req.params.id), null, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});

/* ---------- Conductores ---------- */
r.get('/drivers', (req, res) => {
  res.json(
    db.prepare(
      `SELECT d.id, d.slug, d.name, d.full_name, d.phone, d.is_admin, d.active,
        (SELECT COUNT(*) FROM reservations WHERE driver_id = d.id) AS reservations,
        (SELECT COUNT(*) FROM visits WHERE driver_id = d.id) AS visits
       FROM drivers d WHERE d.archived_at IS NULL ORDER BY d.id`
    ).all()
  );
});
r.post('/drivers', (req, res) => {
  const b = req.body || {};
  const slug = v.str(b.slug, 30).toLowerCase();
  const name = v.str(b.name, 40), full = v.str(b.full_name, 80), phone = v.digits(b.phone);
  const pass = typeof b.password === 'string' ? b.password : '';
  if (!v.validSlug(slug)) return res.status(400).json({ error: 'Código no válido (3-30 letras minúsculas, números o guiones)' });
  if (!name || !full) return res.status(400).json({ error: 'Falta el nombre' });
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'Teléfono no válido (con código de país)' });
  if (pass.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  if (db.prepare('SELECT 1 FROM drivers WHERE slug = ?').get(slug)) return res.status(409).json({ error: 'Ese código ya existe' });
  const info = db.prepare('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,?)').run(
    slug, name, full, phone, bcrypt.hashSync(pass, 10), b.is_admin ? 1 : 0
  );
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});
r.patch('/drivers/:id', (req, res) => {
  const id = Number(req.params.id);
  const cur = db.prepare('SELECT * FROM drivers WHERE id = ? AND archived_at IS NULL').get(id);
  if (!cur) return res.status(404).json({ error: 'No existe' });
  const b = req.body || {};
  const name = v.str(b.name, 40) || cur.name;
  const full = v.str(b.full_name, 80) || cur.full_name;
  const phone = b.phone !== undefined ? v.digits(b.phone) : cur.phone;
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'Teléfono no válido' });
  const active = b.active === undefined ? cur.active : b.active ? 1 : 0;
  if (id === req.me.id && !active) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
  db.prepare('UPDATE drivers SET name=?, full_name=?, phone=?, active=? WHERE id=?').run(name, full, phone, active, id);
  if (typeof b.password === 'string' && b.password) {
    if (b.password.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
    db.prepare('UPDATE drivers SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(b.password, 10), id);
  }
  res.json({ ok: true });
});

/* ---------- Invitaciones ---------- */
r.get('/invites', (req, res) => {
  res.json(
    db.prepare(
      `SELECT i.id, i.code, i.note, i.created_at, i.expires_at, i.used_at, d.full_name AS used_by_name,
        CASE WHEN i.used_by IS NOT NULL THEN 'usada' WHEN i.expires_at <= datetime('now') THEN 'vencida' ELSE 'activa' END AS state
       FROM invites i LEFT JOIN drivers d ON d.id = i.used_by ORDER BY i.id DESC LIMIT 100`
    ).all()
  );
});
r.post('/invites', (req, res) => {
  const code = crypto.randomBytes(5).toString('hex').toUpperCase();
  db.prepare("INSERT INTO invites (code, note, created_by, expires_at) VALUES (?,?,?, datetime('now','+7 days'))").run(
    code, v.str((req.body || {}).note, 80), req.me.id
  );
  res.status(201).json({ ok: true, code });
});
r.delete('/invites/:id', (req, res) => {
  db.prepare('DELETE FROM invites WHERE id = ? AND used_by IS NULL').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ---------- Visitas ---------- */
r.get('/visits', (req, res) => {
  const d = idBySlug(req.query.driver);
  sendVisits(res, d ? d.id : null, req.query);
});

/* ---------- Ajustes ---------- */
r.get('/settings', (req, res) => res.json(settings.all()));
r.patch('/settings', (req, res) => {
  const b = req.body || {};
  if (b.admin_whatsapp !== undefined) {
    const phone = v.digits(b.admin_whatsapp);
    if (!v.validPhone(phone)) return res.status(400).json({ error: 'WhatsApp no válido (con código de país)' });
    settings.set('admin_whatsapp', phone);
  }
  if (b.admin_name !== undefined) {
    const name = v.str(b.admin_name, 40);
    if (!name) return res.status(400).json({ error: 'Falta el nombre' });
    settings.set('admin_name', name);
  }
  res.json(settings.all());
});

module.exports = r;
