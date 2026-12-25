'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const { createAccounts } = require('../accounts.js');
const Goals = require('../public/goals.js');
const Pass = require('../public/pass.js');

const mails = [], redis = new Map();
const listen = (handler) => new Promise((res) => { const s = http.createServer(handler).listen(0, () => res(s)); });
const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => res(JSON.parse(b || '{}'))); });

// Upstash de mentira: los comandos que usa accounts.js.
function command([op, key, ...args]) {
  if (op === 'GET') return redis.has(key) ? redis.get(key) : null;
  if (op === 'SET') { if (args.includes('NX') && redis.has(key)) return null; redis.set(key, args[0]); return 'OK'; }
  if (op === 'DEL') { redis.delete(key); return 1; }
  if (op === 'HINCRBY') { const h = redis.get(key) || {}; h[args[0]] = (h[args[0]] || 0) + Number(args[1]); redis.set(key, h); return h[args[0]]; }
  if (op === 'HGETALL') return Object.entries(redis.get(key) || {}).flat().map(String);
  return 1;
}

async function scenario(remote) {
  redis.clear(); mails.length = 0;
  const fake = await listen(async (req, res) => {
    const body = await readBody(req);
    if (req.url === '/mail') { mails.push(body); res.end('{}'); } else res.end(JSON.stringify({ result: command(body) }));
  });
  const base = 'http://127.0.0.1:' + fake.address().port;
  Object.assign(process.env, { BREVO_API_KEY: 'k', MAIL_FROM: 'a@b.es', BREVO_URL: base + '/mail', UPSTASH_REDIS_REST_URL: remote ? base : '', UPSTASH_REDIS_REST_TOKEN: remote ? 't' : '' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const accounts = createAccounts({ dataDir: dir });
  const server = await listen((req, res) => { if (!accounts.handle(req, res, req.url)) { res.writeHead(404); res.end(); } });
  const call = async (p, body, token, method) => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + p, { method: method || (body ? 'POST' : 'GET'), headers: token ? { Authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) });
    return Object.assign(await r.json(), { http: r.status });
  };
  const code = () => /(\d{6})/.exec(mails[mails.length - 1].subject)[1];

  const reg = await call('account/register', { username: 'Pablo', password: 'secreto1', profile: { name: 'P' } });
  assert.strictEqual(reg.http, 201);
  assert.strictEqual((await call('account/register', { username: 'pablo', password: 'secreto1' })).http, 409);
  assert.strictEqual((await call('account/register', { username: 'otro', password: '123' })).http, 400);
  let token = reg.token;
  assert.strictEqual((await call('account/profile', { profile: { name: 'Q' } }, token, 'PUT')).http, 200);
  assert.strictEqual((await call('account/profile', null, token)).profile.name, 'Q');

  // Correo: hace falta la contraseña y el código.
  assert.strictEqual((await call('account/email', { email: 'p@x.es', password: 'mal' }, token)).http, 403);
  assert.strictEqual((await call('account/email', { email: 'p@x.es', password: 'secreto1' }, token)).pendingEmail, 'p@x.es');
  assert.strictEqual((await call('account/email-verify', { code: 'abc' }, token)).http, 400);
  assert.strictEqual((await call('account/email-verify', { code: code() }, token)).email, 'p@x.es');

  const changed = await call('account/password', { current: 'secreto1', password: 'secreto2' }, token);
  assert.strictEqual((await call('account/me', null, token)).http, 401, 'la sesión antigua se cierra');
  assert.strictEqual((await call('account/me', null, changed.token)).http, 200);
  assert.strictEqual((await call('account/login', { username: 'p@x.es', password: 'secreto2' })).http, 200);

  // Recuperación: misma respuesta para cuentas que no existen.
  const before = mails.length;
  assert.strictEqual((await call('account/forgot', { username: 'nadie' })).http, 200);
  assert.strictEqual(mails.length, before);
  await call('account/forgot', { username: 'pablo' });
  for (let i = 0; i < 50 && mails.length === before; i++) await new Promise((r) => setTimeout(r, 10));
  const c = code();
  const reset = await call('account/reset', { username: 'pablo', code: c, password: 'secreto3' });
  assert.strictEqual(reset.http, 200);
  assert.strictEqual((await call('account/reset', { username: 'pablo', code: c, password: 'secreto4' })).http, 400, 'un solo uso');
  token = reset.token;

  // Ranking: solo entre cuentas distintas y con tope diario por rival.
  await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 3 }, { user: '', side: 1, threes: 9 }], 0);
  await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 3 }, { user: 'pablo', side: 1, threes: 9 }], 0);
  assert.deepStrictEqual((await call('ranking')).wins, []);
  for (let i = 0; i < 8; i++) await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 1 }, { user: 'ana', side: 1, threes: 0 }], 0);
  const rank = await call('ranking', null, token);
  assert.deepStrictEqual(rank.wins, [['pablo', 5]]);
  assert.deepStrictEqual(rank.threes, [['pablo', 5]]);
  assert.strictEqual(rank.champion, false);

  if (!remote) { // sobrevive a un reinicio
    const again = createAccounts({ dataDir: dir });
    assert.strictEqual((await again.userOfToken(token)).username, 'pablo');
  }
  server.close(); fake.close(); fs.rmSync(dir, { recursive: true, force: true });
}

test('cuentas, correo y ranking con archivo local', () => scenario(false));
test('cuentas, correo y ranking con Upstash', () => scenario(true));

test('logros y carrera', () => {
  const p = Goals.normalize(null, { wins: 9 });
  const fresh = Goals.applyMatch(p, { win: true, sport: 'basketball', stats: {} });
  assert.deepStrictEqual(fresh.map((a) => a.id), ['first', 'wins10', 'clean1']);
  assert.strictEqual(Goals.beat(p, 1), null);
  assert.strictEqual(Goals.beat(p, 0), Goals.CAREER[0]);
  for (const x of [...Goals.ACHIEVEMENTS, ...Goals.CAREER]) if (x.title) assert.ok(Pass.BY_KEY['title:' + x.title], x.title);
  assert.ok(Pass.BY_KEY['title:weekly']);
});
