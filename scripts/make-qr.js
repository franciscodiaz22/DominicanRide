// Uso: npm run qr -- https://dominicanride.com
// Genera un QR por conductor en la carpeta qr/ (PNG listo para imprimir).
// Opcional: indica los códigos a mano:  npm run qr -- https://dominicanride.com jael edwin ezequiel wilfredo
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
let drivers = process.argv.slice(3).map((slug) => ({ slug: slug.toLowerCase() }));
if (!drivers.length) drivers = require('../src/db').prepare('SELECT slug FROM drivers WHERE active = 1').all();
(async () => {
  for (const d of drivers) {
    const file = path.join(out, `qr_${d.slug}.png`);
    await QRCode.toFile(file, `${base}/${d.slug}`, { width: 1000, margin: 3, errorCorrectionLevel: 'Q', color: { dark: '#0c1d4a', light: '#ffffff' } });
    console.log(`${base}/${d.slug}  →  ${file}`);
  }
})();
