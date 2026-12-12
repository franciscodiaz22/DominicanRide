const db = require('./db');

// Ajustes editables desde el panel de administrador.
const DEFAULTS = {
  admin_whatsapp: '18496581696', // WhatsApp general (recibe las reservas de la página Conductores)
  admin_name: 'Jael',
};

function get(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : DEFAULTS[key];
}
function set(key, value) {
  if (!(key in DEFAULTS)) throw new Error('Ajuste desconocido: ' + key);
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}
function all() {
  return Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, get(k)]));
}

module.exports = { get, set, all, DEFAULTS };
