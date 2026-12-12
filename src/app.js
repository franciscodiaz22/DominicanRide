const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const db = require('./db');
const auth = require('./auth');
const v = require('./validate');
const crypto = require('crypto');
const visits = require('./visits');

const app = express();
app.set('trust proxy', 1); // detrás de Railway/Render/Cloudflare
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

const PUBLIC = path.join(__dirname, '..', 'public');
const limiter = (windowMin, max, msg) =>
  rateLimit({ windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error: msg } });

const publicDriver = (d) => ({ slug: d.slug, name: d.name, full: d.full_name, phone: d.phone });
const activeBySlug = (slug) => db.prepare('SELECT * FROM drivers WHERE slug = ? AND active = 1').get(slug);

/* ---------- Público ---------- */
app.get('/health', (req, res) => res.json({ ok: true }));

app.get('/api/drivers', (req, res) => {
  res.json(db.prepare('SELECT slug, name, full_name, phone FROM drivers WHERE active = 1 ORDER BY id').all().map(publicDriver));
});

app.post('/api/visit', limiter(60, 120, 'Demasiadas solicitudes'), (req, res) => {
  const b = req.body || {};
  const d = activeBySlug(v.str(b.slug, 30).toLowerCase());
  if (!d) return res.status(204).end();
  const id = visits.record({ driverId: d.id, vid: b.vid, source: b.source, ua: req.get('user-agent'), ip: req.ip, ref: v.str(b.ref, 100) });
  res.json({ id });
});
app.post('/api/visit/:id/event', limiter(60, 120, 'Demasiadas solicitudes'), (req, res) => {
  visits.addEvent(Number(req.params.id), (req.body || {}).vid, (req.body || {}).type);
  res.status(204).end();
});

