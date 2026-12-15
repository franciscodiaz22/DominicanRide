const db = require('./db');

// Ajustes editables desde el panel de administrador.
const DEFAULTS = {
  admin_whatsapp: '18496581696', // WhatsApp general (recibe las reservas de la página Conductores)
  admin_name: 'Jael',
};

async function get(key) {
  const row = await db.get('SELECT `value` FROM settings WHERE `key` = ?', [key]);
  return row ? row.value : DEFAULTS[key];
}
async function set(key, value) {
  if (!(key in DEFAULTS)) throw new Error('Ajuste desconocido: ' + key);
  await db.run('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)', [key, String(value)]);
}
async function all() {
  const rows = await db.all('SELECT `key`, `value` FROM settings');
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, k in saved ? saved[k] : DEFAULTS[k]]));
}

module.exports = { get, set, all, DEFAULTS };
