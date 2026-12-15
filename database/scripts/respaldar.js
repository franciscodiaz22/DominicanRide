// Copia de seguridad COMPLETA de la base MySQL (tablas + fotos + QR) en un solo archivo .sql.
// Se puede hacer con el servidor encendido.
//
//   npm run db:respaldar                     → database/respaldos/dominican_ride_<fecha>.sql
//   npm run db:respaldar -- ruta/archivo.sql → en la ruta que indiques
//
// Ese archivo se puede importar en phpMyAdmin (Hostinger) o con npm run db:restaurar.
const path = require('path');
const fs = require('fs');
const { positional, stamp, fail, connError, dump } = require('./comun');
const db = require('../../src/db');

const file = path.resolve(positional[0] || path.join(__dirname, '..', 'respaldos', `dominican_ride_${stamp()}.sql`));

(async () => {
  try {
    await db.get('SELECT 1');
  } catch (e) {
    fail(connError(e));
  }
  const counts = await dump(db, file);
  await db.close();
  console.log('✔ Respaldo creado en:', file);
  console.log('  ' + Object.entries(counts).map(([t, n]) => `${t}: ${n}`).join(' · '));
  console.log(`  Tamaño: ${(fs.statSync(file).size / 1024 / 1024).toFixed(2)} MB`);
  console.log('  Guárdalo fuera del servidor. Tiene datos personales: no lo compartas ni lo subas a git.');
})().catch((e) => fail('No se pudo respaldar: ' + e.message));
