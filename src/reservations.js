const db = require('./db');
const v = require('./validate');

const RES_COLS = `r.id, r.client_name, r.client_phone, r.service, r.pickup_date, r.pickup_time, r.pickup, r.dropoff,
  r.passengers, r.flight, r.comments, r.status, r.driver_notes, r.source, r.created_at, d.slug AS driver_slug, d.full_name AS driver_name`;

function list(driverId, query) {
  const where = [];
  const args = [];
  if (driverId) { where.push('r.driver_id = ?'); args.push(driverId); }
  if (v.STATUSES.includes(query.status)) { where.push('r.status = ?'); args.push(query.status); }
  const q = v.str(query.q, 60);
  if (q) { where.push('(r.client_name LIKE ? OR r.client_phone LIKE ? OR r.pickup LIKE ? OR r.dropoff LIKE ?)'); args.push(...Array(4).fill(`%${q}%`)); }
  const sql = `SELECT ${RES_COLS} FROM reservations r JOIN drivers d ON d.id = r.driver_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY CASE r.status WHEN 'pendiente' THEN 0 WHEN 'confirmada' THEN 1 ELSE 2 END, r.pickup_date, r.pickup_time LIMIT 500`;
  return db.prepare(sql).all(...args);
}
function stats(driverId) {
  const w = driverId ? 'WHERE driver_id = ?' : '';
  const a = driverId ? [driverId] : [];
  const byStatus = Object.fromEntries(v.STATUSES.map((s) => [s, 0]));
  db.prepare(`SELECT status, COUNT(*) n FROM reservations ${w} GROUP BY status`).all(...a).forEach((r) => (byStatus[r.status] = r.n));
  const vw = driverId ? 'WHERE driver_id = ?' : '';
  const visitsN = db.prepare(`SELECT COUNT(*) n, COUNT(DISTINCT vid) u FROM visits ${vw}`).get(...a);
  const visits30 = db.prepare(`SELECT COUNT(*) n FROM visits ${vw ? vw + ' AND' : 'WHERE'} created_at >= datetime('now','-30 days')`).get(...a).n;
  return { byStatus, visits: visitsN.n, visitors: visitsN.u, visits30 };
}
function update(id, driverId, body) {
  const cur = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!cur || (driverId && cur.driver_id !== driverId)) return null;
  const status = v.STATUSES.includes(body.status) ? body.status : cur.status;
  const notes = typeof body.driver_notes === 'string' ? v.str(body.driver_notes, 500) : cur.driver_notes;
  db.prepare("UPDATE reservations SET status = ?, driver_notes = ?, updated_at = datetime('now') WHERE id = ?").run(status, notes, id);
  return true;
}

module.exports = { list, stats, update };
