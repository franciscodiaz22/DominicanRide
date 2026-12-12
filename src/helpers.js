const rateLimit = require('express-rate-limit');
const db = require('./db');
const auth = require('./auth');

// Límite de peticiones por IP: ventana en minutos, máximo de peticiones y mensaje de error.
const limiter = (windowMin, max, msg) =>
  rateLimit({ windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error: msg } });

const publicDriver = (d) => ({ slug: d.slug, name: d.name, full: d.full_name, phone: d.phone });
const activeBySlug = (slug) => db.prepare('SELECT * FROM drivers WHERE slug = ? AND active = 1 AND archived_at IS NULL').get(slug);
const admin = [auth.requireAuth, auth.requireAdmin];

module.exports = { limiter, publicDriver, activeBySlug, admin };
