// Copia de seguridad de la base de datos + fotos y QR (carpeta uploads/).
// Se puede hacer con el servidor encendido: usa la copia en caliente de SQLite.
//
//   npm run db:respaldar                        → database/respaldos/<fecha>/
//   npm run db:respaldar -- ruta/al/archivo.db  → respalda esa base
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const { defaultDb, positional, stamp, fail } = require('./comun');

const src = path.resolve(positional[0] || defaultDb());
if (!fs.existsSync(src)) fail(`No existe ${src}`);
const out = path.join(__dirname, '..', 'respaldos', stamp());
fs.mkdirSync(out, { recursive: true });

(async () => {
  const db = new Database(src, { readonly: true, fileMustExist: true });
  await db.backup(path.join(out, 'dominican.db'));
  db.close();
  const uploads = path.join(path.dirname(src), 'uploads');
  let n = 0;
  if (fs.existsSync(uploads)) {
    fs.cpSync(uploads, path.join(out, 'uploads'), { recursive: true });
    n = fs.readdirSync(uploads).length;
  }
  console.log('✔ Respaldo creado en:', out);
  console.log(`  dominican.db + ${n} archivo(s) de fotos/QR`);
  console.log('  Guárdalo fuera del servidor (tu computadora, Google Drive, etc.). No se sube a git.');
})().catch((e) => fail('No se pudo respaldar: ' + e.message));
