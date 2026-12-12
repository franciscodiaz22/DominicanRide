-- =====================================================================
-- Dominican Ride — Esquema de la base de datos (SQLite)  ·  v0.1.0
-- =====================================================================
-- Referencia y creación manual. El servidor crea y actualiza estas tablas
-- por sí solo al arrancar (src/db.js), así que normalmente NO hace falta usar
-- este archivo. Úsalo si quieres crear la base a mano con la herramienta sqlite3:
--
--     sqlite3 dominican.db < database/schema.sql
--
-- La base queda vacía: al primer arranque el servidor crea los conductores
-- iniciales y muestra sus contraseñas temporales en la consola (src/seed.js).
-- Si cambias src/db.js, actualiza también este archivo.
-- =====================================================================

PRAGMA foreign_keys = ON;

-- Conductores y administradores ---------------------------------------
CREATE TABLE IF NOT EXISTS drivers (
  id            INTEGER PRIMARY KEY,
  slug          TEXT UNIQUE NOT NULL,          -- código del QR: tudominio.com/<slug>
  name          TEXT NOT NULL,                 -- nombre corto
  full_name     TEXT NOT NULL,
  phone         TEXT NOT NULL,                 -- WhatsApp con código de país, solo dígitos
  password_hash TEXT NOT NULL,                 -- bcrypt
  is_admin      INTEGER NOT NULL DEFAULT 0,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  photo         TEXT,                          -- archivo en uploads/ (foto del conductor)
  car_photo     TEXT,                          -- archivo en uploads/ (foto del vehículo)
  vehicle_make  TEXT,
  vehicle_model TEXT,
  vehicle_color TEXT,
  vehicle_seats INTEGER,
  bio           TEXT,                          -- descripción para la página Conductores
  show_public   INTEGER NOT NULL DEFAULT 1,    -- aparece en /conductores
  archived_at   TEXT,                          -- "eliminado" (archivado), conserva historial
  qr_file       TEXT,                          -- imagen PNG del QR en uploads/
  qr_target     TEXT                           -- dirección que abre ese QR
);

-- Reservas -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
  id            INTEGER PRIMARY KEY,
  driver_id     INTEGER NOT NULL REFERENCES drivers(id),
  client_name   TEXT NOT NULL,
  client_phone  TEXT NOT NULL,
  service       TEXT,
  pickup_date   TEXT NOT NULL,                 -- AAAA-MM-DD
  pickup_time   TEXT NOT NULL,                 -- HH:MM
  pickup        TEXT NOT NULL,
  dropoff       TEXT NOT NULL,
  passengers    TEXT,
  flight        TEXT,
  comments      TEXT,
  status        TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | confirmada | completada | cancelada
  driver_notes  TEXT,                          -- notas privadas del conductor
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  source        TEXT NOT NULL DEFAULT 'web'    -- qr | conductores | web
);
CREATE INDEX IF NOT EXISTS idx_res_driver ON reservations(driver_id, status, pickup_date);

-- Visitas por QR (sin datos personales) --------------------------------
CREATE TABLE IF NOT EXISTS visits (
  id         INTEGER PRIMARY KEY,
  driver_id  INTEGER NOT NULL REFERENCES drivers(id),
  vid        TEXT NOT NULL,                    -- identificador aleatorio del navegador
  source     TEXT NOT NULL,                    -- qr | enlace | guardado | selector | conductores
  device     TEXT,
  browser    TEXT,
  ip_hash    TEXT,                             -- hash diario, nunca la IP
  referrer   TEXT,
  is_return  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_visits_driver ON visits(driver_id, created_at);
CREATE INDEX IF NOT EXISTS idx_visits_vid ON visits(vid);

CREATE TABLE IF NOT EXISTS visit_events (
  id         INTEGER PRIMARY KEY,
  visit_id   INTEGER NOT NULL REFERENCES visits(id),
  type       TEXT NOT NULL,                    -- whatsapp | reserva
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(visit_id, type)
);

-- Invitaciones de un solo uso para registrar conductores ---------------
CREATE TABLE IF NOT EXISTS invites (
  id         INTEGER PRIMARY KEY,
  code       TEXT UNIQUE NOT NULL,
  note       TEXT,
  created_by INTEGER NOT NULL REFERENCES drivers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  used_by    INTEGER REFERENCES drivers(id),
  used_at    TEXT
);

-- Ajustes editables desde el panel (ej. admin_whatsapp, admin_name) -----
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
