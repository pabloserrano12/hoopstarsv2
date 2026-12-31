'use strict';
// Visitas al juego: quién entra, desde qué país, con qué aparato, cuándo y cuánto rato.
// No se guarda la IP; del código secreto del dispositivo solo queda una huella.
const crypto = require('crypto');
const Sim = require('./public/sim.js');
const Sports = require('./public/sports.js');
const Shop = require('./public/shop.js');

const KINDS = ['online', 'party', 'career', 'league', 'boss', 'club', 'court', 'tourney', 'cpu', 'duo', 'survival', 'training'], PEOPLE_MAX = 5000;
// Pantallas en las que puede estar alguien. Solo se guarda la última antes de irse.
const PLACES = ['anuncio', 'intro', 'partido', 'carrera', 'play', 'adventures', 'bosses', 'career', 'circuits', 'clans', 'clips', 'club', 'courts', 'create', 'forge', 'friends', 'group', 'league', 'modes', 'pass', 'player', 'survival', 'options'];
// Cosas sueltas que puede hacer alguien y que interesa contar: una vez por visita.
const DEEDS = ['learn', 'skip', 'share'], OOPS_MAX = 60, PATH_MAX = 14;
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
      v = { at: Date.now(), conns: 0, matches: 0, user: '', name: '', device: deviceOf(info.agent), place: placeOf(info.country, info.zone), source: sourceOf(info.from), fresh: false, test: isTester(c.name, c.user), sums: [], marks: [], more: {}, path: [], done: 0, wins: 0, quits: 0, first: '', running: '', games: {} };
      open.set(id, v);
      v.saved = v.test ? Promise.resolve() : count(id, v).catch(oops);
    }
    v.id = id; v.name = c.name; v.conns++; v.left = 0; c.visit = v; check(v);
  }
  const row = (v, end) => ({ n: v.name, u: v.user, p: v.place, d: v.device, at: v.at, s: Math.round((end - v.at) / 1000), m: v.matches, f: v.fresh ? 1 : 0, w: v.where || '', i: v.id.slice(0, 10), g: v.wins, q: v.quits, r: v.path });
  const tell = (v, field, n = 1) => { v.more[field] = (v.more[field] || 0) + n; }; // se apunta en la visita y se guarda todo junto al irse
  async function finish(v) {
    if (open.get(v.id) !== v) return;
    open.delete(v.id); clearTimeout(v.timer);
    await v.saved;
    if (v.test) return;
    if (v.running) quit(v); // se fue con el partido a medias
    const r = row(v, v.left || Date.now());
    // De qué aparato y de dónde vienen los que juegan y los que no.
    tell(v, 'dn:' + v.device); if (r.m) tell(v, 'dp:' + v.device);
    // El camino de quien entra por primera vez: hasta dónde llega.
    if (v.fresh) {
      tell(v, 'n:in'); tell(v, 'rn:' + v.source);
      if (r.m) { tell(v, 'n:play'); tell(v, 'rp:' + v.source); if (v.wait >= 0) { tell(v, 'n:wait', Math.min(1800, v.wait)); tell(v, 'n:waits'); } }
      if (v.done) tell(v, 'n:end'); if (v.first) tell(v, 'n:first' + v.first); if (r.m > 1) tell(v, 'n:two'); if (r.m > 2) tell(v, 'n:three'); if (r.u) tell(v, 'n:acc');
    }
    await Promise.all([...Object.entries(v.more).map(([k, n]) => bump(v, k, n)), store.push('vis:log', r, LOG_MAX, LOG_TTL), r.s > 0 ? bump(v, 'seconds', r.s) : 0, bump(v, 'ended'), r.m ? bump(v, 'played') : r.w ? bump(v, 'w:' + r.w) : 0, person(v, r)]);
  }
  // Ficha de cada persona: veces que ha venido, rato total y partidos.
  async function person(v, r) {
    const old = await store.hread('vis:people', v.id);
    if (!old && ((await store.hgetall('vis:total')).new || 0) > PEOPLE_MAX) return;
    const p = old || { first: r.at, v: 0, s: 0, m: 0 }, games = Object.assign({}, p.g); for (const k in v.games) games[k] = (games[k] || 0) + v.games[k];
    await store.hset('vis:people', v.id, { n: r.n, u: r.u || p.u || '', p: r.p, d: r.d, first: p.first, last: r.at, v: p.v + 1, s: p.s + r.s, m: p.m + r.m, i: r.i, g: games, w: (p.w || 0) + v.wins, q: (p.q || 0) + v.quits, dd: (p.dd || (p.v ? 1 : 0)) + (p.last && dayOf(new Date(p.last)) === dayOf(new Date(r.at)) ? 0 : 1) });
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
      const sport = Sports.of(m.g); if (v.running) quit(v); v.running = kind; v.sport = sport; v.games[sport] = (v.games[sport] || 0) + 1;
      if (!v.matches) v.wait = Math.round((now - v.at) / 1000);
      v.matches++;
      jobs.push(bump(v, 'matches'), bump(v, 'g:' + Sports.of(m.g)));
      if (typeof m.x === 'string' && Object.prototype.hasOwnProperty.call(Sim.MODES, m.x)) jobs.push(bump(v, 'x:' + m.x));
    }
    Promise.all(jobs).catch(oops);
  }
  // En qué pantalla está ahora: al irse queda apuntada la última.
  function at(c, where) {
    const v = c.visit; if (!v || !PLACES.includes(where)) return;
    v.where = where; if (v.path.length < PATH_MAX && v.path[v.path.length - 1] !== where) v.path.push(where);
    if (!v.more['s:' + where]) tell(v, 's:' + where);
  }
  function quit(v) { tell(v, 'e:q'); tell(v, 'eq:' + v.running); tell(v, 'gq:' + v.sport); if (!v.first) v.first = 'q'; v.quits++; v.running = ''; }
  const level = (n, good, fair) => (n <= good ? 'bien' : n <= fair ? 'regular' : 'mal');
  // Termina un partido: `r` es w (gana), l (pierde) o q (lo deja), con lo que duró, los fotogramas por segundo y la señal.
  function ended(c, m) {
    const v = c.visit; if (!v || !v.running) return; if (m.r === 'q') return quit(v);
    const won = m.r === 'w', kind = v.running, num = (n, max) => (Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0), secs = num(m.s, 1200), fps = num(m.f, 240), ms = num(m.p, 5000);
    tell(v, won ? 'e:w' : 'e:l'); tell(v, (won ? 'ew:' : 'el:') + kind); if (secs) { tell(v, 'e:s', Math.round(secs)); tell(v, 'e:n'); }
    if (fps) tell(v, 'f:' + v.device + ':' + level(-fps, -50, -30)); if (ms && (kind === 'online' || kind === 'party')) tell(v, 'l:' + level(ms, 90, 180));
    if (!v.first) v.first = won ? 'w' : 'l'; v.done++; if (won) v.wins++; v.running = '';
  }
  function did(c, what) { const v = c.visit; if (v && DEEDS.includes(what) && !v.more['a:' + what]) tell(v, 'a:' + what); }
  // Compras de la tienda: solo cosas que existen.
  function bought(c, m) {
    const v = c.visit, keys = Array.isArray(m.i) ? m.i.slice(0, 12).filter((k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(Shop.BY_KEY, k)) : []; if (!v || !keys.length || (v.buys = (v.buys || 0) + 1) > 60) return;
    tell(v, 'buys'); if (Number.isFinite(m.c) && m.c > 0) tell(v, 'spent', Math.min(100000, Math.round(m.c))); for (const k of keys) tell(v, 'i:' + k);
  }
  // Se cortó la conexión en pleno partido.
  function dropped(c) { if (c.visit) tell(c.visit, 'drop'); }
  // Un fallo del juego en el aparato de alguien: qué y dónde, sin datos de la persona. Cinco por visita como mucho.
  function oopsOf(c, m) {
    const v = c.visit, text = String(m.m || '').replace(/https?:\/\/[^\s?)]*\/([^\s/?)]*)(\?[^\s:)]*)?/g, '$1').replace(/\s+/g, ' ').slice(0, 200); if (!v || v.test || !text || (v.oops = (v.oops || 0) + 1) > 5) return;
    tell(v, 'oops'); store.push('vis:oops', { m: text, d: v.device, at: Date.now(), w: v.where || '' }, OOPS_MAX, LOG_TTL).catch(oops);
  }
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
  // Visitas por día de la semana (lunes primero) y hora, con las últimas guardadas.
  function heatOf(log) {
    const h = Array.from({ length: 7 }, () => Array(24).fill(0)), f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', hourCycle: 'h23' });
    for (const r of log) { const p = Object.fromEntries(f.formatToParts(r.at).map((q) => [q.type, q.value])), d = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday); if (d >= 0) h[d][+p.hour]++; }
    return h;
  }
  // Quién vuelve: otro día, pasada una semana, y por el día en que entró por primera vez.
  function keepOf(people, days) {
    const DAY = 86400000, now = Date.now(), first = (p) => dayOf(new Date(p.first)), last = (p) => dayOf(new Date(p.last)), today = days[days.length - 1], old = people.filter((p) => first(p) !== today), aged = people.filter((p) => now - p.first >= 7 * DAY), by = {};
    for (const p of people) { const q = by[first(p)] || (by[first(p)] = [0, 0]); q[0]++; if (last(p) !== first(p)) q[1]++; }
    return { day: [old.filter((p) => last(p) !== first(p)).length, old.length], week: [aged.filter((p) => p.last - p.first >= 7 * DAY).length, aged.length], by: days.slice(16).map((day) => [day, ...(by[day] || [0, 0])]) };
  }
  function groupOops(list) {
    const by = new Map(); for (const e of list) { const q = by.get(e.m) || { m: e.m, n: 0, at: 0, d: [], w: e.w }; q.n++; q.at = Math.max(q.at, e.at); if (!q.d.includes(e.d)) q.d.push(e.d); by.set(e.m, q); }
    return [...by.values()].sort((a, b) => b.n - a.n || b.at - a.at).slice(0, 15);
  }
  async function report() {
    const days = Array.from({ length: 30 }, (_, i) => dayOf(new Date(Date.now() - (29 - i) * 86400000)));
    const [total, all, people, errors, ...perDay] = await Promise.all([store.hgetall('vis:total').then(some), store.list('vis:log', LOG_MAX).then(real), store.hvals('vis:people').then(real), store.list('vis:oops', OOPS_MAX), ...days.map((d) => store.hgetall('vis:' + d).then(some))]);
    const now = Date.now();
    return {
      total, log: all.slice(0, 100), now, week: sumOf(perDay.slice(23)), before: sumOf(perDay.slice(16, 23)), month: sumOf(perDay),
      heat: heatOf(all), keep: keepOf(people, days), oops: groupOops(errors),
      cold: people.filter((p) => p.v >= 3 && now - p.last > 5 * 86400000).sort((a, b) => b.s - a.s).slice(0, 10).map((p) => ({ n: p.n, u: p.u, last: p.last, v: p.v, m: p.m })),
      players: { count: people.length, back: people.filter((p) => p.v > 1).length, top: people.sort((a, b) => b.s - a.s).slice(0, 30) },
      days: days.map((day, i) => ({ day, people: perDay[i].people || 0, fresh: perDay[i].new || 0, visits: perDay[i].visits || 0, matches: perDay[i].matches || 0, peak: perDay[i].peak || 0, seconds: perDay[i].seconds || 0 })).slice(16),
      online: [...open.values()].filter((v) => v.conns > 0 && !v.test).map((v) => row(v, now)).sort((a, b) => b.at - a.at).slice(0, 50),
    };
  }
  return { enter, rename, leave, played, ended, did, bought, dropped, oops: oopsOf, at, alone, plus, add, flush, report };
}

module.exports = { createVisits, isTester, placeOf, deviceOf, sourceOf };
