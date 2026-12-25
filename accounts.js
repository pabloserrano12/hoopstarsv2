'use strict';
// Cuentas, recuperación por correo y ranking semanal.
// Datos: Upstash Redis (UPSTASH_REDIS_REST_URL/TOKEN) o, sin esas variables, un archivo local.
// Correo: Brevo por HTTPS (BREVO_API_KEY y MAIL_FROM). Render gratis bloquea SMTP.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const env = (name) => String(process.env[name] || '').trim().replace(/^["']|["']$/g, '');
const DAY = 86400, SESSION_TTL = 180 * DAY, CODE_TTL = 15 * 60, RANK_TTL = 30 * DAY, PAIR_CAP = 5;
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

// ------------------------------------------------------------------ correo
async function sendCode(to, username, code, purpose) {
  const what = purpose === 'reset' ? 'cambiar tu contraseña' : 'confirmar tu correo';
  const res = await fetch(env('BREVO_URL') || 'https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Hoop Stars', email: env('MAIL_FROM') }, to: [{ email: to }],
      subject: code + ' es tu código de Hoop Stars',
      textContent: 'Hola ' + username + ':\n\nTu código para ' + what + ' es ' + code + '. Caduca en 15 minutos.\n\nSi no lo has pedido tú, no hagas nada.',
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Brevo ' + res.status + ' ' + (await res.text()).slice(0, 200));
}

