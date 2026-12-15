// Restaura un respaldo .sql (creado con npm run db:respaldar) en la base MySQL de .env.
// ⚠ Reemplaza TODAS las tablas de Dominican Ride. Apaga el servidor antes de restaurar.
//
//   npm run db:restaurar -- database/respaldos/dominican_ride_<fecha>.sql
//   Agrega --forzar si la base ya tiene datos: primero se guarda un respaldo de lo actual.
const path = require('path');
const fs = require('fs');
const { flags, positional, stamp, fail, target, connError, dump, readDump } = require('./comun');
const db = require('../../src/db');

if (!positional[0]) fail('Indica el archivo del respaldo. Ej.: npm run db:restaurar -- database/respaldos/dominican_ride_2026-12-15_120000.sql');
const file = path.resolve(positional[0]);
if (!fs.existsSync(file)) fail(`No encuentro ${file}`);
let statements;
try {
  statements = readDump(file);
} catch (e) {
  statements = null;
}
if (!statements || !statements.some((s) => s.startsWith('CREATE TABLE `drivers`'))) {
  fail('Ese archivo no es un respaldo de Dominican Ride (npm run db:respaldar). No se restauró nada.');
}

(async () => {
  try {
    await db.get('SELECT 1');
  } catch (e) {
    fail(connError(e));
  }
  const exists = await db.get("SELECT 1 x FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'drivers'");
  const { n } = exists ? await db.get('SELECT COUNT(*) n FROM drivers') : { n: 0 };
  if (n) {
    if (!flags.has('--forzar')) fail(`${target()} ya tiene ${n} conductor(es).\n  Agrega --forzar para reemplazarla (antes se guarda un respaldo de lo actual).`);
    const saved = path.join(__dirname, '..', 'respaldos', `dominican_ride_antes-de-restaurar_${stamp()}.sql`);
    await dump(db, saved);
    console.log('  Lo actual se guardó en:', saved);
  }
  // Todo en la misma conexión: SET FOREIGN_KEY_CHECKS solo vale para la conexión que lo ejecuta.
  const conn = await db.pool.getConnection();
  try {
    for (const sql of statements) await conn.query(sql);
  } finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    conn.release();
  }
  const { d } = await db.get('SELECT COUNT(*) d FROM drivers');
  await db.close();
  console.log(`✔ Restaurado en ${target()} (${d} conductor(es)).`);
  console.log('  Ya puedes encender el servidor. Revisa con: npm run db:verificar');
})().catch((e) => fail('No se pudo restaurar: ' + e.message));
