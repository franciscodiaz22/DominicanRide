// Rutas públicas de la API: conductores, visitas por QR y reservas.
const db = require('../db');
const v = require('../validate');
const visits = require('../visits');
const settings = require('../settings');
const { limiter, publicDriver, activeBySlug, router } = require('../helpers');

const r = router();
const SOURCES = ['qr', 'conductores', 'web'];

r.get('/drivers', async (req, res) => {
  const rows = await db.all('SELECT slug, name, full_name, phone FROM drivers WHERE active = 1 AND archived_at IS NULL ORDER BY id');
  res.json(rows.map(publicDriver));
});

// Página pública "Conductores": solo datos pensados para el público (nunca teléfonos ni datos privados).
const photoUrl = (f) => (f ? '/uploads/' + f : null);
r.get('/public/drivers', async (req, res) => {
  const rows = await db.all(
    `SELECT slug, name, full_name, photo, car_photo, vehicle_make, vehicle_model, vehicle_color, vehicle_seats, bio
     FROM drivers WHERE active = 1 AND archived_at IS NULL AND show_public = 1 ORDER BY id`
  );
  res.json(
    rows.map((d) => ({
      slug: d.slug,
      name: d.name,
      full: d.full_name,
      photo: photoUrl(d.photo),
      carPhoto: photoUrl(d.car_photo),
      vehicle: { make: d.vehicle_make || '', model: d.vehicle_model || '', color: d.vehicle_color || '', seats: d.vehicle_seats || null },
      bio: d.bio || '',
    }))
  );
});

// Datos públicos generales: WhatsApp del administrador (reservas desde la página Conductores y "Hazte conductor").
r.get('/public/config', async (req, res) => {
  res.json({ admin: { name: await settings.get('admin_name'), phone: await settings.get('admin_whatsapp') } });
});

r.post('/visit', limiter(60, 120, 'Demasiadas solicitudes'), async (req, res) => {
  const b = req.body || {};
  const d = await activeBySlug(v.str(b.slug, 30).toLowerCase());
  if (!d) return res.status(204).end();
  const id = await visits.record({ driverId: d.id, vid: b.vid, source: b.source, ua: req.get('user-agent'), ip: req.ip, ref: v.str(b.ref, 100) });
  res.json({ id });
});
r.post('/visit/:id/event', limiter(60, 120, 'Demasiadas solicitudes'), async (req, res) => {
  await visits.addEvent(Number(req.params.id), (req.body || {}).vid, (req.body || {}).type);
  res.status(204).end();
});

r.post('/reservations', limiter(60, 15, 'Demasiadas reservas desde esta conexión. Intenta más tarde.'), async (req, res) => {
  const b = req.body || {};
  const driver = await activeBySlug(v.str(b.driver, 30).toLowerCase());
  if (!driver) return res.status(400).json({ error: 'Conductor no válido' });

  const row = {
    driver_id: driver.id,
    client_name: v.str(b.name, 80),
    client_phone: v.str(b.phone, 30),
    service: v.str(b.service, 60),
    pickup_date: v.str(b.date, 10),
    pickup_time: v.str(b.time, 5),
    pickup: v.str(b.pickup, 200),
    dropoff: v.str(b.dropoff, 200),
    passengers: v.str(b.passengers, 10),
    flight: v.str(b.flight, 30),
    comments: v.str(b.comments, 500),
    source: SOURCES.includes(b.source) ? b.source : 'web',
  };
  const errors = [];
  if (row.client_name.length < 2) errors.push('nombre');
  if (!v.validPhone(v.digits(row.client_phone))) errors.push('teléfono');
  if (!v.validDate(row.pickup_date)) errors.push('fecha');
  if (!v.validTime(row.pickup_time)) errors.push('hora');
  if (!row.pickup) errors.push('lugar de recogida');
  if (!row.dropoff) errors.push('destino');
  if (errors.length) return res.status(400).json({ error: 'Datos inválidos: ' + errors.join(', ') });

  const info = await db.run('INSERT INTO reservations SET ?', [row]);
  await visits.linkReservation(driver.id, b.vid);
  res.status(201).json({ ok: true, id: info.insertId });
});

module.exports = r;
