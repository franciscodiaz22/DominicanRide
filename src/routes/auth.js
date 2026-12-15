// Sesión, cuenta propia y registro con invitación.
const bcrypt = require('bcryptjs');
const db = require('../db');
const auth = require('../auth');
const v = require('../validate');
const { limiter, router } = require('../helpers');
const qr = require('../qr');

const r = router();

r.post('/login', limiter(15, 10, 'Demasiados intentos. Espera unos minutos.'), async (req, res) => {
  const slug = v.str(req.body && req.body.slug, 30).toLowerCase();
  const pass = typeof (req.body && req.body.password) === 'string' ? req.body.password : '';
  const d = await db.get('SELECT * FROM drivers WHERE slug = ? AND active = 1 AND archived_at IS NULL', [slug]);
  // se compara siempre un hash para no revelar si el usuario existe
  const hash = d ? d.password_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali';
  if (!bcrypt.compareSync(pass, hash) || !d) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  auth.issue(res, d);
  res.json({ ok: true });
});
r.post('/logout', (req, res) => {
  auth.clear(res);
  res.json({ ok: true });
});
r.get('/me', auth.requireAuth, (req, res) => {
  const m = req.me;
  res.json({ slug: m.slug, name: m.name, full: m.full_name, phone: m.phone, isAdmin: !!m.is_admin });
});
r.post('/password', auth.requireAuth, limiter(15, 10, 'Demasiados intentos'), async (req, res) => {
  const { current, next } = req.body || {};
  const row = await db.get('SELECT password_hash FROM drivers WHERE id = ?', [req.me.id]);
  if (typeof current !== 'string' || !bcrypt.compareSync(current, row.password_hash))
    return res.status(400).json({ error: 'La contraseña actual no es correcta' });
  if (typeof next !== 'string' || next.length < 8) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres' });
  await db.run('UPDATE drivers SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(next, 10), req.me.id]);
  res.json({ ok: true });
});

r.post('/register', limiter(60, 10, 'Demasiados intentos. Intenta más tarde.'), async (req, res) => {
  const b = req.body || {};
  const code = v.str(b.code, 30).toUpperCase();
  const slug = v.str(b.slug, 30).toLowerCase();
  const name = v.str(b.name, 40), full = v.str(b.full_name, 80), phone = v.digits(b.phone);
  const pass = typeof b.password === 'string' ? b.password : '';
  if (!v.validSlug(slug)) return res.status(400).json({ error: 'Tu código de QR debe tener 3-30 letras minúsculas, números o guiones (sin espacios)' });
  if (!name || !full) return res.status(400).json({ error: 'Falta tu nombre' });
  if (!v.validPhone(phone)) return res.status(400).json({ error: 'WhatsApp no válido (incluye el código de país)' });
  if (pass.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres' });
  const hash = bcrypt.hashSync(pass, 10);
  // Transacción: la invitación se marca como usada solo si el conductor se crea (FOR UPDATE evita usarla dos veces a la vez).
  const out = await db.tx(async (t) => {
    const inv = await t.get('SELECT * FROM invites WHERE code = ? AND used_by IS NULL AND expires_at > UTC_TIMESTAMP() FOR UPDATE', [code]);
    if (!inv) return { status: 400, error: 'Invitación no válida o vencida. Pídele una nueva al administrador.' };
    if (await t.get('SELECT 1 x FROM drivers WHERE slug = ?', [slug])) return { status: 409, error: 'Ese código de QR ya está en uso. Elige otro.' };
    const { insertId: id } = await t.run('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,0)', [
      slug, name, full, phone, hash,
    ]);
    await t.run('UPDATE invites SET used_by = ?, used_at = UTC_TIMESTAMP() WHERE id = ?', [id, inv.id]);
    return { id };
  });
  if (out.error) return res.status(out.status).json({ error: out.error });
  await qr.generateQuietly(out.id, qr.baseUrl(req)); // su QR queda listo para el administrador
  auth.issue(res, { id: out.id });
  res.status(201).json({ ok: true });
});

module.exports = r;
