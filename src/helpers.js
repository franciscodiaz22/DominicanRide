const express = require('express');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const auth = require('./auth');

// Límite de peticiones por IP: ventana en minutos, máximo de peticiones y mensaje de error.
const limiter = (windowMin, max, msg) =>
  rateLimit({ windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error: msg } });

const publicDriver = (d) => ({ slug: d.slug, name: d.name, full: d.full_name, phone: d.phone });
const activeBySlug = (slug) => db.get('SELECT * FROM drivers WHERE slug = ? AND active = 1 AND archived_at IS NULL', [slug]);
const admin = [auth.requireAuth, auth.requireAdmin];

// Router que acepta funciones async: si una consulta a MySQL falla, el error va al manejador de errores
// (Express 4 no lo hace solo y la petición quedaría colgada).
function router() {
  const r = express.Router();
  const wrap = (fn) => (typeof fn === 'function' && fn.length < 4 ? (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next) : fn);
  for (const m of ['get', 'post', 'put', 'patch', 'delete', 'use']) {
    const orig = r[m].bind(r);
    r[m] = (...args) => orig(...args.map((a) => (Array.isArray(a) ? a.map(wrap) : wrap(a))));
  }
  return r;
}

module.exports = { limiter, publicDriver, activeBySlug, admin, router };
