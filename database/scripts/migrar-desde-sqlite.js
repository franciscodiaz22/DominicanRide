// Copia los datos de la versión anterior (SQLite: data/dominican.db + data/uploads/) a MySQL.
// Se usa UNA vez, en tu computadora. Conserva los ids, las contraseñas y las fechas.
//
//   npm run db:migrar                         → lee data/dominican.db
//   npm run db:migrar -- ruta/dominican.db    → lee otra base (su carpeta uploads/ va al lado)
//   Agrega --forzar si la base MySQL ya tiene datos: primero se guarda un respaldo y luego se reemplazan.
//
// Después: npm run db:respaldar → importa ese .sql en phpMyAdmin de Hostinger.
const path = require('path');
const fs = require('fs');
const { ROOT, TABLES, flags, positional, stamp, fail, target, connError, dump } = require('./comun');
const db = require('../../src/db');
const { detect, MAX_BYTES } = require('../../src/uploads');

let Database;
try {
  Database = require('better-sqlite3');
} catch {
  fail('Falta better-sqlite3 (solo se usa para migrar). Ejecuta: npm install');
}
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const NAME_RE = /^[a-z0-9-]+\.(jpg|png|webp)$/;
const DATA_TABLES = TABLES.filter((t) => t !== 'files');

const src = path.resolve(positional[0] || path.join(ROOT, 'data', 'dominican.db'));
if (!fs.existsSync(src)) fail(`No existe ${src}`);
let lite;
try {
  lite = new Database(src, { readonly: true, fileMustExist: true });
  if (lite.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('dañada');
} catch (e) {
  fail(`${src} no es una base SQLite válida (${e.message}).`);
}
const liteTables = new Set(lite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name));
if (!liteTables.has('drivers')) fail(`${src} no es una base de Dominican Ride (no tiene la tabla drivers).`);

// Fechas: SQLite guardaba 'AAAA-MM-DD HH:MM:SS' (UTC); por si alguna viene en formato ISO.
const fixDate = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) ? v.replace('T', ' ').slice(0, 19) : v);

(async () => {
  try {
    await db.init();
  } catch (e) {
    fail(connError(e));
  }
  console.log(`\nDe:  ${src}\nA:   ${target()}\n`);

  // ¿La base MySQL ya tiene datos?
  let busy = 0;
  for (const t of TABLES) busy += (await db.get(`SELECT COUNT(*) n FROM \`${t}\``)).n;
  if (busy) {
    if (!flags.has('--forzar')) fail(`${target()} ya tiene datos.\n  Agrega --forzar para reemplazarlos (antes se guarda un respaldo de lo actual).`);
    const saved = path.join(__dirname, '..', 'respaldos', `dominican_ride_antes-de-migrar_${stamp()}.sql`);
    await dump(db, saved);
    console.log('  Lo que había en MySQL se guardó en:', saved);
  }

  // Columnas que existen en MySQL (si SQLite tiene alguna que ya no se usa, se ignora).
  const mysqlCols = {};
  for (const r of await db.all('SELECT TABLE_NAME t, COLUMN_NAME c, DATA_TYPE y FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()')) {
    (mysqlCols[r.t] ||= new Map()).set(r.c, r.y);
  }

  // Fotos y QR de data/uploads/
  const dir = path.join(path.dirname(src), 'uploads');
  const files = [];
  const skipped = [];
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir).sort()) {
      const buf = fs.readFileSync(path.join(dir, name));
      const ext = detect(buf);
      if (!NAME_RE.test(name) || !ext || buf.length > 16 * 1024 * 1024) skipped.push(name);
      else files.push([name, MIME[ext], buf.length, buf]);
      if (ext && buf.length > MAX_BYTES) console.log(`  · ${name} pesa más de 3 MB: se copia igual.`);
    }
  }

  const expected = {};
  await db.tx(async (t) => {
    await t.run('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of [...TABLES].reverse()) await t.run(`DELETE FROM \`${table}\``);
    for (const table of DATA_TABLES) {
      if (!liteTables.has(table)) {
        expected[table] = 0;
        continue;
      }
      const rows = lite.prepare(`SELECT * FROM "${table}"`).all();
      expected[table] = rows.length;
      if (!rows.length) continue;
      const types = mysqlCols[table];
      const cols = Object.keys(rows[0]).filter((c) => types.has(c));
      for (let i = 0; i < rows.length; i += 200) {
        const values = rows.slice(i, i + 200).map((r) => cols.map((c) => (types.get(c) === 'datetime' ? fixDate(r[c]) : r[c])));
        await t.run(db.pool.format('INSERT INTO ?? (??) VALUES ?', [table, cols, values]));
      }
    }
    for (const f of files) await t.run('INSERT INTO files (name, mime, size, data) VALUES (?, ?, ?, ?)', f);
    expected.files = files.length;
    await t.run('SET FOREIGN_KEY_CHECKS = 1');
  });
  lite.close();

  // Comprobación: mismas cantidades y ningún conductor apuntando a una foto que no exista.
  let ok = true;
  console.log('Tabla           SQLite   MySQL');
  for (const t of TABLES) {
    const { n } = await db.get(`SELECT COUNT(*) n FROM \`${t}\``);
    const same = n === expected[t];
    ok = ok && same;
    console.log(`${same ? '✔' : '✖'} ${t.padEnd(13)} ${String(expected[t]).padStart(6)}  ${String(n).padStart(6)}`);
  }
  const broken = await db.all(
    `SELECT d.slug, x.name FROM drivers d
       JOIN (SELECT id, qr_file name FROM drivers UNION ALL SELECT id, photo FROM drivers UNION ALL SELECT id, car_photo FROM drivers) x ON x.id = d.id
      WHERE x.name IS NOT NULL AND x.name NOT IN (SELECT name FROM files)`
  );
  for (const b of broken) console.log(`  ⚠ ${b.slug}: falta el archivo ${b.name} (vuelve a subirlo o pulsa «Volver a crear» en su QR)`);
  if (skipped.length) console.log(`  · Archivos ignorados en uploads/ (no son imágenes válidas): ${skipped.join(', ')}`);
  await db.close();
  if (!ok) fail('Las cantidades no coinciden. Revisa los mensajes de arriba.');
  console.log('\n✔ Migración completa. Las contraseñas de todos siguen siendo las mismas.');
  console.log('  Siguiente paso para Hostinger: npm run db:respaldar → importa el .sql en phpMyAdmin.');
})().catch((e) => fail('No se pudo migrar (no se cambió nada en MySQL): ' + e.message));
