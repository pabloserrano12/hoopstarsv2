'use strict';
// Visitas al juego: quién entra, desde qué país, con qué aparato, cuándo y cuánto rato.
// No se guarda la IP; del código secreto del dispositivo solo queda una huella.
const crypto = require('crypto');
const Sim = require('./public/sim.js');
const Sports = require('./public/sports.js');

const KINDS = ['online', 'party', 'career', 'league', 'boss', 'club', 'court', 'tourney', 'cpu', 'duo', 'survival', 'training'], PEOPLE_MAX = 5000;
// Pantallas en las que puede estar alguien. Solo se guarda la última antes de irse.
const PLACES = ['anuncio', 'intro', 'partido', 'carrera', 'play', 'adventures', 'bosses', 'career', 'circuits', 'clans', 'clips', 'club', 'courts', 'friends', 'group', 'league', 'modes', 'pass', 'player', 'survival', 'options'];
const LOG_MAX = 300, KEEP = 400 * 86400, LOG_TTL = 90 * 86400, GRACE = 60000;

// El dueño y las pruebas no cuentan: ni en los totales, ni en las listas, ni como conectados.
const TESTERS = ['claude', 'pserrano', 'pserranov'];
const isTester = (...names) => names.some((n) => TESTERS.includes(String(n || '').trim().toLowerCase()));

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
  const add = (field, n = 1, total = true) => Promise.all([store.hincr('vis:' + dayOf(), field, n, KEEP), total ? store.hincr('vis:total', field, n) : 0]);
  // Lo que suma una visita se apunta en ella, para poder quitarlo si luego resulta ser de prueba.
  function bump(v, field, n = 1, total = true) {
    if (v.test) return null;
    v.sums.push([dayOf(), field, n, total]);
    return add(field, n, total);
  }
  // El nombre o la cuenta pueden llegar después de entrar.
  function check(v) {
    if (v.test || !isTester(v.name, v.user)) return;
    v.test = true;
    v.saved = v.saved.then(() => Promise.all([
      ...v.sums.map(([day, field, n, total]) => Promise.all([store.hincr('vis:' + day, field, -n, KEEP), total ? store.hincr('vis:total', field, -n) : 0])),
      ...v.marks.map((key) => store.del(key)),
    ])).catch(oops);
  }
  function rename(c) { if (c.visit) { c.visit.name = c.name; c.visit.user = c.user || c.visit.user; check(c.visit); } }

  async function count(id, v) {
    const ever = 'seen:' + id, daily = 'seen:' + dayOf() + ':' + id;
    const isNew = await store.set(ever, 1, { nx: true, ttl: KEEP }); if (isNew) v.marks.push(ever);
    const today = await store.set(daily, 1, { nx: true, ttl: 2 * 86400 }); if (today) v.marks.push(daily);
    v.fresh = isNew;
    const jobs = [bump(v, 'visits'), bump(v, 'h:' + hourOf())];
    if (today) jobs.push(bump(v, 'people', 1, false), bump(v, 'd:' + v.device, 1, isNew), bump(v, 'p:' + (v.place || '?'), 1, isNew), bump(v, 'r:' + v.source, 1, isNew));
    if (isNew) jobs.push(bump(v, 'new'));
    await Promise.all([...jobs, record()]);
  }
  // Récord de gente a la vez, del día y de siempre.
  let peaks = null, recording = Promise.resolve();
  function record() {
    recording = recording.catch(() => {}).then(async () => {
      const day = dayOf(), n = [...open.values()].filter((v) => v.conns > 0 && !v.test).length;
      if (!peaks || peaks.day !== day) { const [d, t] = await Promise.all([store.hgetall('vis:' + day), store.hgetall('vis:total')]); peaks = { day, d: d.peak || 0, t: t.peak || 0 }; }
      if (n > peaks.d) { await store.hincr('vis:' + day, 'peak', n - peaks.d, KEEP); peaks.d = n; }
      if (n > peaks.t) { await store.hincr('vis:total', 'peak', n - peaks.t); peaks.t = n; }
    });
    return recording;
  }
  // Una conexión nueva. Recargar la página o abrir otra pestaña no cuenta como otra visita.
  function enter(c, info) {
    if (c.visit) { rename(c); return; }
    if (!c.gid) return;
    const id = crypto.createHash('sha256').update(c.gid).digest('hex').slice(0, 24);
    let v = open.get(id);
    if (v) clearTimeout(v.timer);
    else {
      if (!allow('visit:' + info.ip, 200, 3600)) return;
      v = { at: Date.now(), conns: 0, matches: 0, user: '', name: '', device: deviceOf(info.agent), place: placeOf(info.country, info.zone), source: sourceOf(info.from), fresh: false, test: isTester(c.name, c.user), sums: [], marks: [] };
      open.set(id, v);
      v.saved = v.test ? Promise.resolve() : count(id, v).catch(oops);
    }
    v.id = id; v.name = c.name; v.conns++; v.left = 0; c.visit = v; check(v);
  }
  const row = (v, end) => ({ n: v.name, u: v.user, p: v.place, d: v.device, at: v.at, s: Math.round((end - v.at) / 1000), m: v.matches, f: v.fresh ? 1 : 0, w: v.where || '' });
  async function finish(v) {
    if (open.get(v.id) !== v) return;
    open.delete(v.id); clearTimeout(v.timer);
    await v.saved;
    if (v.test) return;
    const r = row(v, v.left || Date.now());
    await Promise.all([store.push('vis:log', r, LOG_MAX, LOG_TTL), r.s > 0 ? bump(v, 'seconds', r.s) : 0, bump(v, 'ended'), r.m ? bump(v, 'played') : r.w ? bump(v, 'w:' + r.w) : 0, person(v, r)]);
  }
  // Ficha de cada persona: veces que ha venido, rato total y partidos.
  async function person(v, r) {
    const old = await store.hread('vis:people', v.id);
    if (!old && ((await store.hgetall('vis:total')).new || 0) > PEOPLE_MAX) return;
    const p = old || { first: r.at, v: 0, s: 0, m: 0 };
    await store.hset('vis:people', v.id, { n: r.n, u: r.u || p.u || '', p: r.p, d: r.d, first: p.first, last: r.at, v: p.v + 1, s: p.s + r.s, m: p.m + r.m });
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
    const kind = KINDS.includes(m.k) ? m.k : 'cpu', v = c.visit, jobs = [bump(v, 'k:' + kind)];
    if (kind !== 'training') {
      v.matches++;
      jobs.push(bump(v, 'matches'), bump(v, 'g:' + Sports.of(m.g)));
      if (typeof m.x === 'string' && Object.prototype.hasOwnProperty.call(Sim.MODES, m.x)) jobs.push(bump(v, 'x:' + m.x));
    }
    Promise.all(jobs).catch(oops);
  }
  // En qué pantalla está ahora: al irse queda apuntada la última.
  function at(c, where) { if (c.visit && PLACES.includes(where)) c.visit.where = where; }
  // Alguien pulsó JUGAR y no encontró a nadie.
  function alone(c) {
    const now = Date.now();
    if (!c.visit || now - (c.aloneAt || 0) < 5000) return;
    c.aloneAt = now; Promise.resolve(bump(c.visit, 'alone')).catch(oops);
  }
  // Alguien intentó abrir el Hoop Pass Plus: una vez por visita.
  function plus(c) { if (c.visit && !c.visit.plus) { c.visit.plus = true; Promise.resolve(bump(c.visit, 'plus')).catch(oops); } }
  const flush = () => Promise.all([...open.values()].map((v) => finish(v).catch(oops)));

  const sumOf = (list) => list.reduce((out, d) => { for (const k in d) out[k] = (out[k] || 0) + d[k]; return out; }, {});
  const real = (list) => list.filter((r) => !isTester(r.n, r.u));
  const some = (h) => Object.fromEntries(Object.entries(h).filter((e) => e[1] > 0));
  async function report() {
    const days = Array.from({ length: 14 }, (_, i) => dayOf(new Date(Date.now() - (13 - i) * 86400000)));
    const [total, log, people, ...perDay] = await Promise.all([store.hgetall('vis:total').then(some), store.list('vis:log', LOG_MAX).then((l) => real(l).slice(0, 100)), store.hvals('vis:people').then(real), ...days.map((d) => store.hgetall('vis:' + d).then(some))]);
    const now = Date.now();
    return {
      total, log, now, week: sumOf(perDay.slice(7)), before: sumOf(perDay.slice(0, 7)),
      players: { count: people.length, back: people.filter((p) => p.v > 1).length, top: people.sort((a, b) => b.s - a.s).slice(0, 30) },
      days: days.map((day, i) => ({ day, people: perDay[i].people || 0, fresh: perDay[i].new || 0, visits: perDay[i].visits || 0, matches: perDay[i].matches || 0, peak: perDay[i].peak || 0, seconds: perDay[i].seconds || 0 })),
      online: [...open.values()].filter((v) => v.conns > 0 && !v.test).map((v) => row(v, now)).sort((a, b) => b.at - a.at).slice(0, 50),
    };
  }
  return { enter, rename, leave, played, at, alone, plus, add, flush, report };
}

module.exports = { createVisits, isTester, placeOf, deviceOf, sourceOf };