app.post('/api/reservations', limiter(60, 15, 'Demasiadas reservas desde esta conexión. Intenta más tarde.'), (req, res) => {
  const b = req.body || {};
  const driver = activeBySlug(v.str(b.driver, 30).toLowerCase());
  if (!driver) return res.status(400).json({ error: 'Conductor no válido' });

  const r = {
    client_name: v.str(b.name, 80),
    client_phone: v.str(b.phone, 30),
    service: v.str(b.service, 60),
    pickup_date: v.str(b.date, 10),
    pickup_time: v.str(b.time, 5),
    pickup: v.str(b.pickup, 200),
    dropoff: v.str(b.dropoff, 200),
    passengers: v.str(b.passengers, 10),
    flight: v.str(b.flight, 30),
    comments: v.str(b.comments, 500),
  };
  const errors = [];
  if (r.client_name.length < 2) errors.push('nombre');
  if (!v.validPhone(v.digits(r.client_phone))) errors.push('teléfono');
  if (!v.validDate(r.pickup_date)) errors.push('fecha');
  if (!v.validTime(r.pickup_time)) errors.push('hora');
  if (!r.pickup) errors.push('lugar de recogida');
  if (!r.dropoff) errors.push('destino');
  if (errors.length) return res.status(400).json({ error: 'Datos inválidos: ' + errors.join(', ') });

  const info = db
    .prepare(
      `INSERT INTO reservations (driver_id, client_name, client_phone, service, pickup_date, pickup_time, pickup, dropoff, passengers, flight, comments)
       VALUES (@driver_id, @client_name, @client_phone, @service, @pickup_date, @pickup_time, @pickup, @dropoff, @passengers, @flight, @comments)`
    )
    .run({ driver_id: driver.id, ...r });
  visits.linkReservation(driver.id, b.vid);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

/* ---------- Sesión ---------- */
app.post('/api/auth/login', limiter(15, 10, 'Demasiados intentos. Espera unos minutos.'), (req, res) => {
  const slug = v.str(req.body && req.body.slug, 30).toLowerCase();
  const pass = typeof (req.body && req.body.password) === 'string' ? req.body.password : '';
  const d = db.prepare('SELECT * FROM drivers WHERE slug = ? AND active = 1').get(slug);
  // se compara siempre un hash para no revelar si el usuario existe
  const hash = d ? d.password_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali';
  if (!bcrypt.compareSync(pass, hash) || !d) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  auth.issue(res, d);
  res.json({ ok: true });
});
app.post('/api/auth/logout', (req, res) => {
  auth.clear(res);
  res.json({ ok: true });
});
app.get('/api/auth/me', auth.requireAuth, (req, res) => {
  const m = req.me;
  res.json({ slug: m.slug, name: m.name, full: m.full_name, phone: m.phone, isAdmin: !!m.is_admin });
});
app.post('/api/auth/password', auth.requireAuth, limiter(15, 10, 'Demasiados intentos'), (req, res) => {
  const { current, next } = req.body || {};
  const row = db.prepare('SELECT password_hash FROM drivers WHERE id = ?').get(req.me.id);
  if (typeof current !== 'string' || !bcrypt.compareSync(current, row.password_hash))
    return res.status(400).json({ error: 'La contraseña actual no es correcta' });
  if (typeof next !== 'string' || next.length < 8) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
  db.prepare('UPDATE drivers SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(next, 10), req.me.id);
  res.json({ ok: true });
});

/* ---------- Conductor (solo sus datos) ---------- */
const RES_COLS = `r.id, r.client_name, r.client_phone, r.service, r.pickup_date, r.pickup_time, r.pickup, r.dropoff,
  r.passengers, r.flight, r.comments, r.status, r.driver_notes, r.created_at, d.slug AS driver_slug, d.full_name AS driver_name`;

function listReservations(driverId, query) {
  const where = [];
  const args = [];
  if (driverId) { where.push('r.driver_id = ?'); args.push(driverId); }
  if (v.STATUSES.includes(query.status)) { where.push('r.status = ?'); args.push(query.status); }
  const q = v.str(query.q, 60);
  if (q) { where.push('(r.client_name LIKE ? OR r.client_phone LIKE ? OR r.pickup LIKE ? OR r.dropoff LIKE ?)'); args.push(...Array(4).fill(`%${q}%`)); }
  const sql = `SELECT ${RES_COLS} FROM reservations r JOIN drivers d ON d.id = r.driver_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY CASE r.status WHEN 'pendiente' THEN 0 WHEN 'confirmada' THEN 1 ELSE 2 END, r.pickup_date, r.pickup_time LIMIT 500`;
  return db.prepare(sql).all(...args);
}
function statsFor(driverId) {
  const w = driverId ? 'WHERE driver_id = ?' : '';
  const a = driverId ? [driverId] : [];
  const byStatus = Object.fromEntries(v.STATUSES.map((s) => [s, 0]));
  db.prepare(`SELECT status, COUNT(*) n FROM reservations ${w} GROUP BY status`).all(...a).forEach((r) => (byStatus[r.status] = r.n));
  const vw = driverId ? 'WHERE driver_id = ?' : '';
  const visitsN = db.prepare(`SELECT COUNT(*) n, COUNT(DISTINCT vid) u FROM visits ${vw}`).get(...a);
  const visits30 = db.prepare(`SELECT COUNT(*) n FROM visits ${vw ? vw + ' AND' : 'WHERE'} created_at >= datetime('now','-30 days')`).get(...a).n;
  return { byStatus, visits: visitsN.n, visitors: visitsN.u, visits30 };
}
function updateReservation(id, driverId, body) {
  const cur = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!cur || (driverId && cur.driver_id !== driverId)) return null;
  const status = v.STATUSES.includes(body.status) ? body.status : cur.status;
  const notes = typeof body.driver_notes === 'string' ? v.str(body.driver_notes, 500) : cur.driver_notes;
  db.prepare("UPDATE reservations SET status = ?, driver_notes = ?, updated_at = datetime('now') WHERE id = ?").run(status, notes, id);
  return true;
}

app.get('/api/me/reservations', auth.requireAuth, (req, res) => res.json(listReservations(req.me.id, req.query)));
app.get('/api/me/stats', auth.requireAuth, (req, res) => res.json(statsFor(req.me.id)));
app.patch('/api/me/reservations/:id', auth.requireAuth, (req, res) => {
  const ok = updateReservation(Number(req.params.id), req.me.id, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});

/* ---------- Administrador ---------- */
const admin = [auth.requireAuth, auth.requireAdmin];
app.get('/api/admin/stats', admin, (req, res) => res.json(statsFor(null)));
app.get('/api/admin/reservations', admin, (req, res) => {
  const d = req.query.driver ? db.prepare('SELECT id FROM drivers WHERE slug = ?').get(String(req.query.driver)) : null;
  res.json(listReservations(d ? d.id : null, req.query));
});
app.patch('/api/admin/reservations/:id', admin, (req, res) => {
  const ok = updateReservation(Number(req.params.id), null, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});
app.get('/api/admin/drivers', admin, (req, res) => {
  res.json(
    db.prepare(
      `SELECT d.id, d.slug, d.name, d.full_name, d.phone, d.is_admin, d.active,
        (SELECT COUNT(*) FROM reservations WHERE driver_id = d.id) AS reservations,
        (SELECT COUNT(*) FROM visits WHERE driver_id = d.id) AS visits
       FROM drivers d ORDER BY d.id`
    ).all()
  );
});
app.post('/api/admin/drivers', admin, (req, res) => {
  const b = req.body || {};
  const slug = v.str(b.slug, 30).toLowerCase();
  const name = v.str(b.name, 40), full = v.str(b.full_name, 80), phone = v.digits(b.phone);
  const pass = typeof b.password === 'string' ? b.password : '';
  if (!v.validSlug(slug)) return res.status(400).json({ error: 'Código no válido (3-30 letras minúsculas, números o guiones)' });
  if (!name || !full) return res.status(400).json({ error: 'Falta el nombre' });
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'Teléfono no válido (con código de país)' });
  if (pass.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  if (db.prepare('SELECT 1 FROM drivers WHERE slug = ?').get(slug)) return res.status(409).json({ error: 'Ese código ya existe' });
  db.prepare('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,?)').run(
    slug, name, full, phone, bcrypt.hashSync(pass, 10), b.is_admin ? 1 : 0
  );
  res.status(201).json({ ok: true });
});
app.patch('/api/admin/drivers/:id', admin, (req, res) => {
  const id = Number(req.params.id);
  const cur = db.prepare('SELECT * FROM drivers WHERE id = ?').get(id);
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

/* ---------- Registro con invitación ---------- */
app.post('/api/auth/register', limiter(60, 10, 'Demasiados intentos. Intenta más tarde.'), (req, res) => {
  const b = req.body || {};
  const code = v.str(b.code, 30).toUpperCase();
  const slug = v.str(b.slug, 30).toLowerCase();
  const name = v.str(b.name, 40), full = v.str(b.full_name, 80), phone = v.digits(b.phone);
  const pass = typeof b.password === 'string' ? b.password : '';
  if (!v.validSlug(slug)) return res.status(400).json({ error: 'Tu código de QR debe tener 3-30 letras minúsculas, números o guiones (sin espacios)' });
  if (!name || !full) return res.status(400).json({ error: 'Falta tu nombre' });
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'WhatsApp no válido (incluye el código de país)' });
  if (pass.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  const create = db.transaction(() => {
    const inv = db.prepare("SELECT * FROM invites WHERE code = ? AND used_by IS NULL AND expires_at > datetime('now')").get(code);
    if (!inv) return { status: 400, error: 'Invitación no válida o vencida. Pídele una nueva al administrador.' };
    if (db.prepare('SELECT 1 FROM drivers WHERE slug = ?').get(slug)) return { status: 409, error: 'Ese código de QR ya está en uso. Elige otro.' };
    const id = db
      .prepare('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,0)')
      .run(slug, name, full, phone, bcrypt.hashSync(pass, 10)).lastInsertRowid;
    db.prepare("UPDATE invites SET used_by = ?, used_at = datetime('now') WHERE id = ?").run(id, inv.id);
    return { id };
  });
  const r = create();
  if (r.error) return res.status(r.status).json({ error: r.error });
  auth.issue(res, { id: r.id });
  res.status(201).json({ ok: true });
});

app.get('/api/admin/invites', admin, (req, res) => {
  res.json(
    db.prepare(
      `SELECT i.id, i.code, i.note, i.created_at, i.expires_at, i.used_at, d.full_name AS used_by_name,
        CASE WHEN i.used_by IS NOT NULL THEN 'usada' WHEN i.expires_at <= datetime('now') THEN 'vencida' ELSE 'activa' END AS state
       FROM invites i LEFT JOIN drivers d ON d.id = i.used_by ORDER BY i.id DESC LIMIT 100`
    ).all()
  );
});
app.post('/api/admin/invites', admin, (req, res) => {
  const code = crypto.randomBytes(5).toString('hex').toUpperCase();
  db.prepare("INSERT INTO invites (code, note, created_by, expires_at) VALUES (?,?,?, datetime('now','+7 days'))").run(
    code, v.str((req.body || {}).note, 80), req.me.id
  );
  res.status(201).json({ ok: true, code });
});
app.delete('/api/admin/invites/:id', admin, (req, res) => {
  db.prepare('DELETE FROM invites WHERE id = ? AND used_by IS NULL').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ---------- Control de visitas por QR ---------- */
function sendVisits(res, driverId, q) {
  if (q.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="visitas-dominican-ride.csv"');
    return res.send(visits.csv(driverId, q.days));
  }
  res.json(visits.report(driverId, q.days));
}
app.get('/api/me/visits', auth.requireAuth, (req, res) => sendVisits(res, req.me.id, req.query));
app.get('/api/admin/visits', admin, (req, res) => {
  const d = req.query.driver ? db.prepare('SELECT id FROM drivers WHERE slug = ?').get(String(req.query.driver)) : null;
  sendVisits(res, d ? d.id : null, req.query);
});

app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

/* ---------- Sitio y panel ---------- */
app.get('/panel', (req, res) => res.sendFile(path.join(PUBLIC, 'panel.html')));
app.use(express.static(PUBLIC, { index: 'index.html', maxAge: '1h' }));
// QR limpio: dominio.com/edwin  → cuenta el escaneo y muestra la página con ese conductor
app.get('/:slug', (req, res, next) => {
  const d = activeBySlug(req.params.slug.toLowerCase());
  if (!d) return next();
  res.sendFile(path.join(PUBLIC, 'index.html'));
});
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, 'index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Error del servidor' });
});

module.exports = app;
