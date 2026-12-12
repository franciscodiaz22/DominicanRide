// Utilidades compartidas por los scripts de database/.
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..', '..');
// Misma ruta por defecto que usa el servidor (src/db.js).
const defaultDb = () => process.env.DB_PATH || path.join(ROOT, 'data', 'dominican.db');

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const positional = args.filter((a) => !a.startsWith('--'));

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function removeDbFiles(file) {
  for (const f of [file, file + '-wal', file + '-shm']) fs.rmSync(f, { force: true });
}
function fail(msg) {
  console.error('\n✖ ' + msg + '\n');
  process.exit(1);
}

module.exports = { ROOT, defaultDb, flags, positional, stamp, removeDbFiles, fail };
