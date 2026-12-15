// Uso: npm run qr -- https://dominicanride.com
// Genera un QR por conductor en la carpeta qr/ (PNG listo para imprimir).
// Opcional: indica los códigos a mano:  npm run qr -- https://dominicanride.com jael edwin ezequiel wilfredo
// (Lo más fácil es descargarlos desde el panel: Conductores → Editar → Descargar QR.)
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const base = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\//.test(base)) {
  console.error('Indica tu dominio con https. Ejemplo: npm run qr -- https://dominicanride.com');
  process.exit(1);
}
const out = path.join(__dirname, '..', 'qr');
fs.mkdirSync(out, { recursive: true });
(async () => {
  let drivers = process.argv.slice(3).map((slug) => ({ slug: slug.toLowerCase() }));
  let db = null;
  if (!drivers.length) {
    db = require('../src/db');
    drivers = await db.all('SELECT slug FROM drivers WHERE active = 1 AND archived_at IS NULL');
  }
  for (const d of drivers) {
    const file = path.join(out, `qr_${d.slug}.png`);
    await QRCode.toFile(file, `${base}/${d.slug}`, { width: 1000, margin: 3, errorCorrectionLevel: 'Q', color: { dark: '#0c1d4a', light: '#ffffff' } });
    console.log(`${base}/${d.slug}  →  ${file}`);
  }
  if (db) await db.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
