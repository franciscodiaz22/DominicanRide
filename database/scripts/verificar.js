// Revisa una base de datos sin modificarla: integridad, tablas, cantidades y conductores.
//
//   npm run db:verificar                       → la base que usa el servidor (DB_PATH o data/dominican.db)
//   npm run db:verificar -- ruta/al/archivo.db
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { defaultDb, positional, fail } = require('./comun');

const file = path.resolve(positional[0] || defaultDb());
if (!fs.existsSync(file)) fail(`No existe ${file}`);
let db, integrity;
try {
  db = new Database(file, { readonly: true, fileMustExist: true });
  integrity = db.pragma('integrity_check', { simple: true });
} catch (e) {
  fail(`${file} no es una base de datos SQLite válida (${e.code || e.message}).`);
}
console.log('\nArchivo:   ', file);
console.log('Tamaño:    ', (fs.statSync(file).size / 1024).toFixed(1) + ' KB');
console.log('Integridad:', integrity === 'ok' ? '✔ ok' : '✖ ' + integrity);

const EXPECTED = ['drivers', 'reservations', 'visits', 'visit_events', 'invites', 'settings'];
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((t) => t.name);
console.log('\nTablas:');
for (const t of EXPECTED) {
  console.log('  ' + (tables.includes(t) ? `✔ ${t.padEnd(14)} ${db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n} filas` : `· ${t.padEnd(14)} falta (el servidor la crea al arrancar)`));
}

const cols = tables.includes('drivers') ? db.prepare('PRAGMA table_info(drivers)').all().map((c) => c.name) : [];
const missing = ['photo', 'car_photo', 'show_public', 'archived_at', 'qr_file', 'qr_target'].filter((c) => !cols.includes(c));
if (cols.length && missing.length) console.log('\n· Columnas nuevas pendientes en drivers:', missing.join(', '), '→ el servidor las agrega al arrancar.');

if (tables.includes('drivers')) {
  const has = (c) => cols.includes(c);
  const rows = db.prepare(
    `SELECT slug, full_name, is_admin, active${has('archived_at') ? ', archived_at' : ''}${has('qr_file') ? ', qr_file' : ''}${has('photo') ? ', photo' : ''} FROM drivers ORDER BY id`
  ).all();
  console.log('\nConductores:');
  console.table(rows.map((r) => ({
    codigo: r.slug,
    nombre: r.full_name,
    admin: r.is_admin ? 'sí' : '',
    estado: r.archived_at ? 'eliminado' : r.active ? 'activo' : 'inactivo',
    qr: r.qr_file ? 'sí' : '',
    foto: r.photo ? 'sí' : '',
  })));
}
const uploads = path.join(path.dirname(file), 'uploads');
console.log('Fotos y QR:', fs.existsSync(uploads) ? `${fs.readdirSync(uploads).length} archivo(s) en ${uploads}` : 'no hay carpeta uploads/ junto a la base');
db.close();
if (integrity !== 'ok') process.exit(1);
