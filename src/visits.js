const crypto = require('crypto');
const db = require('./db');

const TZ = Number(process.env.TZ_OFFSET_HOURS !== undefined ? process.env.TZ_OFFSET_HOURS : -4); // República Dominicana = UTC-4
const SALT = process.env.JWT_SECRET || 'dev';
const SOURCES = ['qr', 'enlace', 'guardado', 'selector', 'conductores'];

function device(ua) {
  ua = ua || '';
  if (/bot|crawl|spider|preview|facebookexternalhit|slurp|headless/i.test(ua)) return 'bot';
  if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return 'tablet';
  if (/mobi|iphone|android/i.test(ua)) return 'móvil';
  return 'computadora';
}
function browser(ua) {
  ua = ua || '';
  if (/instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV/i.test(ua)) return 'Facebook';
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/chrome|crios/i.test(ua)) return 'Chrome';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Otro';
}
// La IP nunca se guarda: solo un hash que cambia cada día (sirve para detectar abuso, no para identificar a nadie).
function ipHash(ip) {
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHash('sha256').update(`${SALT}|${day}|${ip}`).digest('hex').slice(0, 16);
}
const validVid = (s) => typeof s === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(s);

async function record({ driverId, vid, source, ua, ip, ref }) {
  const dev = device(ua);
  if (dev === 'bot' || !validVid(vid)) return null;
  const recent = await db.get(
    'SELECT id FROM visits WHERE driver_id = ? AND vid = ? AND created_at >= UTC_TIMESTAMP() - INTERVAL 30 MINUTE ORDER BY id DESC LIMIT 1',
    [driverId, vid]
  );
  if (recent) return recent.id;
  const isReturn = (await db.get('SELECT 1 x FROM visits WHERE vid = ? LIMIT 1', [vid])) ? 1 : 0;
  const info = await db.run(
    'INSERT INTO visits (driver_id, vid, source, device, browser, ip_hash, referrer, is_return) VALUES (?,?,?,?,?,?,?,?)',
    [driverId, vid, SOURCES.includes(source) ? source : 'enlace', dev, browser(ua), ipHash(ip), String(ref || '').slice(0, 100), isReturn]
  );
  return info.insertId;
}
async function addEvent(visitId, vid, type) {
  if (!['whatsapp', 'reserva'].includes(type)) return false;
  const row = await db.get('SELECT vid FROM visits WHERE id = ?', [visitId]);
  if (!row || row.vid !== vid) return false;
  await db.run('INSERT IGNORE INTO visit_events (visit_id, type) VALUES (?, ?)', [visitId, type]);
  return true;
}
async function linkReservation(driverId, vid) {
  if (!validVid(vid)) return;
  const row = await db.get('SELECT id FROM visits WHERE driver_id = ? AND vid = ? ORDER BY id DESC LIMIT 1', [driverId, vid]);
  if (row) await db.run('INSERT IGNORE INTO visit_events (visit_id, type) VALUES (?, ?)', [row.id, 'reserva']);
}

const EV = (t) => `EXISTS (SELECT 1 FROM visit_events e WHERE e.visit_id = v.id AND e.type = '${t}')`;
const clampDays = (d) => Math.min(Math.max(parseInt(d, 10) || 30, 1), 365);
// Hora local de República Dominicana a partir de una fecha UTC guardada.
const LOCAL = (col) => `DATE_ADD(${col}, INTERVAL ${TZ} HOUR)`;

