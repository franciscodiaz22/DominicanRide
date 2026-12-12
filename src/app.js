// Arranque de Express: seguridad, middleware y montaje de rutas.
// Las rutas están en src/routes/ (public, auth, driver, admin).
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const db = require('./db');
const { activeBySlug } = require('./helpers');

const app = express();
app.set('trust proxy', 1); // detrás de Railway/Render/Cloudflare
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

const PUBLIC = path.join(__dirname, '..', 'public');

/* ---------- API ---------- */
app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api', require('./routes/public'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/me', require('./routes/driver'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ error: 'No encontrado' }));

/* ---------- Sitio y panel ---------- */
const fresh = { headers: { 'Cache-Control': 'no-cache' } };
app.get('/panel', (req, res) => res.sendFile(path.join(PUBLIC, 'panel.html'), fresh));
app.get('/conductores', (req, res) => res.sendFile(path.join(PUBLIC, 'conductores.html'), fresh));
// Fotos de conductores y vehículos (se guardan junto a la base de datos, en DATA/uploads)
app.use('/uploads', express.static(path.join(db.dir, 'uploads'), { maxAge: '7d', fallthrough: false }));
// HTML, JS y CSS se revalidan siempre (así una actualización se ve al momento); imágenes se guardan 1 hora.
app.use(
  express.static(PUBLIC, {
    index: 'index.html',
    maxAge: '1h',
    setHeaders: (res, file) => {
      if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
    },
  })
);
// QR limpio: dominio.com/edwin  → cuenta el escaneo y muestra la página con ese conductor
app.get('/:slug', (req, res, next) => {
  const d = activeBySlug(req.params.slug.toLowerCase());
  if (!d) return next();
  res.sendFile(path.join(PUBLIC, 'index.html'), fresh);
});
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, 'index.html'), fresh));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Error del servidor' });
});

module.exports = app;
