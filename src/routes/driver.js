// Rutas del conductor que ha iniciado sesión: solo ve y cambia sus propios datos.
const express = require('express');
const auth = require('../auth');
const reservations = require('../reservations');
const { sendVisits } = require('../visits');

const r = express.Router();
r.use(auth.requireAuth);

r.get('/reservations', (req, res) => res.json(reservations.list(req.me.id, req.query)));
r.get('/stats', (req, res) => res.json(reservations.stats(req.me.id)));
r.patch('/reservations/:id', (req, res) => {
  const ok = reservations.update(Number(req.params.id), req.me.id, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});
r.get('/visits', (req, res) => sendVisits(res, req.me.id, req.query));

module.exports = r;
