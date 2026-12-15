const db = require('./db');
const v = require('./validate');

const RES_COLS = `r.id, r.client_name, r.client_phone, r.service, r.pickup_date, r.pickup_time, r.pickup, r.dropoff,
  r.passengers, r.flight, r.comments, r.status, r.driver_notes, r.source, r.created_at, d.slug AS driver_slug, d.full_name AS driver_name`;

async function list(driverId, query) {
  const where = [];
  const args = [];
  if (driverId) { where.push('r.driver_id = ?'); args.push(driverId); }
  if (v.STATUSES.includes(query.status)) { where.push('r.status = ?'); args.push(query.status); }
  const q = v.str(query.q, 60);
  if (q) { where.push('(r.client_name LIKE ? OR r.client_phone LIKE ? OR r.pickup LIKE ? OR r.dropoff LIKE ?)'); args.push(...Array(4).fill(`%${q}%`)); }
  const sql = `SELECT ${RES_COLS} FROM reservations r JOIN drivers d ON d.id = r.driver_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY CASE r.status WHEN 'pendiente' THEN 0 WHEN 'confirmada' THEN 1 ELSE 2 END, r.pickup_date, r.pickup_time LIMIT 500`;
  return db.all(sql, args);
}
async function stats(driverId) {
  const w = driverId ? 'WHERE driver_id = ?' : '';
  const a = driverId ? [driverId] : [];
  const byStatus = Object.fromEntries(v.STATUSES.map((s) => [s, 0]));
  (await db.all(`SELECT status, COUNT(*) n FROM reservations ${w} GROUP BY status`, a)).forEach((r) => (byStatus[r.status] = r.n));
  const visitsN = await db.get(`SELECT COUNT(*) n, COUNT(DISTINCT vid) u FROM visits ${w}`, a);
  const visits30 = (await db.get(`SELECT COUNT(*) n FROM visits ${w ? w + ' AND' : 'WHERE'} created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY`, a)).n;
  return { byStatus, visits: visitsN.n, visitors: visitsN.u, visits30 };
}
async function update(id, driverId, body) {
  const cur = await db.get('SELECT * FROM reservations WHERE id = ?', [id]);
  if (!cur || (driverId && cur.driver_id !== driverId)) return null;
  const status = v.STATUSES.includes(body.status) ? body.status : cur.status;
  const notes = typeof body.driver_notes === 'string' ? v.str(body.driver_notes, 500) : cur.driver_notes;
  await db.run('UPDATE reservations SET status = ?, driver_notes = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [status, notes, id]);
  return true;
}

module.exports = { list, stats, update };