// ------------------------------------------------------------------ API
function createAccounts({ dataDir }) {
  const url = env('UPSTASH_REDIS_REST_URL').replace(/\/+$/, ''), token = env('UPSTASH_REDIS_REST_TOKEN');
  const store = url && token ? upstashStore(url, token) : fileStore(dataDir);
  const mailOn = () => !!(env('BREVO_API_KEY') && env('MAIL_FROM'));

  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') });
  const verifyPassword = (password, data) => !!data && crypto.timingSafeEqual(Buffer.from(hashPassword(password, data.salt).hash, 'hex'), Buffer.from(data.hash, 'hex'));
  const normalizeUsername = (v) => String(v || '').trim().toLowerCase();
  const normalizeEmail = (v) => { const e = String(v || '').trim().toLowerCase(); return e.length <= 120 && /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/.test(e) ? e : ''; };

  // Límite de intentos en memoria: como mucho `max` cada `seconds`.
  const hits = new Map();
  function allow(key, max, seconds) {
    const now = Date.now(), list = (hits.get(key) || []).filter((t) => now - t < seconds * 1000);
    if (list.length >= max) { hits.set(key, list); return false; }
    list.push(now); hits.set(key, list); return true;
  }
  setInterval(() => { const old = Date.now() - 3600000; for (const [k, v] of hits) if (!v.some((t) => t > old)) hits.delete(k); }, 600000).unref();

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
  const profileOf = async (user) => (await store.get('profile:' + user.username)) || {};
  const info = (user) => ({ username: user.username, createdAt: user.createdAt, email: user.email || '', pendingEmail: user.pendingEmail || '' });

  async function issueCode(user, purpose, email, ip) {
    need(mailOn(), 503, 'El envío de correos todavía no está activado en el servidor.');
    need(allow('mail-min:' + purpose + user.username, 1, 60), 429, 'Espera un minuto antes de pedir otro código.');
    need(allow('mail-user:' + user.username, 5, 3600) && allow('mail-ip:' + ip, 10, 3600) && allow('mail-to:' + email, 5, 3600) && allow('mail-all', 250, DAY), 429, 'Demasiados correos. Prueba más tarde.');
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await store.set('code:' + purpose + ':' + user.username, { hash: sha(code), email, exp: Date.now() + CODE_TTL * 1000, tries: 0 }, { ttl: CODE_TTL });
    try { await sendCode(email, user.username, code, purpose); }
    catch (e) { console.error(e.message); throw new Fail(502, 'No se pudo enviar el correo. Prueba más tarde.'); }
  }
  async function useCode(username, purpose, code) {
    const bad = 'Código incorrecto o caducado.', key = 'code:' + purpose + ':' + username;
    need(allow('code:' + purpose + username, 10, CODE_TTL), 429, 'Demasiados intentos. Espera un rato.');
    const data = await store.get(key);
    need(data && data.exp > Date.now(), 400, bad);
    if (data.hash !== sha(String(code || '').trim())) {
      data.tries++;
      if (data.tries >= 5) await store.del(key);
      else await store.set(key, data, { ttl: Math.max(1, Math.ceil((data.exp - Date.now()) / 1000)) });
      throw new Fail(400, bad);
    }
    await store.del(key);
    return data;
  }

  async function ranking(user) {
    const now = weekOf(), prev = weekOf(new Date(), -1);
    const [wins, threes, lastWins, lastThrees] = await Promise.all(
      [now.id + ':wins', now.id + ':threes', prev.id + ':wins', prev.id + ':threes'].map((k) => store.hgetall('rank:' + k)));
    const top = (h) => Object.entries(h).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const leaders = (h) => { const list = top(h); return list.filter((e) => e[1] === list[0][1]).map((e) => e[0]); };
    const champs = [leaders(lastWins), leaders(lastThrees)];
    return {
      week: now.id, daysLeft: now.daysLeft,
      wins: top(wins).slice(0, 10), threes: top(threes).slice(0, 10),
      mine: user ? { wins: wins[user.username] || 0, threes: threes[user.username] || 0 } : null,
      last: { wins: champs[0].slice(0, 3), threes: champs[1].slice(0, 3) },
      champion: !!user && champs.some((list) => list.includes(user.username)),
    };
  }

  // Partido online terminado. players: [{user, side, threes}]. Solo cuenta entre cuentas distintas.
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
      if (p.side === winner) await store.hincr('rank:' + week + ':wins', p.user, 1, RANK_TTL);
      if (p.threes > 0) await store.hincr('rank:' + week + ':threes', p.user, p.threes, RANK_TTL);
    }
  }

  const routes = {
    'GET status': async () => ({ persistent: store.remote || !process.env.RENDER, email: mailOn() }),
    'GET ranking': async ({ user }) => ranking(user),
    'POST register': async ({ body, ip }) => {
      const username = normalizeUsername(body.username), password = String(body.password || '');
      need(/^[a-z0-9_-]{3,24}$/.test(username), 400, 'El nombre debe tener 3-24 caracteres: letras, números, _ o -.');
      checkPassword(password);
      need(allow('reg:' + ip, 10, 3600), 429, 'Demasiadas cuentas nuevas. Prueba más tarde.');
      const user = { username, password: hashPassword(password), createdAt: Date.now(), sv: 1 };
      need(await store.set('user:' + username, user, { nx: true }), 409, 'Ese nombre de usuario ya existe.');
      await store.set('profile:' + username, body.profile || {});
      return Object.assign({ status: 201, token: await session(user), profile: body.profile || {} }, info(user));
    },
    'POST login': async ({ body, ip }) => {
      let username = normalizeUsername(body.username);
      if (username.includes('@')) username = (await store.get('email:' + username)) || '';
      need(allow('login:' + ip + ':' + username, 10, 600) && allow('login:' + username, 30, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      const user = username ? await store.get('user:' + username) : null;
      need(user && verifyPassword(String(body.password || ''), user.password), 401, 'Nombre o contraseña incorrectos.');
      return Object.assign({ token: await session(user), profile: await profileOf(user) }, info(user));
    },
    'GET profile': async ({ user }) => Object.assign({ profile: await profileOf(user) }, info(user)),
    'PUT profile': async ({ body, user }) => {
      need(body.profile && typeof body.profile === 'object', 400, 'Perfil inválido.');
      await store.set('profile:' + user.username, body.profile);
      return { ok: true };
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
    'POST email': async ({ body, user, ip }) => {
      need(allow('pass:' + user.username, 10, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      need(verifyPassword(String(body.password || ''), user.password), 403, 'La contraseña no es correcta.');
      const email = normalizeEmail(body.email);
      need(email, 400, 'Ese correo no parece válido.');
      const owner = await store.get('email:' + email);
      need(!owner || owner === user.username, 409, 'Ese correo ya está en otra cuenta.');
      await issueCode(user, 'verify', email, ip);
      user.pendingEmail = email;
      await saveUser(user);
      return info(user);
    },
    'POST email-verify': async ({ body, user }) => {
      const data = await useCode(user.username, 'verify', body.code);
      const owner = await store.get('email:' + data.email);
      need(!owner || owner === user.username, 409, 'Ese correo ya está en otra cuenta.');
      if (user.email && user.email !== data.email) await store.del('email:' + user.email);
      await store.set('email:' + data.email, user.username);
      user.email = data.email; delete user.pendingEmail;
      await saveUser(user);
      return info(user);
    },
    'POST email-remove': async ({ body, user }) => {
      need(allow('pass:' + user.username, 10, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      need(verifyPassword(String(body.password || ''), user.password), 403, 'La contraseña no es correcta.');
      if (user.email) await store.del('email:' + user.email);
      await store.del('code:reset:' + user.username);
      await store.del('code:verify:' + user.username);
      delete user.email; delete user.pendingEmail;
      await saveUser(user);
      return info(user);
    },
    // Responde igual exista o no la cuenta, para no revelar quién está registrado.
    'POST forgot': async ({ body, ip }) => {
      need(mailOn(), 503, 'La recuperación por correo todavía no está activada.');
      need(allow('forgot:' + ip, 8, 3600), 429, 'Demasiados intentos. Prueba más tarde.');
      let username = normalizeUsername(body.username);
      if (username.includes('@')) username = (await store.get('email:' + username)) || '';
      const user = username ? await store.get('user:' + username) : null;
      if (user && user.email) issueCode(user, 'reset', user.email, ip).catch((e) => console.error(e.message));
      return { ok: true };
    },
    'POST reset': async ({ body, ip }) => {
      let username = normalizeUsername(body.username);
      if (username.includes('@')) username = (await store.get('email:' + username)) || '';
      need(allow('reset:' + ip, 20, 900), 429, 'Demasiados intentos. Espera unos minutos.');
      const password = String(body.password || '');
      checkPassword(password);
      const user = username ? await store.get('user:' + username) : null;
      need(user, 400, 'Código incorrecto o caducado.');
      await useCode(user.username, 'reset', body.code);
      user.password = hashPassword(password); user.sv++;
      await saveUser(user);
      return Object.assign({ token: await session(user), profile: await profileOf(user) }, info(user));
    },
  };
  const PRIVATE = new Set(['GET profile', 'PUT profile', 'GET me', 'POST logout', 'POST logout-all', 'POST password', 'POST email', 'POST email-verify', 'POST email-remove']);

  function readJson(req) {
    return new Promise((resolve, reject) => {
      const chunks = []; let size = 0;
      req.on('data', (c) => { size += c.length; if (size <= 65536) chunks.push(c); });
      req.on('end', () => {
        if (size > 65536) return reject(new Fail(413, 'Datos demasiado grandes.'));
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
      const body = req.method === 'GET' ? {} : await readJson(req);
      const t = String(req.headers.authorization || '').replace(/^Bearer /, '');
      const user = t ? await userOfToken(t) : null;
      need(user || !PRIVATE.has(name), 401, 'Sesión caducada. Vuelve a entrar.');
      const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const out = await route({ body, user, token: t, ip: forwarded || req.socket.remoteAddress || '' });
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
  return { handle, userOfToken, recordMatch, ranking };
}

module.exports = { createAccounts, weekOf };
