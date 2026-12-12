// Restaura un respaldo (dominican.db + uploads/) en la carpeta de datos.
// ⚠ Apaga el servidor antes de restaurar.
//
//   npm run db:restaurar -- database/respaldos/<fecha>                 → en data/ (o la carpeta de DB_PATH)
//   npm run db:restaurar -- database/respaldos/<fecha> /data/dominican.db
//   Agrega --forzar si ya hay una base ahí: la actual se guarda primero como dominican.antes-<fecha>.db
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { defaultDb, flags, positional, stamp, removeDbFiles, fail } = require('./comun');

if (!positional[0]) fail('Indica la carpeta del respaldo. Ej.: npm run db:restaurar -- database/respaldos/2026-12-12_120000');
const from = path.resolve(positional[0]);
const fromDb = fs.statSync(from, { throwIfNoEntry: false })?.isDirectory() ? path.join(from, 'dominican.db') : from;
if (!fs.existsSync(fromDb)) fail(`No encuentro ${fromDb}`);

let ok = false;
try {
  const check = new Database(fromDb, { readonly: true, fileMustExist: true });
  ok = check.pragma('integrity_check', { simple: true }) === 'ok' && !!check.prepare("SELECT 1 FROM sqlite_master WHERE name = 'drivers'").get();
  check.close();
} catch (e) {
  ok = false;
}
if (!ok) fail('Ese archivo no es una base de Dominican Ride válida o está dañado. No se restauró nada.');

const dest = path.resolve(positional[1] || defaultDb());
if (fs.existsSync(dest)) {
  if (!flags.has('--forzar')) fail(`Ya hay una base en ${dest}\n  Agrega --forzar para reemplazarla (la actual se guarda antes como copia).`);
  const saved = dest.replace(/\.db$/, '') + `.antes-${stamp()}.db`;
  const cur = new Database(dest, { fileMustExist: true });
  cur.pragma('wal_checkpoint(TRUNCATE)');
  cur.close();
  fs.copyFileSync(dest, saved);
  removeDbFiles(dest);
  console.log('  Base anterior guardada como:', saved);
}
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(fromDb, dest);

const fromUploads = path.join(path.dirname(fromDb), 'uploads');
if (fs.existsSync(fromUploads)) fs.cpSync(fromUploads, path.join(path.dirname(dest), 'uploads'), { recursive: true });
console.log('✔ Restaurado en:', dest);
console.log('  Ya puedes encender el servidor.');
