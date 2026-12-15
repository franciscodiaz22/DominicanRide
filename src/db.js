// Conexión a MySQL (Hostinger) con un pool de conexiones.
// Las tablas están definidas en database/schema.sql y se crean solas al arrancar (init()).
//
// Variables: DB_HOST (en Hostinger: 127.0.0.1), DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
//            o una sola DATABASE_URL=mysql://usuario:clave@127.0.0.1:3306/base
require('./config');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const common = {
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL || 5), // los planes Web limitan procesos: pocas conexiones bastan
  charset: 'utf8mb4',
  timezone: 'Z',
  dateStrings: true, // fechas como texto 'AAAA-MM-DD HH:MM:SS' (UTC), igual que antes
  decimalNumbers: true, // SUM() devuelve números, no texto
  supportBigNumbers: true,
};
const pool = process.env.DATABASE_URL
  ? mysql.createPool({ uri: process.env.DATABASE_URL, ...common })
  : mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1', // en Hostinger debe ser 127.0.0.1 (no "localhost")
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ...common,
    });

// Todas las fechas en UTC, sin depender de la zona horaria del servidor de Hostinger.
pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));

/* ---------- Ayudas para consultar ----------
   all(sql, params) → lista de filas · get(...) → primera fila o undefined
   run(...) → { insertId, affectedRows } · tx(async (t) => {...}) → transacción con t.all/t.get/t.run */
function helpers(conn) {
  return {
    all: async (sql, params = []) => (await conn.query(sql, params))[0],
    get: async (sql, params = []) => (await conn.query(sql, params))[0][0],
    run: async (sql, params = []) => {
      const [r] = await conn.query(sql, params);
      return { insertId: r.insertId, affectedRows: r.affectedRows };
    },
  };
}
const db = helpers(pool);
db.pool = pool;
db.tx = async (fn) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(helpers(conn));
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
};

/* ---------- Creación de tablas y migraciones ---------- */
const SCHEMA = path.join(__dirname, '..', 'database', 'schema.sql');
function schemaStatements() {
  return fs
    .readFileSync(SCHEMA, 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}
// Agrega columnas nuevas a tablas que ya existen, sin perder datos. Ejemplo para el futuro:
//   await addColumns('drivers', [['instagram', 'VARCHAR(60) NULL']]);
async function addColumns(table, cols) {
  const have = new Set(
    (await db.all('SELECT COLUMN_NAME c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [table])).map((r) => r.c)
  );
  for (const [name, def] of cols) if (!have.has(name)) await db.run(`ALTER TABLE \`${table}\` ADD COLUMN \`${name}\` ${def}`);
}
let ready = null;
db.init = () => {
  if (!ready) {
    ready = (async () => {
      for (const sql of schemaStatements()) await pool.query(sql);
      // Aquí irán las migraciones futuras (addColumns).
    })();
  }
  return ready;
};
db.addColumns = addColumns;
db.close = () => pool.end();

module.exports = db;
