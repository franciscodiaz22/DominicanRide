// Rutas del conductor que ha iniciado sesión: solo ve y cambia sus propios datos.
const auth = require('../auth');
const reservations = require('../reservations');
const { sendVisits } = require('../visits');
const { router } = require('../helpers');

const r = router();
r.use(auth.requireAuth);

r.get('/reservations', async (req, res) => res.json(await reservations.list(req.me.id, req.query)));
r.get('/stats', async (req, res) => res.json(await reservations.stats(req.me.id)));
r.patch('/reservations/:id', async (req, res) => {
  const ok = await reservations.update(Number(req.params.id), req.me.id, req.body || {});
  if (!ok) return res.status(404).json({ error: 'Reserva no encontrada' });
  res.json({ ok: true });
});
r.get('/visits', (req, res) => sendVisits(res, req.me.id, req.query));

module.exports = r;
