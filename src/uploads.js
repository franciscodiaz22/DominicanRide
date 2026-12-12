// Fotos de conductores y vehículos. Se guardan en <carpeta de la base de datos>/uploads
// (en Railway: /data/uploads, dentro del volumen) y se sirven en /uploads/<archivo>.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const DIR = path.join(db.dir, 'uploads');
fs.mkdirSync(DIR, { recursive: true });
const MAX_BYTES = 3 * 1024 * 1024;

// Se mira el contenido real del archivo (no el nombre ni lo que diga el navegador).
function detect(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}
// Guarda la imagen con un nombre generado por el servidor. Devuelve el nombre o lanza un error con mensaje para el usuario.
function save(buf, prefix) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new Error('No llegó ninguna imagen');
  if (buf.length > MAX_BYTES) throw new Error('La imagen pesa más de 3 MB');
  const ext = detect(buf);
  if (!ext) throw new Error('Formato no válido: usa JPG, PNG o WebP');
  const name = `${prefix}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(DIR, name), buf);
  return name;
}
function remove(name) {
  if (typeof name === 'string' && /^[a-z0-9-]+\.(jpg|png|webp)$/.test(name)) fs.rmSync(path.join(DIR, name), { force: true });
}

module.exports = { DIR, MAX_BYTES, save, remove };
