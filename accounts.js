'use strict';
// Cuentas y ranking semanal.
// Datos: Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN) o, sin esas variables, un archivo local.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createVisits, isTester } = require('./visits.js');
const { createLeague, createIdentity } = require('./clones.js');
const { createGifts } = require('./gifts.js');
const { createPush } = require('./push.js');
const { createClans } = require('./clans.js');
const { createCards } = require('./cards.js');
const { createTracks, CIRCUIT } = require('./tracks.js');
const { createReviews } = require('./reviews.js');
const { createRecords } = require('./records.js');
const { createReports } = require('./reports.js');
const { createBring } = require('./bring.js');
const { createSorry } = require('./sorry.js');
const { createFollow } = require('./follow.js');
const { createIdeas } = require('./ideas.js');
const { createLaps } = require('./laps.js');
const { createClips, MAX_DATA, BIG } = require('./clips.js');
const { createShowcase } = require('./showcase.js');

const env = (name) => String(process.env[name] || '').trim().replace(/^["']|["']$/g, '');
const DAY = 86400, SESSION_TTL = 180 * DAY, RANK_TTL = 30 * DAY, PAIR_CAP = 5;
const PASSWORD_MIN = 6;

// ------------------------------------------------------------ almacenamiento
function upstashStore(url, token) {
  async function run(...cmd) {
    const res = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(cmd), signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error('Upstash: ' + (data.error || res.status));
    return data.result;
  }
  return {
    remote: true,
    async get(key) { const v = await run('GET', key); return v == null ? null : JSON.parse(v); },
    async set(key, value, opts = {}) {
      const cmd = ['SET', key, JSON.stringify(value)];
      if (opts.ttl) cmd.push('EX', opts.ttl);
      if (opts.nx) cmd.push('NX');
      return (await run(...cmd)) === 'OK';
    },
    async del(key) { await run('DEL', key); },
    async hincr(key, field, n, ttl) { const v = await run('HINCRBY', key, field, n); if (ttl) await run('EXPIRE', key, ttl); return Number(v); },
    async hgetall(key) {
      const flat = (await run('HGETALL', key)) || [], out = {};
      for (let i = 0; i < flat.length; i += 2) out[flat[i]] = Number(flat[i + 1]);
      return out;
    },
    // Fichas en JSON dentro de una misma tabla.
    async hset(key, field, value) { await run('HSET', key, field, JSON.stringify(value)); },
    async hdel(key, field) { await run('HDEL', key, field); },
    async hread(key, field) { const v = await run('HGET', key, field); return v == null ? null : JSON.parse(v); },
    async hvals(key) { return ((await run('HVALS', key)) || []).map((v) => JSON.parse(v)); },
    // Lista con lo más nuevo primero y un máximo de elementos.
    async push(key, value, max, ttl) { await run('LPUSH', key, JSON.stringify(value)); await run('LTRIM', key, 0, max - 1); await run('EXPIRE', key, ttl); },
    async list(key, n) { return ((await run('LRANGE', key, 0, n - 1)) || []).map((v) => JSON.parse(v)); },
  };
}

function fileStore(dir) {
  const file = path.join(dir, 'accounts.json');
  let db = { kv: {}, h: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (raw.kv) db = { kv: raw.kv, h: raw.h || {} };
    else for (const [name, u] of Object.entries(raw.users || {})) { // formato antiguo
      db.kv['user:' + name] = { v: { username: name, password: u.password, createdAt: u.createdAt, sv: 1 } };
      db.kv['profile:' + name] = { v: u.profile || {} };
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error('No se pudieron cargar las cuentas:', e.message); }
  const save = () => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(db), { mode: 0o600 });
    fs.renameSync(file + '.tmp', file);
  };
  const live = (key) => { const e = db.kv[key]; if (e && e.exp && e.exp < Date.now()) { delete db.kv[key]; return null; } return e || null; };
  return {
    remote: false,
    async get(key) { const e = live(key); return e ? JSON.parse(JSON.stringify(e.v)) : null; },
    async set(key, value, opts = {}) {
      if (opts.nx && live(key)) return false;
      db.kv[key] = { v: value, exp: opts.ttl ? Date.now() + opts.ttl * 1000 : 0 }; save(); return true;
    },
    async del(key) { delete db.kv[key]; save(); },
    async hincr(key, field, n) { const h = db.h[key] || (db.h[key] = {}); h[field] = (h[field] || 0) + n; save(); return h[field]; },
    async hgetall(key) { return Object.assign({}, db.h[key]); },
    async hset(key, field, value) { (db.h[key] || (db.h[key] = {}))[field] = value; save(); },
    async hdel(key, field) { if (db.h[key]) { delete db.h[key][field]; save(); } },
    async hread(key, field) { const h = db.h[key]; return h && h[field] ? Object.assign({}, h[field]) : null; },
    async hvals(key) { return Object.values(db.h[key] || {}); },
    async push(key, value, max) { const e = live(key); db.kv[key] = { v: [value].concat(e ? e.v : []).slice(0, max), exp: 0 }; save(); },
    async list(key, n) { const e = live(key); return e ? e.v.slice(0, n) : []; },
  };
}

// ------------------------------------------------------------------ fechas
// Fecha en España; la semana empieza el lunes.
function madridDay(now = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
function weekOf(now = new Date(), offset = 0) {
  const d = new Date(madridDay(now) + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + offset * 7);
  return { id: d.toISOString().slice(0, 10), daysLeft: 7 - dow };
}

// ------------------------------------------------------------------ API
function createAccounts({ dataDir, leagueMinMatch, notify, tellId }) {
  const url = env('UPSTASH_REDIS_REST_URL').replace(/\/+$/, ''), token = env('UPSTASH_REDIS_REST_TOKEN');
  const store = url && token ? upstashStore(url, token) : fileStore(dataDir);

  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') });
  const verifyPassword = (password, data) => !!data && crypto.timingSafeEqual(Buffer.from(hashPassword(password, data.salt).hash, 'hex'), Buffer.from(data.hash, 'hex'));
  const normalizeUsername = (v) => String(v || '').trim().toLowerCase();

  // Límite de intentos en memoria: como mucho `max` cada `seconds`.
  const hits = new Map();
  function allow(key, max, seconds) {
    const now = Date.now(), list = (hits.get(key) || []).filter((t) => now - t < seconds * 1000);
    if (list.length >= max) { hits.set(key, list); return false; }
    list.push(now); hits.set(key, list); return true;
  }
  setInterval(() => { const old = Date.now() - 3600000; for (const [k, v] of hits) if (!v.some((t) => t > old)) hits.delete(k); }, 600000).unref();

  const visits = createVisits({ store, dayOf: madridDay, allow });

  class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
  const need = (ok, status, message) => { if (!ok) throw new Fail(status, message); };
  const checkPassword = (p) => need(p.length >= PASSWORD_MIN && p.length <= 100, 400, 'La contraseña debe tener al menos ' + PASSWORD_MIN + ' caracteres.');

  async function session(user) {
    const t = crypto.randomBytes(32).toString('hex');
    await store.set('sess:' + sha(t), { u: user.username, v: user.sv }, { ttl: SESSION_TTL });
    return t;
  }
  async function userOfToken(t) {
    if (!/^[a-f0-9]{64}$/.test(t || '')) return null;
    const s = await store.get('sess:' + sha(t));
    if (!s) return null;
    const user = await store.get('user:' + s.u);
    return user && user.sv === s.v ? user : null;
  }
  const saveUser = (user) => store.set('user:' + user.username, user);
  // La nota del cromo sale de los partidos contados y de los 10 últimos. Una página antigua, o un aparato que se quedó atrás, no los puede borrar.
  function keepForm(old, now) {
    const a = old.shop && old.shop.stats, b = now.shop && now.shop.stats, behind = a && b && (Number(a.matches) || 0) > (Number(b.matches) || 0); if (!now.progress || typeof now.progress !== 'object') return;
    if (old.progress && old.progress.form && (behind || !now.progress.form)) now.progress.form = old.progress.form;
    if (behind) for (const k of ['matches', 'wins', 'threes', 'dunks', 'blocks']) b[k] = Math.max(Number(a[k]) || 0, Number(b[k]) || 0);
  }
  const profileOf = async (user) => (await store.get('profile:' + user.username)) || {};
  const info = (user) => ({ username: user.username, createdAt: user.createdAt });

  // Tablas de la semana: puntos (3 por ganar, 1 por jugar), victorias, triples, mates y tapones.
  const BOARDS = ['points', 'wins', 'threes', 'dunks', 'blocks'], PRIZES = [1000, 500, 250];
  const boardCache = new Map(); // evita leer las mismas tablas en cada visita
  async function board(week, name, ttl) {
    const key = 'rank:' + week + ':' + name, hit = boardCache.get(key);
    if (hit && hit.exp > Date.now()) return hit.rows;
    const rows = Object.entries(await store.hgetall(key)).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (boardCache.size > 40) boardCache.clear();
    boardCache.set(key, { rows, exp: Date.now() + ttl });
    return rows;
  }
  // Puesto con empates: dos jugadores con la misma marca comparten posición.
  const placeOf = (rows, name) => { const me = rows.find((r) => r[0] === name); return me ? rows.findIndex((r) => r[1] === me[1]) + 1 : 0; };
  async function lastPrize(user) {
    const week = weekOf(new Date(), -1).id, pos = user ? placeOf(await board(week, 'points', 600000), user.username) : 0;
    const coins = PRIZES[pos - 1] || 0;
    return coins && !(await store.get('prize:' + week + ':' + user.username)) ? { pos, coins, week } : null;
  }
  async function ranking(user) {
    const now = weekOf(), prev = weekOf(new Date(), -1).id;
    const [cur, last] = await Promise.all([Promise.all(BOARDS.map((b) => board(now.id, b, 15000))), Promise.all(BOARDS.map((b) => board(prev, b, 600000)))]);
    const leaders = (rows) => rows.filter((e) => e[1] === rows[0][1]).map((e) => e[0]);
    const champs = Object.fromEntries(BOARDS.map((b, i) => [b, leaders(last[i])]));
    const mine = {};
    if (user) BOARDS.forEach((b, i) => {
      const pos = placeOf(cur[i], user.username), value = pos ? cur[i].find((r) => r[0] === user.username)[1] : 0;
      const above = cur[i].filter((r) => r[1] > value).pop();
      mine[b] = { pos, value, gap: above ? above[1] - value : 0, above: above ? above[0] : '' };
    });
    return Object.assign({
      week: now.id, daysLeft: now.daysLeft, prizes: PRIZES, players: cur[0].length, mine: user ? mine : null,
      last: Object.fromEntries(BOARDS.map((b) => [b, champs[b].slice(0, 3)])), podium: last[0].slice(0, 3),
      champion: !!user && BOARDS.some((b) => champs[b].includes(user.username)), prize: await lastPrize(user),
    }, Object.fromEntries(BOARDS.map((b, i) => [b, cur[i].slice(0, 10)])));
  }

  // Partido online terminado. players: [{user, side, threes, dunks, blocks}]. Solo cuenta entre cuentas distintas.
  async function recordMatch(players, winner) {
    const week = weekOf().id, day = madridDay();
    const seen = new Set();
    for (const p of players) {
      if (!p.user || seen.has(p.user)) continue;
      seen.add(p.user);
      const rivals = players.filter((o) => o.side !== p.side && o.user && o.user !== p.user).map((o) => o.user).sort();
      if (!rivals.length) continue;
      const times = await store.hincr('pair:' + day, p.user + '>' + rivals.join('+'), 1, 2 * DAY);
      if (times > PAIR_CAP) continue;
      if (p.side === winner) await clans.won(p.user);
      const win = p.side === winner, gains = { points: win ? 3 : 1, wins: win ? 1 : 0, threes: p.threes, dunks: p.dunks, blocks: p.blocks };
      for (const b of BOARDS) if (gains[b] > 0) await store.hincr('rank:' + week + ':' + b, p.user, gains[b], RANK_TTL);
    }
    for (const b of BOARDS) boardCache.delete('rank:' + week + ':' + b);
  }

  // Historial entre dos jugadores (cuenta o dispositivo). Se guarda un año desde el último partido.
  const pairOf = (a, b) => ({ key: 'h2h:' + sha([a, b].sort().join('|')), flip: a > b });
  async function history(a, b) {
    if (!a || !b || a === b) return null;
    const { key, flip } = pairOf(a, b), h = await store.hgetall(key), wins = [h.x || 0, h.y || 0];
    return flip ? wins.reverse() : wins;
  }
  async function addHistory(a, b, winner) { // winner: 0 gana a, 1 gana b
    if (!a || !b || a === b) return null;
    const { key, flip } = pairOf(a, b);
    await store.hincr(key, (winner === 0) !== flip ? 'x' : 'y', 1, 365 * DAY);
    return history(a, b);
  }

  const routes = {
    'GET status': async () => ({ persistent: store.remote || !process.env.RENDER }),
    'GET ranking': async ({ user }) => ranking(user),
    'POST register': async ({ body, ip }) => {
      const username = normalizeUsername(body.username), password = String(body.password || '');
      need(/^[a-z0-9_-]{3,24}$/.test(username), 400, 'El nombre debe tener 3-24 caracteres: letras, números, _ o -.');
      checkPassword(password);
      need(allow('reg:' + ip, 40, 3600), 429, 'Demasiadas cuentas nuevas. Prueba más tarde.');
      const user = { username, password: hashPassword(password), createdAt: Date.now(), sv: 1 };
      need(await store.set('user:' + username, user, { nx: true }), 409, 'Ese nombre de usuario ya existe.');
      await store.set('profile:' + username, body.profile || {});
      if (!isTester(username)) visits.add('accounts').catch(() => {});
      return Object.assign({ status: 201, token: await session(user), profile: body.profile || {} }, info(user));
    },
    'POST login': async ({ body, ip }) => {
      const username = normalizeUsername(body.username);
      need(allow('login:' + ip + ':' + username, 10, 600) && allow('login:' + username, 30, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      const user = username ? await store.get('user:' + username) : null;
      need(user && verifyPassword(String(body.password || ''), user.password), 401, 'Nombre o contraseña incorrectos.');
      return Object.assign({ token: await session(user), profile: await profileOf(user) }, info(user));
    },
    'GET profile': async ({ user }) => Object.assign({ profile: await profileOf(user) }, info(user)),
    'PUT profile': async ({ body, user }) => {
      need(body.profile && typeof body.profile === 'object', 400, 'Perfil inválido.');
      const old = await profileOf(user), had = old.progress, now = body.profile.progress; // una pestaña antigua no puede borrar la carrera con historia
      if (had && had.career && had.career.v === 2 && now && typeof now === 'object' && !(now.career && now.career.v === 2)) now.career = had.career;
      keepForm(old, body.profile); await store.set('profile:' + user.username, body.profile);
      return { ok: true };
    },
    'POST ranking-prize': async ({ user }) => {
      const prize = await lastPrize(user);
      need(prize, 409, 'No tienes ningún premio pendiente.');
      need(await store.set('prize:' + prize.week + ':' + user.username, 1, { nx: true, ttl: RANK_TTL }), 409, 'Ese premio ya está cobrado.');
      return prize;
    },
    // Panel de visitas: solo para el dueño, que es la primera cuenta que lo abre (o STATS_OWNER).
    'GET stats': async ({ user }) => {
      const fixed = normalizeUsername(env('STATS_OWNER'));
      let owner = fixed || await store.get('stats:owner'), claimed = false;
      if (!owner) { claimed = await store.set('stats:owner', user.username, { nx: true }); owner = claimed ? user.username : await store.get('stats:owner'); }
      need(owner === user.username, 403, 'Este panel es solo para el dueño del juego.');
      const [seen, plus, stars, bad] = await Promise.all([visits.report(), ideas.report(), reviews.report(), reports.report()]);
      return Object.assign({ claimed, owner, ideas: plus, reviews: stars, reports: bad }, seen);
    },
    'GET me': async ({ user }) => info(user),
    'POST logout': async ({ token: t }) => { await store.del('sess:' + sha(t)); return { ok: true }; },
    'POST logout-all': async ({ user }) => { user.sv++; await saveUser(user); return { token: await session(user) }; },
    'POST password': async ({ body, user }) => {
      need(allow('pass:' + user.username, 10, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      need(verifyPassword(String(body.current || ''), user.password), 403, 'La contraseña actual no es correcta.');
      const next = String(body.password || '');
      checkPassword(next);
      user.password = hashPassword(next); user.sv++;
      await saveUser(user);
      return { token: await session(user) };
    },
  };
  const cards = createCards({ store, allow, need, identify: createIdentity(need), dayOf: madridDay });
  Object.assign(routes, cards.routes, createLeague({ store, allow, need, weekOf, minMatch: leagueMinMatch, beat: cards.beat }));
  const follow = createFollow({ store, allow, need, identify: createIdentity(need) }); Object.assign(routes, follow.routes);
  Object.assign(routes, createBring({ store, allow, need, identify: createIdentity(need), tell: tellId }).routes);
  const tracks = createTracks({ store, allow, need, identify: createIdentity(need), follow });
  const circuits = createTracks({ store, allow, need, identify: createIdentity(need), follow }, CIRCUIT);
  Object.assign(routes, tracks.routes, circuits.routes);
  const ideas = createIdeas({ store, allow, need, identify: createIdentity(need) });
  Object.assign(routes, ideas.routes);
  const reviews = createReviews({ store, allow, need, identify: createIdentity(need), isOwner: async (u) => (normalizeUsername(env('STATS_OWNER')) || await store.get('stats:owner')) === u.username });
  Object.assign(routes, reviews.routes);
  const reports = createReports({ store, allow, need, isOwner: async (u) => (normalizeUsername(env('STATS_OWNER')) || await store.get('stats:owner')) === u.username });
  const records = createRecords({ store }); Object.assign(routes, reports.routes, records.routes);
  Object.assign(routes, createLaps({ store, allow, need, identify: createIdentity(need), friends: (u) => friends(u) }).routes);
  Object.assign(routes, createGifts({ store, allow, need, friends: (u) => friends(u), notify, tell: (...a) => push.tell(...a) }).routes);
  const push = createPush({ store, allow, need }); Object.assign(routes, push.routes);
  const clans = createClans({ store, allow, need, weekOf, dayOf: madridDay }); Object.assign(routes, clans.routes);
  const clips = createClips({ store, allow, need, friends: (u) => friends(u), notify, weekOf, isOwner: async (u) => u === (normalizeUsername(env('STATS_OWNER')) || await store.get('stats:owner')) }), show = createShowcase({ store, allow, need, pins: clips.pins, wins: clips.wins, rating: async (u) => { const c = await store.hread('league:clones', 'u:' + u); return (c && c.r) || 0; } });
  Object.assign(routes, clips.routes, show.routes);
  const PRIVATE = new Set(['GET profile', 'PUT profile', 'GET me', 'POST logout', 'POST logout-all', 'POST password', 'POST ranking-prize', 'GET stats']);

  function readJson(req, max) {
    return new Promise((resolve, reject) => {
      const chunks = []; let size = 0;
      req.on('data', (c) => { size += c.length; if (size <= max) chunks.push(c); });
      req.on('end', () => {
        if (size > max) return reject(new Fail(413, 'Datos demasiado grandes.'));
        try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); resolve(v && typeof v === 'object' ? v : {}); }
        catch (e) { reject(new Fail(400, 'Datos inválidos.')); }
      });
      req.on('error', reject);
    });
  }

  // Devuelve true si la petición era de la API.
  function handle(req, res, pathname) {
    const match = pathname === '/api/ranking' ? 'ranking' : (/^\/api\/account\/([a-z-]+)$/.exec(pathname) || [])[1];
    if (!match) return false;
    const name = req.method + ' ' + match;
    const reply = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
    (async () => {
      const route = Object.prototype.hasOwnProperty.call(routes, name) ? routes[name] : null;
      need(route, 404, 'No existe.');
      const body = req.method === 'GET' ? {} : await readJson(req, BIG.has(name) ? MAX_DATA + 2000 : 65536); // un clip es lo único grande que se sube
      const t = String(req.headers.authorization || '').replace(/^Bearer /, '');
      const user = t ? await userOfToken(t) : null;
      need(user || !PRIVATE.has(name), 401, 'Sesión caducada. Vuelve a entrar.');
      const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const out = await route({ body, user, token: t, device: String(req.headers['x-device'] || ''), ip: forwarded || req.socket.remoteAddress || '' });
      const status = out.status || 200; delete out.status;
      reply(status, out);
    })().catch((e) => {
      if (e instanceof Fail) return reply(e.status, { error: e.message });
      console.error('Cuentas:', e.message);
      reply(503, { error: 'El servidor de cuentas no responde. Prueba en un momento.' });
    });
    return true;
  }

  if (process.env.RENDER && !store.remote) console.warn('AVISO: sin UPSTASH_REDIS_REST_URL/TOKEN las cuentas se pierden en cada despliegue.');
  // Amigos: dos cuentas que se han aceptado. Cada una guarda su lista (hasta 100).
  const friends = async (user) => { const list = await store.get('friends:' + user); return Array.isArray(list) ? list : []; };
  let friendJob = Promise.resolve(); // de uno en uno, para que dos cambios a la vez no se pisen
  function befriend(a, b, on) {
    const job = async () => { for (const [x, y] of [[a, b], [b, a]]) { const list = (await friends(x)).filter((u) => u !== y); if (on) list.push(y); await store.set('friends:' + x, list.slice(-100)); } };
    friendJob = friendJob.then(job, job); return friendJob;
  }
  // Peticiones de amistad sin contestar: esperan a que la otra persona entre.
  const ASK_MAX = 30, ASK_DAYS = 30 * 86400000, askKey = (user) => 'friendask:' + user;
  const friendAsks = {
    exists: async (user) => /^[a-z0-9_.-]{1,24}$/.test(user) && !!(await store.get('user:' + user)),
    async list(user) { const all = await store.hvals(askKey(user)), ok = all.filter((q) => q && q.u && Date.now() - q.at < ASK_DAYS); for (const q of all) if (q && q.u && !ok.includes(q)) await store.hdel(askKey(user), q.u); return ok.sort((x, y) => x.at - y.at); },
    async add(user, from, name) { const l = await friendAsks.list(user); if (l.length >= ASK_MAX && !l.some((q) => q.u === from)) return false; await store.hset(askKey(user), from, { u: from, n: name, at: Date.now() }); return true; },
    drop: (user, from) => store.hdel(askKey(user), from),
  };
  return { friendAsks, push: push.tell, canPush: push.has, clanPlay: clans.played, friends, befriend, handle, userOfToken, recordMatch, ranking, history, addHistory, visits, track: tracks.load, circuit: circuits.load, showcase: show.load, cards: cards.match, cardRow: cards.row, record: records.record, report: reports.add, sorry: createSorry({ store }) };
}

module.exports = { createAccounts, weekOf };
