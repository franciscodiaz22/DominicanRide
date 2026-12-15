// Revisa la base MySQL sin modificarla: conexión, tablas, cantidades, fotos y conductores.
//
//   npm run db:verificar
const { TABLES, fail, target, connError } = require('./comun');
const db = require('../../src/db');

(async () => {
  let info;
  try {
    info = await db.get('SELECT VERSION() v, DATABASE() d');
  } catch (e) {
    fail(connError(e));
  }
  console.log('\nConexión: ✔', target());
  console.log('Servidor:', info.v);

  const have = new Map(
    (await db.all('SELECT TABLE_NAME t, ENGINE e FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()')).map((r) => [r.t, r.e])
  );
  let missing = 0;
  console.log('\nTablas:');
  for (const t of TABLES) {
    if (!have.has(t)) {
      missing++;
      console.log(`  · ${t.padEnd(13)} falta (el servidor o npm run db:crear la crean)`);
      continue;
    }
    const { n } = await db.get(`SELECT COUNT(*) n FROM \`${t}\``);
    console.log(`  ✔ ${t.padEnd(13)} ${n} fila(s)${have.get(t) !== 'InnoDB' ? '  ⚠ motor ' + have.get(t) + ' (debería ser InnoDB)' : ''}`);
  }
  if (have.has('files')) {
    const f = await db.get('SELECT COUNT(*) n, COALESCE(SUM(size), 0) s FROM files');
    console.log(`\nFotos y QR: ${f.n} archivo(s), ${(f.s / 1024 / 1024).toFixed(2)} MB dentro de MySQL`);
  }
  if (have.has('drivers')) {
    const rows = await db.all(
      `SELECT d.slug, d.full_name, d.is_admin, d.active, d.archived_at, d.qr_file, d.photo, d.car_photo,
              (SELECT COUNT(*) FROM files f WHERE f.name IN (d.qr_file, d.photo, d.car_photo)) found
         FROM drivers d ORDER BY d.id`
    );
    console.log('\nConductores:');
    console.table(rows.map((r) => {
      const want = [r.qr_file, r.photo, r.car_photo].filter(Boolean).length;
      return {
        codigo: r.slug,
        nombre: r.full_name,
        admin: r.is_admin ? 'sí' : '',
        estado: r.archived_at ? 'eliminado' : r.active ? 'activo' : 'inactivo',
        qr: r.qr_file ? 'sí' : '',
        fotos: [r.photo && 'conductor', r.car_photo && 'vehículo'].filter(Boolean).join(' + '),
        archivos: want === r.found ? (want ? '✔' : '') : `✖ faltan ${want - r.found}`,
      };
    }));
  }
  await db.close();
  if (missing) process.exitCode = 1;
})().catch((e) => fail(e.message));
