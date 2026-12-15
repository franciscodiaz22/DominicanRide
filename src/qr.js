// Imagen QR de cada conductor: se genera como PNG, se guarda en MySQL (tabla files) y queda asociada al conductor.
// Se crea sola al agregar un conductor; para los que ya existían, el administrador pulsa «Crear QR».
const crypto = require('crypto');
const QRCode = require('qrcode');
const db = require('./db');
const uploads = require('./uploads');

// Dominio que va dentro del QR: PUBLIC_URL (producción) o el de la petición actual.
function baseUrl(req) {
  return (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

async function generate(driverId, base) {
  const d = await db.get('SELECT id, slug, qr_file FROM drivers WHERE id = ?', [driverId]);
  if (!d) return null;
  const target = `${base}/${d.slug}`;
  const png = await QRCode.toBuffer(target, {
    width: 1000, margin: 3, errorCorrectionLevel: 'Q', color: { dark: '#0c1d4a', light: '#ffffff' },
  });
  const name = `qr-${d.slug}-${crypto.randomBytes(4).toString('hex')}.png`;
  await db.run('INSERT INTO files (name, mime, size, data) VALUES (?, ?, ?, ?)', [name, 'image/png', png.length, png]);
  await db.run('UPDATE drivers SET qr_file = ?, qr_target = ? WHERE id = ?', [name, target, d.id]);
  await uploads.remove(d.qr_file);
  return { file: name, target };
}

// Para no frenar el alta de un conductor si algo falla al dibujar el QR (se puede crear después con el botón).
function generateQuietly(driverId, base) {
  return generate(driverId, base).catch((e) => console.error('No se pudo generar el QR:', e.message));
}

module.exports = { baseUrl, generate, generateQuietly };
