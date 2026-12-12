// Crea una base de datos NUEVA, lista para subir a un hosting.
//
//   npm run db:crear                          → database/salida/dominican.db
//   npm run db:crear -- ruta/al/archivo.db    → en la ruta que indiques
//   npm run db:crear -- --forzar              → reemplaza el archivo si ya existe
//
// Crea todas las tablas y los conductores iniciales de src/seed.js, y muestra sus
// contraseñas temporales UNA sola vez. Con INITIAL_ADMIN_PASSWORD fijas la del administrador.
// El archivo queda en un solo .db (sin -wal/-shm) para que sea fácil de subir.
const path = require('path');
const fs = require('fs');
const { flags, positional, removeDbFiles, fail } = require('./comun');

const dest = path.resolve(positional[0] || path.join(__dirname, '..', 'salida', 'dominican.db'));
if (fs.existsSync(dest)) {
  if (!flags.has('--forzar')) fail(`Ya existe ${dest}\n  Para reemplazarla agrega --forzar (se BORRA la anterior).`);
  removeDbFiles(dest);
}

process.env.DB_PATH = dest; // src/db.js usa esta ruta
const db = require('../../src/db');
const { seedIfEmpty } = require('../../src/seed');
seedIfEmpty();

db.pragma('wal_checkpoint(TRUNCATE)');
db.pragma('journal_mode = DELETE');
db.close();

console.log('✔ Base de datos creada en:', dest);
console.log('  Súbela a tu hosting en la ruta de DB_PATH (ver database/README.md).');
