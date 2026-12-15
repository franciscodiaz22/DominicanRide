-- =====================================================================
-- Dominican Ride — Esquema de la base de datos (MySQL / MariaDB)  ·  v0.2.0
-- =====================================================================
-- Esta es la ÚNICA definición de las tablas: el servidor la ejecuta al arrancar
-- (src/db.js), así que en Hostinger las tablas se crean solas.
-- También puedes pegarla en phpMyAdmin → pestaña SQL para crearlas a mano.
--
-- Reglas para editar este archivo:
--   · Cada sentencia termina en ";" al final de la línea.
--   · Solo CREATE TABLE IF NOT EXISTS (se ejecuta en cada arranque sin borrar nada).
--   · Columnas nuevas en tablas que ya existen: agrégalas también en addColumns() de src/db.js.
--   · Todas las fechas se guardan en UTC (el servidor fija time_zone = '+00:00').
-- =====================================================================

-- Conductores y administradores ---------------------------------------
CREATE TABLE IF NOT EXISTS drivers (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug          VARCHAR(30)  NOT NULL UNIQUE,        -- código del QR: tudominio.com/<slug>
  name          VARCHAR(40)  NOT NULL,               -- nombre corto
  full_name     VARCHAR(80)  NOT NULL,
  phone         VARCHAR(15)  NOT NULL,               -- WhatsApp con código de país, solo dígitos
  password_hash VARCHAR(100) NOT NULL,               -- bcrypt
  is_admin      TINYINT(1)   NOT NULL DEFAULT 0,
  active        TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  photo         VARCHAR(100) NULL,                   -- nombre en la tabla files (foto del conductor)
  car_photo     VARCHAR(100) NULL,                   -- nombre en la tabla files (foto del vehículo)
  vehicle_make  VARCHAR(40)  NULL,
  vehicle_model VARCHAR(40)  NULL,
  vehicle_color VARCHAR(30)  NULL,
  vehicle_seats SMALLINT     NULL,
  bio           VARCHAR(300) NULL,                   -- descripción para la página Conductores
  show_public   TINYINT(1)   NOT NULL DEFAULT 1,     -- aparece en /conductores
  archived_at   DATETIME     NULL,                   -- "eliminado" (archivado), conserva historial
  qr_file       VARCHAR(100) NULL,                   -- imagen PNG del QR (tabla files)
  qr_target     VARCHAR(200) NULL                    -- dirección que abre ese QR
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reservas -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id     INT UNSIGNED NOT NULL,
  client_name   VARCHAR(80)  NOT NULL,
  client_phone  VARCHAR(30)  NOT NULL,
  service       VARCHAR(60)  NULL,
  pickup_date   VARCHAR(10)  NOT NULL,               -- AAAA-MM-DD
  pickup_time   VARCHAR(5)   NOT NULL,               -- HH:MM
  pickup        VARCHAR(200) NOT NULL,
  dropoff       VARCHAR(200) NOT NULL,
  passengers    VARCHAR(10)  NULL,
  flight        VARCHAR(30)  NULL,
  comments      VARCHAR(500) NULL,
  status        VARCHAR(12)  NOT NULL DEFAULT 'pendiente', -- pendiente | confirmada | completada | cancelada
  driver_notes  VARCHAR(600) NULL,                   -- notas privadas del conductor
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source        VARCHAR(12)  NOT NULL DEFAULT 'web', -- qr | conductores | web
  KEY idx_res_driver (driver_id, status, pickup_date),
  CONSTRAINT fk_res_driver FOREIGN KEY (driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Visitas por QR (sin datos personales) --------------------------------
CREATE TABLE IF NOT EXISTS visits (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id  INT UNSIGNED NOT NULL,
  vid        VARCHAR(64)  NOT NULL,                  -- identificador aleatorio del navegador
  source     VARCHAR(12)  NOT NULL,                  -- qr | enlace | guardado | selector | conductores
  device     VARCHAR(20)  NULL,
  browser    VARCHAR(20)  NULL,
  ip_hash    VARCHAR(16)  NULL,                      -- hash diario, nunca la IP
  referrer   VARCHAR(100) NULL,
  is_return  TINYINT(1)   NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_visits_driver (driver_id, created_at),
  KEY idx_visits_vid (vid),
  CONSTRAINT fk_visits_driver FOREIGN KEY (driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visit_events (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  visit_id   INT UNSIGNED NOT NULL,
  type       VARCHAR(12)  NOT NULL,                  -- whatsapp | reserva
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_visit_type (visit_id, type),
  CONSTRAINT fk_events_visit FOREIGN KEY (visit_id) REFERENCES visits(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Invitaciones de un solo uso para registrar conductores ---------------
CREATE TABLE IF NOT EXISTS invites (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(30)  NOT NULL UNIQUE,
  note       VARCHAR(80)  NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME     NOT NULL,
  used_by    INT UNSIGNED NULL,
  used_at    DATETIME     NULL,
  CONSTRAINT fk_inv_creator FOREIGN KEY (created_by) REFERENCES drivers(id),
  CONSTRAINT fk_inv_user FOREIGN KEY (used_by) REFERENCES drivers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ajustes editables desde el panel (admin_whatsapp, admin_name) ---------
CREATE TABLE IF NOT EXISTS settings (
  `key`   VARCHAR(40)  NOT NULL PRIMARY KEY,
  `value` VARCHAR(200) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Archivos: fotos de conductores y vehículos e imágenes QR --------------
-- Se guardan dentro de la base para que no se pierdan al redesplegar en Hostinger.
-- Se sirven en /uploads/<name>.
CREATE TABLE IF NOT EXISTS files (
  name       VARCHAR(100) NOT NULL PRIMARY KEY,
  mime       VARCHAR(30)  NOT NULL,                  -- image/jpeg | image/png | image/webp
  size       INT UNSIGNED NOT NULL,
  data       MEDIUMBLOB   NOT NULL,                  -- hasta 16 MB (las fotos se limitan a 3 MB)
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
