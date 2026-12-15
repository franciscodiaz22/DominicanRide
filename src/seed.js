const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');

// Conductores iniciales. Edita aquí o, mejor, desde el panel de administrador.
const INITIAL = [
  { slug: 'jael', name: 'Jael', full: 'Jael Steven', phone: '18496581696', admin: 1 },
  { slug: 'edwin', name: 'Edwin', full: 'Edwin Cruz', phone: '18496267561', admin: 0 },
  { slug: 'ezequiel', name: 'Ezequiel', full: 'Ezequiel Fernández', phone: '18293694998', admin: 0 },
  { slug: 'wilfredo', name: 'Wilfredo', full: 'Wilfredo Espinal', phone: '18099580764', admin: 0 },
];

function tempPassword() {
  return crypto.randomBytes(6).toString('base64url'); // 8 caracteres
}

// Solo si la tabla está vacía (primer arranque en una base nueva).
async function seedIfEmpty() {
  const { n } = await db.get('SELECT COUNT(*) n FROM drivers');
  if (n > 0) return;
  const out = [];
  for (const d of INITIAL) {
    const pass = (d.admin && process.env.INITIAL_ADMIN_PASSWORD) || tempPassword();
    await db.run('INSERT INTO drivers (slug, name, full_name, phone, password_hash, is_admin) VALUES (?,?,?,?,?,?)', [
      d.slug, d.name, d.full, d.phone, bcrypt.hashSync(pass, 10), d.admin,
    ]);
    out.push({ usuario: d.slug, contraseña: d.admin && process.env.INITIAL_ADMIN_PASSWORD ? '(la que definiste)' : pass });
  }
  console.log('\n=== CONDUCTORES CREADOS (guarda estas contraseñas, no se vuelven a mostrar) ===');
  console.table(out);
  console.log('Cada conductor debe cambiar su contraseña al entrar al panel.\n');
}
module.exports = { seedIfEmpty };
