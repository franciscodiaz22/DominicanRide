const STATUSES = ['pendiente', 'confirmada', 'completada', 'cancelada'];
// Códigos que no puede usar ningún conductor porque son rutas del sitio.
const RESERVED = new Set(['api', 'panel', 'admin', 'static', 'assets', 'index', 'login', 'health', 'conductores', 'uploads', 'css', 'js', 'img']);

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const digits = (v) => String(v || '').replace(/\D/g, '');
const validSlug = (s) => /^[a-z0-9-]{2,30}$/.test(s) && !RESERVED.has(s);
const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const validTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const validPhone = (d) => d.length >= 10 && d.length <= 15;

module.exports = { STATUSES, str, digits, validSlug, validDate, validTime, validPhone };
