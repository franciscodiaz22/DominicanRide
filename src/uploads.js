// Fotos de conductores y vehículos e imágenes QR.
// Se guardan DENTRO de MySQL (tabla files) para que no se pierdan cuando Hostinger vuelve a desplegar.
// Se sirven en /uploads/<nombre> (ver serve() y src/app.js).
const crypto = require('crypto');
const db = require('./db');

const MAX_BYTES = 3 * 1024 * 1024;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const NAME_RE = /^[a-z0-9-]+\.(jpg|png|webp)$/;

// Se mira el contenido real del archivo (no el nombre ni lo que diga el navegador).
function detect(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}
// Valida y guarda la imagen con un nombre generado por el servidor. Devuelve el nombre o lanza un error para el usuario.
async function save(buf, prefix) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw Object.assign(new Error('No llegó ninguna imagen'), { user: true });
  if (buf.length > MAX_BYTES) throw Object.assign(new Error('La imagen pesa más de 3 MB'), { user: true });
  const ext = detect(buf);
  if (!ext) throw Object.assign(new Error('Formato no válido: usa JPG, PNG o WebP'), { user: true });
  const name = `${prefix}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await db.run('INSERT INTO files (name, mime, size, data) VALUES (?, ?, ?, ?)', [name, MIME[ext], buf.length, buf]);
  return name;
}
async function remove(name) {
  if (typeof name === 'string' && NAME_RE.test(name)) await db.run('DELETE FROM files WHERE name = ?', [name]);
}
// GET /uploads/:name — los nombres son únicos y nunca cambian de contenido: se pueden guardar en caché 7 días.
async function serve(req, res) {
  const name = String(req.params.name || '');
  const f = NAME_RE.test(name) && (await db.get('SELECT mime, data FROM files WHERE name = ?', [name]));
  if (!f) return res.status(404).json({ error: 'No encontrado' });
  res.set('Content-Type', f.mime);
  res.set('Cache-Control', 'public, max-age=604800, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  res.send(f.data);
}

module.exports = { MAX_BYTES, save, remove, serve, detect };
