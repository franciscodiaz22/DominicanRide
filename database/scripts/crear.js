// Crea las tablas y los conductores iniciales en la base MySQL configurada en .env.
//
//   npm run db:crear
//
// No borra nada: si las tablas ya existen las deja como están, y solo crea los conductores
// iniciales si no hay ninguno. Muestra sus contraseñas temporales UNA sola vez.
// Con INITIAL_ADMIN_PASSWORD fijas la del administrador.
// (En Hostinger no hace falta: el servidor hace esto mismo al arrancar.)
const { fail, target, connError } = require('./comun');
const db = require('../../src/db');
const { seedIfEmpty } = require('../../src/seed');

(async () => {
  try {
    await db.init();
  } catch (e) {
    fail(connError(e));
  }
  const { n } = await db.get('SELECT COUNT(*) n FROM drivers');
  if (n) console.log(`· La base ya tenía ${n} conductor(es): no se agregaron los iniciales.`);
  else await seedIfEmpty();
  console.log('✔ Tablas listas en', target());
  await db.close();
})().catch((e) => fail(e.message));
