// Rutas públicas de la API: conductores, visitas por QR y reservas.
const express = require('express');
const db = require('../db');
const v = require('../validate');
const visits = require('../visits');
const settings = require('../settings');
const { limiter, publicDriver, activeBySlug } = require('../helpers');

const r = express.Router();
const SOURCES = ['qr', 'conductores', 'web'];

r.get('/drivers', (req, res) => {
  res.json(
    db.prepare('SELECT slug, name, full_name, phone FROM drivers WHERE active = 1 AND archived_at IS NULL ORDER BY id').all().map(publicDriver)
  );
});

// Página pública "Conductores": solo datos pensados para el público (nunca teléfonos ni datos privados).
const photoUrl = (f) => (f ? '/uploads/' + f : null);
r.get('/public/drivers', (req, res) => {
  const rows = db.prepare(
    `SELECT slug, name, full_name, photo, car_photo, vehicle_make, vehicle_model, vehicle_color, vehicle_seats, bio
     FROM drivers WHERE active = 1 AND archived_at IS NULL AND show_public = 1 ORDER BY id`
  ).all();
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
r.get('/public/config', (req, res) => {
  res.json({ admin: { name: settings.get('admin_name'), phone: settings.get('admin_whatsapp') } });
});

r.post('/visit', limiter(60, 120, 'Demasiadas solicitudes'), (req, res) => {
  const b = req.body || {};
  const d = activeBySlug(v.str(b.slug, 30).toLowerCase());
  if (!d) return res.status(204).end();
  const id = visits.record({ driverId: d.id, vid: b.vid, source: b.source, ua: req.get('user-agent'), ip: req.ip, ref: v.str(b.ref, 100) });
  res.json({ id });
});
r.post('/visit/:id/event', limiter(60, 120, 'Demasiadas solicitudes'), (req, res) => {
  visits.addEvent(Number(req.params.id), (req.body || {}).vid, (req.body || {}).type);
  res.status(204).end();
});

r.post('/reservations', limiter(60, 15, 'Demasiadas reservas desde esta conexión. Intenta más tarde.'), (req, res) => {
  const b = req.body || {};
  const driver = activeBySlug(v.str(b.driver, 30).toLowerCase());
  if (!driver) return res.status(400).json({ error: 'Conductor no válido' });

  const row = {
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

  const info = db
    .prepare(
      `INSERT INTO reservations (driver_id, client_name, client_phone, service, pickup_date, pickup_time, pickup, dropoff, passengers, flight, comments, source)
       VALUES (@driver_id, @client_name, @client_phone, @service, @pickup_date, @pickup_time, @pickup, @dropoff, @passengers, @flight, @comments, @source)`
    )
    .run({ driver_id: driver.id, ...row });
  visits.linkReservation(driver.id, b.vid);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

module.exports = r;
