'use strict';
// Visitas al juego: quién entra, desde qué país, con qué aparato, cuándo y cuánto rato.
// No se guarda la IP; del código secreto del dispositivo solo queda una huella.
const crypto = require('crypto');

const LOG_MAX = 300, KEEP = 400 * 86400, LOG_TTL = 90 * 86400, GRACE = 60000;

// País según la cabecera del proxy; si no llega, la zona horaria del navegador ("Europe/Madrid").
function placeOf(country, zone) {
  const c = String(country || '').toUpperCase();
  if (/^[A-Z]{2}$/.test(c) && c !== 'XX') return c;
  try { return typeof zone === 'string' && zone.length < 40 ? new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone : ''; } catch (e) { return ''; }
}
function deviceOf(agent) {
  const a = String(agent || '');
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(a)) return 'tablet';
  return /Mobi|iPhone|Android/i.test(a) ? 'movil' : 'ordenador';
}

function createVisits({ store, dayOf, allow, grace = GRACE }) {
  const open = new Map(); // visitas en curso, por dispositivo
  const oops = (e) => console.error('Visitas:', e.message);
  const add = (field, n = 1, total = true) => Promise.all([store.hincr('stat:' + dayOf(), field, n, KEEP), total ? store.hincr('stat:total', field, n) : 0]);

  async function count(id, v) {
    const isNew = await store.set('seen:' + id, 1, { nx: true, ttl: KEEP });
    const today = await store.set('seen:' + dayOf() + ':' + id, 1, { nx: true, ttl: 2 * 86400 });
    v.fresh = isNew;
    const jobs = [add('visits')];
    if (today) jobs.push(add('people', 1, false), add('d:' + v.device, 1, isNew), add('p:' + (v.place || '?'), 1, isNew));
    if (isNew) jobs.push(add('new'));
    await Promise.all(jobs);
  }
  // Una conexión nueva. Recargar la página o abrir otra pestaña no cuenta como otra visita.
  function enter(c, info) {
    if (c.visit) { c.visit.name = c.name; return; }
    if (!c.gid) return;
    const id = crypto.createHash('sha256').update(c.gid).digest('hex').slice(0, 24);
    let v = open.get(id);
    if (v) clearTimeout(v.timer);
    else {
      if (!allow('visit:' + info.ip, 60, 3600)) return;
      v = { at: Date.now(), conns: 0, matches: 0, user: '', name: '', device: deviceOf(info.agent), place: placeOf(info.country, info.zone), fresh: false };
      open.set(id, v);
      v.saved = count(id, v).catch(oops);
    }
    v.id = id; v.name = c.name; v.conns++; v.left = 0; c.visit = v;
  }
  const row = (v, end) => ({ n: v.name, u: v.user, p: v.place, d: v.device, at: v.at, s: Math.round((end - v.at) / 1000), m: v.matches, f: v.fresh ? 1 : 0 });
  async function finish(v) {
    if (open.get(v.id) !== v) return;
    open.delete(v.id); clearTimeout(v.timer);
    await v.saved;
    const r = row(v, v.left || Date.now());
    await Promise.all([store.push('stat:log', r, LOG_MAX, LOG_TTL), r.s > 0 ? add('seconds', r.s) : 0]);
  }
  function leave(c) {
    const v = c.visit; c.visit = null;
    if (!v || --v.conns > 0) return;
    v.left = Date.now();
    v.timer = setTimeout(() => finish(v).catch(oops), grace);
    if (v.timer.unref) v.timer.unref();
  }
  function played(c) {
    const now = Date.now();
    if (!c.visit || now - (c.playedAt || 0) < 5000) return;
    c.playedAt = now; c.visit.matches++;
    add('matches').catch(oops);
  }
  const flush = () => Promise.all([...open.values()].map((v) => finish(v).catch(oops)));

  async function report() {
    const days = Array.from({ length: 14 }, (_, i) => dayOf(new Date(Date.now() - (13 - i) * 86400000)));
    const [total, log, ...perDay] = await Promise.all([store.hgetall('stat:total'), store.list('stat:log', 100), ...days.map((d) => store.hgetall('stat:' + d))]);
    const now = Date.now();
    return {
      total, log, now,
      days: days.map((day, i) => ({ day, people: perDay[i].people || 0, fresh: perDay[i].new || 0, visits: perDay[i].visits || 0, matches: perDay[i].matches || 0, seconds: perDay[i].seconds || 0 })),
      online: [...open.values()].filter((v) => v.conns > 0).map((v) => row(v, now)).sort((a, b) => b.at - a.at).slice(0, 50),
    };
  }
  return { enter, leave, played, flush, report };
}

module.exports = { createVisits, placeOf, deviceOf };
