require('./config');
const db = require('./db');
const app = require('./app');
const { seedIfEmpty } = require('./seed');

(async () => {
  await db.init(); // crea las tablas de database/schema.sql si no existen
  await seedIfEmpty();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Dominican Ride escuchando en el puerto ${port}`));
})().catch((e) => {
  console.error('\nNo se pudo arrancar: ' + (e.code === 'ECONNREFUSED' ? 'MySQL no responde en ' + (process.env.DB_HOST || '127.0.0.1') : e.message));
  console.error('Revisa DB_HOST, DB_USER, DB_PASSWORD y DB_NAME (en local: archivo .env; en Hostinger: variables del panel).\n');
  process.exit(1);
});
