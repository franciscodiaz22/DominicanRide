// Carga la configuración local desde .env (solo en tu computadora).
// En Hostinger las variables se definen en el panel y este archivo no existe: no pasa nada.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', '.env');
if (fs.existsSync(file) && typeof process.loadEnvFile === 'function') {
  // Las variables que ya existen (por ejemplo, las del hosting) tienen prioridad sobre .env.
  const before = { ...process.env };
  process.loadEnvFile(file);
  Object.assign(process.env, before);
}

module.exports = {};
