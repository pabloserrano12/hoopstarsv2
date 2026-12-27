'use strict';
// Visitas al juego: quién entra, desde qué país, con qué aparato, cuándo y cuánto rato.
// No se guarda la IP; del código secreto del dispositivo solo queda una huella.
const crypto = require('crypto');
const Sim = require('./public/sim.js');

const KINDS = ['online', 'party', 'career', 'league', 'boss', 'club', 'court', 'tourney', 'cpu', 'training'], PEOPLE_MAX = 5000;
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

// Cómo ha llegado: con un enlace de invitación, desde otra web (solo su nombre) o escribiendo la dirección.
function sourceOf(from) {
  if (from === 'invitacion') return from;
  const host = String(from || '').toLowerCase().replace(/^www\./, '');
  return /^[a-z0-9.-]{3,40}$/.test(host) && host.includes('.') ? host : 'directo';
}
const hourOf = (now = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(now));

function createVisits({ store, dayOf, allow, grace = GRACE }) {
  const open = new Map(); // visitas en curso, por dispositivo
  const oops = (e) => console.error('Visitas:', e.message);
  const add = (field, n = 1, total = true) => Promise.all([store.hincr('stat:' + dayOf(), field, n, KEEP), total ? store.hincr('stat:total', field, n) : 0]);

  async function count(id, v) {
    const isNew = await store.set('seen:' + id, 1, { nx: true, ttl: KEEP });
    const today = await store.set('seen:' + dayOf() + ':' + id, 1, { nx: true, ttl: 2 * 86400 });
    v.fresh = isNew;
    const jobs = [add('visits'), add('h:' + hourOf())];
    if (today) jobs.push(add('people', 1, false), add('d:' + v.device, 1, isNew), add('p:' + (v.place || '?'), 1, isNew), add('r:' + v.source, 1, isNew));
    if (isNew) jobs.push(add('new'));
    await Promise.all([...jobs, record()]);
  }
  // Récord de gente a la vez, del día y de siempre.
  let peaks = null, recording = Promise.resolve();
  function record() {
    recording = recording.catch(() => {}).then(async () => {
      const day = dayOf(), n = [...open.values()].filter((v) => v.conns > 0).length;
      if (!peaks || peaks.day !== day) { const [d, t] = await Promise.all([store.hgetall('stat:' + day), store.hgetall('stat:total')]); peaks = { day, d: d.peak || 0, t: t.peak || 0 }; }
      if (n > peaks.d) { await store.hincr('stat:' + day, 'peak', n - peaks.d, KEEP); peaks.d = n; }
      if (n > peaks.t) { await store.hincr('stat:total', 'peak', n - peaks.t); peaks.t = n; }
    });
    return recording;
  }
  // Una conexión nueva. Recargar la página o abrir otra pestaña no cuenta como otra visita.
  function enter(c, info) {
    if (c.visit) { c.visit.name = c.name; return; }
    if (!c.gid) return;
    const id = crypto.createHash('sha256').update(c.gid).digest('hex').slice(0, 24);
    let v = open.get(id);
    if (v) clearTimeout(v.timer);
    else {
      if (!allow('visit:' + info.ip, 200, 3600)) return;
      v = { at: Date.now(), conns: 0, matches: 0, user: '', name: '', device: deviceOf(info.agent), place: placeOf(info.country, info.zone), source: sourceOf(info.from), fresh: false };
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
    await Promise.all([store.push('stat:log', r, LOG_MAX, LOG_TTL), r.s > 0 ? add('seconds', r.s) : 0, add('ended'), r.m ? add('played') : 0, person(v, r)]);
  }
  // Ficha de cada persona: veces que ha venido, rato total y partidos.
  async function person(v, r) {
    const old = await store.hread('stat:people', v.id);
    if (!old && ((await store.hgetall('stat:total')).new || 0) > PEOPLE_MAX) return;
    const p = old || { first: r.at, v: 0, s: 0, m: 0 };
    await store.hset('stat:people', v.id, { n: r.n, u: r.u || p.u || '', p: r.p, d: r.d, first: p.first, last: r.at, v: p.v + 1, s: p.s + r.s, m: p.m + r.m });
  }
  function leave(c) {
    const v = c.visit; c.visit = null;
    if (!v || --v.conns > 0) return;
    v.left = Date.now();
    v.timer = setTimeout(() => finish(v).catch(oops), grace);
    if (v.timer.unref) v.timer.unref();
  }
  // Empieza un partido: tipo, deporte y modo loco. Los entrenamientos se cuentan aparte.
  function played(c, m = {}) {
    const now = Date.now();
    if (!c.visit || now - (c.playedAt || 0) < 5000) return;
    c.playedAt = now;
    const kind = KINDS.includes(m.k) ? m.k : 'cpu', jobs = [add('k:' + kind)];
    if (kind !== 'training') {
      c.visit.matches++;
      jobs.push(add('matches'), add('g:' + (m.g === 'football' ? 'football' : 'basketball')));
      if (typeof m.x === 'string' && Object.prototype.hasOwnProperty.call(Sim.MODES, m.x)) jobs.push(add('x:' + m.x));
    }
    Promise.all(jobs).catch(oops);
  }
  // Alguien pulsó JUGAR y no encontró a nadie.
  function alone(c) {
    const now = Date.now();
    if (!c.visit || now - (c.aloneAt || 0) < 5000) return;
    c.aloneAt = now; add('alone').catch(oops);
  }
  // Alguien intentó abrir el Hoop Pass Plus: una vez por visita.
  function plus(c) { if (c.visit && !c.visit.plus) { c.visit.plus = true; add('plus').catch(oops); } }
  const flush = () => Promise.all([...open.values()].map((v) => finish(v).catch(oops)));

  const sumOf = (list) => list.reduce((out, d) => { for (const k in d) out[k] = (out[k] || 0) + d[k]; return out; }, {});
  async function report() {
    const days = Array.from({ length: 14 }, (_, i) => dayOf(new Date(Date.now() - (13 - i) * 86400000)));
    const [total, log, people, ...perDay] = await Promise.all([store.hgetall('stat:total'), store.list('stat:log', 100), store.hvals('stat:people'), ...days.map((d) => store.hgetall('stat:' + d))]);
    const now = Date.now();
    return {
      total, log, now, week: sumOf(perDay.slice(7)), before: sumOf(perDay.slice(0, 7)),
      players: { count: people.length, back: people.filter((p) => p.v > 1).length, top: people.sort((a, b) => b.s - a.s).slice(0, 30) },
      days: days.map((day, i) => ({ day, people: perDay[i].people || 0, fresh: perDay[i].new || 0, visits: perDay[i].visits || 0, matches: perDay[i].matches || 0, peak: perDay[i].peak || 0, seconds: perDay[i].seconds || 0 })),
      online: [...open.values()].filter((v) => v.conns > 0).map((v) => row(v, now)).sort((a, b) => b.at - a.at).slice(0, 50),
    };
  }
  return { enter, leave, played, alone, plus, add, flush, report };
}

module.exports = { createVisits, placeOf, deviceOf, sourceOf };
