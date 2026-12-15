// Arranque de Express: seguridad, middleware y montaje de rutas.
// Las rutas están en src/routes/ (public, auth, driver, admin).
require('./config');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { activeBySlug } = require('./helpers');
const uploads = require('./uploads');

const app = express();
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1)); // detrás del proxy de Hostinger (TRUST_PROXY=2 si además usas su CDN)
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
// Fotos de conductores y vehículos e imágenes QR (guardadas en MySQL, tabla files)
app.get('/uploads/:name', (req, res, next) => uploads.serve(req, res).catch(next));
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
  activeBySlug(req.params.slug.toLowerCase())
    .then((d) => (d ? res.sendFile(path.join(PUBLIC, 'index.html'), fresh) : next()))
    .catch(next);
});
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, 'index.html'), fresh));

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El archivo es demasiado grande (máx. 3 MB)' });
  console.error(err);
  res.status(err.status || 500).json({ error: 'Error del servidor' });
});

module.exports = app;
