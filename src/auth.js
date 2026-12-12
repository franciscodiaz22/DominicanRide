const jwt = require('jsonwebtoken');
const db = require('./db');

const isProd = process.env.NODE_ENV === 'production';
const SECRET = process.env.JWT_SECRET || (isProd ? null : 'dev-secret-cambiar');
if (!SECRET) {
  console.error('Falta JWT_SECRET. Define una cadena larga y aleatoria en las variables de entorno.');
  process.exit(1);
}
const COOKIE = 'dr_token';
const MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 días

function cookieOpts() {
  return { httpOnly: true, sameSite: 'strict', secure: isProd, maxAge: MAX_AGE, path: '/' };
}
function issue(res, driver) {
  const token = jwt.sign({ id: driver.id }, SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, cookieOpts());
}
function clear(res) {
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
}
function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return res.status(401).json({ error: 'No autenticado' });
  try {
    const { id } = jwt.verify(token, SECRET);
    const me = db.prepare('SELECT id, slug, name, full_name, phone, is_admin, active FROM drivers WHERE id = ?').get(id);
    if (!me || !me.active) return res.status(401).json({ error: 'Cuenta inactiva' });
    req.me = me;
    next();
  } catch (e) {
    res.status(401).json({ error: 'Sesión vencida' });
  }
}
function requireAdmin(req, res, next) {
  if (!req.me || !req.me.is_admin) return res.status(403).json({ error: 'Solo administrador' });
  next();
}
module.exports = { issue, clear, requireAuth, requireAdmin };