async function report(driverId, daysIn) {
  const days = clampDays(daysIn);
  let where = 'v.created_at >= UTC_TIMESTAMP() - INTERVAL ? DAY';
  const args = [days];
  if (driverId) { where += ' AND v.driver_id = ?'; args.push(driverId); }

  const summary = await db.get(
    `SELECT COUNT(*) visits, COUNT(DISTINCT v.vid) visitors, COALESCE(SUM(v.is_return),0) recurring,
            COALESCE(SUM(${EV('whatsapp')}),0) whatsapp, COALESCE(SUM(${EV('reserva')}),0) reservas
     FROM visits v WHERE ${where}`,
    args
  );

  const counts = Object.fromEntries(
    (await db.all(`SELECT DATE_FORMAT(${LOCAL('v.created_at')}, '%Y-%m-%d') d, COUNT(*) n FROM visits v WHERE ${where} GROUP BY d`, args)).map((r) => [r.d, r.n])
  );
  const daily = [];
  for (let i = Math.min(days, 30) - 1; i >= 0; i--) {
    const d = new Date(Date.now() + TZ * 3600e3 - i * 864e5).toISOString().slice(0, 10);
    daily.push({ date: d, n: counts[d] || 0 });
  }
  const group = (col) => db.all(`SELECT ${col} k, COUNT(*) n FROM visits v WHERE ${where} GROUP BY ${col} ORDER BY n DESC`, args);
  const out = { days, summary, daily, bySource: await group('v.source'), byDevice: await group('v.device') };

  if (!driverId) {
    out.byDriver = await db.all(
      `SELECT d.slug, d.full_name name, COUNT(v.id) visits, COUNT(DISTINCT v.vid) visitors,
              COALESCE(SUM(${EV('whatsapp')}),0) whatsapp, COALESCE(SUM(${EV('reserva')}),0) reservas
       FROM drivers d LEFT JOIN visits v ON v.driver_id = d.id AND v.created_at >= UTC_TIMESTAMP() - INTERVAL ? DAY
       WHERE d.active = 1 AND d.archived_at IS NULL GROUP BY d.id, d.slug, d.full_name ORDER BY visits DESC`,
      [days]
    );
  }
  out.recent = await db.all(
    `SELECT v.id, v.created_at, v.source, v.device, v.browser, v.is_return, v.referrer, d.full_name driver,
            ${EV('whatsapp')} whatsapp, ${EV('reserva')} reserva
     FROM visits v JOIN drivers d ON d.id = v.driver_id WHERE ${where} ORDER BY v.id DESC LIMIT 100`,
    args
  );
  return out;
}

const cell = (s) => {
  s = String(s == null ? '' : s);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita inyección de fórmulas en Excel
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
async function csv(driverId, daysIn) {
  const days = clampDays(daysIn);
  let where = 'v.created_at >= UTC_TIMESTAMP() - INTERVAL ? DAY';
  const args = [days];
  if (driverId) { where += ' AND v.driver_id = ?'; args.push(driverId); }
  const rows = await db.all(
    `SELECT DATE_FORMAT(${LOCAL('v.created_at')}, '%Y-%m-%d %H:%i:%s') fecha, d.full_name conductor, v.source origen, v.device dispositivo, v.browser navegador,
            v.is_return recurrente, ${EV('whatsapp')} whatsapp, ${EV('reserva')} reservo, v.referrer referencia
     FROM visits v JOIN drivers d ON d.id = v.driver_id WHERE ${where} ORDER BY v.id DESC LIMIT 20000`,
    args
  );
  const head = ['fecha', 'conductor', 'origen', 'dispositivo', 'navegador', 'recurrente', 'whatsapp', 'reservo', 'referencia'];
  const si = (n) => (n ? 'sí' : 'no');
  const lines = rows.map((r) => [r.fecha, r.conductor, r.origen, r.dispositivo, r.navegador, si(r.recurrente), si(r.whatsapp), si(r.reservo), r.referencia].map(cell).join(','));
  return '﻿' + [head.join(','), ...lines].join('\r\n');
}

// Responde con el reporte en JSON o, si se pide ?format=csv, con el archivo para Excel.
async function sendVisits(res, driverId, q) {
  if (q.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="visitas-dominican-ride.csv"');
    return res.send(await csv(driverId, q.days));
  }
  res.json(await report(driverId, q.days));
}

module.exports = { record, addEvent, linkReservation, report, csv, sendVisits, validVid };
