// Imagen QR de cada conductor: se genera como PNG, se guarda en uploads/ y queda asociada al conductor.
// Se crea sola al agregar un conductor; para los que ya existían, el administrador pulsa «Crear QR».
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const db = require('./db');
const uploads = require('./uploads');

// Dominio que va dentro del QR: PUBLIC_URL (producción) o el de la petición actual.
function baseUrl(req) {
  return (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

async function generate(driverId, base) {
  const d = db.prepare('SELECT id, slug, qr_file FROM drivers WHERE id = ?').get(driverId);
  if (!d) return null;
  const target = `${base}/${d.slug}`;
  const name = `qr-${d.slug}-${crypto.randomBytes(4).toString('hex')}.png`;
  await QRCode.toFile(path.join(uploads.DIR, name), target, {
    width: 1000, margin: 3, errorCorrectionLevel: 'Q', color: { dark: '#0c1d4a', light: '#ffffff' },
  });
  db.prepare('UPDATE drivers SET qr_file = ?, qr_target = ? WHERE id = ?').run(name, target, d.id);
  uploads.remove(d.qr_file);
  return { file: name, target };
}

// Para no frenar el alta de un conductor si algo falla al dibujar el QR (se puede crear después con el botón).
function generateQuietly(driverId, base) {
  return generate(driverId, base).catch((e) => console.error('No se pudo generar el QR:', e.message));
}

module.exports = { baseUrl, generate, generateQuietly, exists: (f) => !!f && fs.existsSync(path.join(uploads.DIR, f)) };
