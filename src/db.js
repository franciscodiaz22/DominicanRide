const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const file = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'dominican.db');
fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new Database(file);
db.dir = path.dirname(file); // carpeta de datos: aquí viven también las fotos (uploads/)
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS drivers (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY,
  driver_id INTEGER NOT NULL REFERENCES drivers(id),
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  service TEXT,
  pickup_date TEXT NOT NULL,
  pickup_time TEXT NOT NULL,
  pickup TEXT NOT NULL,
  dropoff TEXT NOT NULL,
  passengers TEXT,
  flight TEXT,
  comments TEXT,
  status TEXT NOT NULL DEFAULT 'pendiente',
  driver_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_res_driver ON reservations(driver_id, status, pickup_date);
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY,
  driver_id INTEGER NOT NULL REFERENCES drivers(id),
  vid TEXT NOT NULL,
  source TEXT NOT NULL,
  device TEXT,
  browser TEXT,
  ip_hash TEXT,
  referrer TEXT,
  is_return INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_visits_driver ON visits(driver_id, created_at);
CREATE INDEX IF NOT EXISTS idx_visits_vid ON visits(vid);
CREATE TABLE IF NOT EXISTS visit_events (
  id INTEGER PRIMARY KEY,
  visit_id INTEGER NOT NULL REFERENCES visits(id),
  type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(visit_id, type)
);
CREATE TABLE IF NOT EXISTS invites (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  note TEXT,
  created_by INTEGER NOT NULL REFERENCES drivers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  used_by INTEGER REFERENCES drivers(id),
  used_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

/* ---------- Migraciones ----------
   Añaden columnas a bases de datos ya existentes sin perder datos.
   Solo se agregan columnas nuevas; nunca se borra ni renombra nada. */
function addColumns(table, cols) {
  const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [name, def] of cols) if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
}
addColumns('drivers', [
  ['photo', 'TEXT'], // archivo de la foto del conductor (en uploads/)
  ['car_photo', 'TEXT'], // archivo de la foto del vehículo
  ['vehicle_make', 'TEXT'],
  ['vehicle_model', 'TEXT'],
  ['vehicle_color', 'TEXT'],
  ['vehicle_seats', 'INTEGER'],
  ['bio', 'TEXT'], // descripción corta para la página pública
  ['show_public', 'INTEGER NOT NULL DEFAULT 1'], // aparece en /conductores
  ['archived_at', 'TEXT'], // conductor "eliminado" (archivado): se conserva su historial
  ['qr_file', 'TEXT'], // imagen PNG de su QR (en uploads/)
  ['qr_target', 'TEXT'], // dirección que abre ese QR (ej. https://dominicanride.com/edwin)
]);
addColumns('reservations', [
  ['source', "TEXT NOT NULL DEFAULT 'web'"], // qr | conductores | web
]);

module.exports = db;
