// Utilidades compartidas por los scripts de database/.
// Se conectan a la base MySQL que indique .env (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME) o DATABASE_URL.
require('../../src/config');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
// Orden de las tablas: primero las que no dependen de otras (para insertar) — al revés para borrar.
const TABLES = ['drivers', 'reservations', 'visits', 'visit_events', 'invites', 'settings', 'files'];
const MARK = '-- Dominican Ride · respaldo MySQL';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const positional = args.filter((a) => !a.startsWith('--'));

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function fail(msg) {
  console.error('\n✖ ' + msg + '\n');
  process.exit(1);
}
// A qué base se conecta (sin mostrar la contraseña).
function target() {
  if (process.env.DATABASE_URL) {
    try {
      const u = new URL(process.env.DATABASE_URL);
      return `${u.username}@${u.hostname}:${u.port || 3306}/${u.pathname.slice(1)}`;
    } catch {
      return 'DATABASE_URL';
    }
  }
  return `${process.env.DB_USER}@${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME}`;
}
// Mensaje claro cuando no se puede conectar.
function connError(e) {
  const hints = {
    ECONNREFUSED: 'MySQL no está encendido o el puerto no es el correcto (en tu Mac: brew services start mysql).',
    ER_ACCESS_DENIED_ERROR: 'Usuario o contraseña incorrectos (revisa DB_USER y DB_PASSWORD en .env).',
    ER_BAD_DB_ERROR: 'La base de datos no existe (revisa DB_NAME o créala primero).',
    ER_DBACCESS_DENIED_ERROR: 'El usuario no tiene permiso sobre esa base de datos.',
  };
  return `No se pudo conectar a ${target()}\n  ${hints[e.code] || e.message}`;
}

/* ---------- Respaldo: escribe un .sql que se puede importar en phpMyAdmin ---------- */
async function dump(db, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const out = fs.createWriteStream(file);
  const w = (s) => new Promise((ok) => (out.write(s) ? ok() : out.once('drain', ok)));
  const counts = {};
  await w(`${MARK}\n-- Creado: ${new Date().toISOString()} · Base: ${target()}\n`);
  await w('-- Para restaurar: npm run db:restaurar -- <este archivo>, o impórtalo en phpMyAdmin.\n');
  await w('-- ⚠ Al importarlo se REEMPLAZAN todas las tablas de Dominican Ride de la base elegida.\n\n');
  await w("SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET FOREIGN_KEY_CHECKS = 0;\n\n");
  for (const t of [...TABLES].reverse()) await w(`DROP TABLE IF EXISTS \`${t}\`;\n`);
  for (const t of TABLES) {
    const row = await db.get(`SHOW CREATE TABLE \`${t}\``);
    await w(`\n${row['Create Table']};\n`);
  }
  for (const t of TABLES) {
    const rows = await db.all(`SELECT * FROM \`${t}\``);
    counts[t] = rows.length;
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]);
    const size = t === 'files' ? 1 : 200; // las fotos van de una en una (filas grandes)
    await w(`\n-- ${t}: ${rows.length} fila(s)\n`);
    for (let i = 0; i < rows.length; i += size) {
      const values = rows.slice(i, i + size).map((r) => cols.map((c) => r[c]));
      await w(db.pool.format('INSERT INTO ?? (??) VALUES ?', [t, cols, values]) + ';\n');
    }
  }
  await w('\nSET FOREIGN_KEY_CHECKS = 1;\n');
  await new Promise((ok, ko) => out.end((e) => (e ? ko(e) : ok())));
  return counts;
}

// Lee un .sql creado por dump() y lo separa en instrucciones.
// En esos archivos los saltos de línea dentro de los datos van escapados (\n), así que ";" + salto de línea real
// siempre cierra una instrucción.
function readDump(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.startsWith(MARK)) return null;
  return text
    .split(/;\r?\n/)
    .map((s) => s.split('\n').filter((l) => !l.startsWith('--')).join('\n').trim())
    .filter(Boolean);
}

module.exports = { ROOT, TABLES, MARK, flags, positional, stamp, fail, target, connError, dump, readDump };
