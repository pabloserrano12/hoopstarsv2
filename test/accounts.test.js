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

const redis = new Map();
const listen = (handler) => new Promise((res) => { const s = http.createServer(handler).listen(0, () => res(s)); });
const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => res(JSON.parse(b || '{}'))); });

// Upstash de mentira: los comandos que usa accounts.js.
function command([op, key, ...args]) {
  if (op === 'GET') return redis.has(key) ? redis.get(key) : null;
  if (op === 'SET') { if (args.includes('NX') && redis.has(key)) return null; redis.set(key, args[0]); return 'OK'; }
  if (op === 'DEL') { redis.delete(key); return 1; }
  if (op === 'HINCRBY') { const h = redis.get(key) || {}; h[args[0]] = (h[args[0]] || 0) + Number(args[1]); redis.set(key, h); return h[args[0]]; }
  if (op === 'LPUSH') { redis.set(key, [args[0]].concat(redis.get(key) || [])); return 1; }
  if (op === 'LTRIM') { redis.set(key, (redis.get(key) || []).slice(args[0], Number(args[1]) + 1)); return 'OK'; }
  if (op === 'LRANGE') return (redis.get(key) || []).slice(args[0], Number(args[1]) + 1);
  if (op === 'HSET') { const h = redis.get(key) || {}; h[args[0]] = args[1]; redis.set(key, h); return 1; }
  if (op === 'HDEL') { delete (redis.get(key) || {})[args[0]]; return 1; }
  if (op === 'HGET') return (redis.get(key) || {})[args[0]] ?? null;
  if (op === 'HVALS') return Object.values(redis.get(key) || {});
  if (op === 'HGETALL') return Object.entries(redis.get(key) || {}).flat().map(String);
  return 1;
}

async function scenario(remote) {
  redis.clear();
  const fake = await listen(async (req, res) => {
    const body = await readBody(req);
    res.end(JSON.stringify({ result: command(body) }));
  });
  const base = 'http://127.0.0.1:' + fake.address().port;
  Object.assign(process.env, { UPSTASH_REDIS_REST_URL: remote ? base : '', UPSTASH_REDIS_REST_TOKEN: remote ? 't' : '' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const accounts = createAccounts({ dataDir: dir });
  const server = await listen((req, res) => { if (!accounts.handle(req, res, req.url)) { res.writeHead(404); res.end(); } });
  const call = async (p, body, token, method) => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + p, { method: method || (body ? 'POST' : 'GET'), headers: token ? { Authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) });
    return Object.assign(await r.json(), { http: r.status });
  };

  const reg = await call('account/register', { username: 'Pablo', password: 'secreto1', profile: { name: 'P' } });
  assert.strictEqual(reg.http, 201);
  assert.strictEqual((await call('account/register', { username: 'pablo', password: 'secreto1' })).http, 409);
  assert.strictEqual((await call('account/register', { username: 'otro', password: '123' })).http, 400);
  let token = reg.token;
  assert.strictEqual((await call('account/profile', { profile: { name: 'Q' } }, token, 'PUT')).http, 200);
  assert.strictEqual((await call('account/profile', null, token)).profile.name, 'Q');
  // La media del cromo: ni una página antigua ni un aparato atrasado la borran.
  const perfil = (n, form) => ({ profile: { name: 'Q', shop: { stats: { matches: n, wins: 2, threes: n * 3, dunks: 1, blocks: 1 } }, progress: form ? { form } : {} } }), leido = async () => (await call('account/profile', null, token)).profile, ten = { h: [[4, 2, 1], [5, 1, 0]], g: '11' };
  await call('account/profile', perfil(12, ten), token, 'PUT'); await call('account/profile', perfil(12), token, 'PUT'); assert.deepStrictEqual((await leido()).progress.form, ten);
  await call('account/profile', perfil(3, { h: [], g: '' }), token, 'PUT'); assert.deepStrictEqual((await leido()).progress.form, ten); assert.strictEqual((await leido()).shop.stats.threes, 36);
  const more = { h: ten.h.concat([[9, 0, 0]]), g: '111' }; await call('account/profile', perfil(13, more), token, 'PUT'); assert.deepStrictEqual((await leido()).progress.form, more);

  const changed = await call('account/password', { current: 'secreto1', password: 'secreto2' }, token);
  assert.strictEqual((await call('account/me', null, token)).http, 401, 'la sesión antigua se cierra');
  assert.strictEqual((await call('account/me', null, changed.token)).http, 200);
  assert.strictEqual((await call('account/login', { username: 'pablo', password: 'secreto2' })).http, 200);

  token = changed.token;

  // Ranking: solo entre cuentas distintas y con tope diario por rival.
  await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 3 }, { user: '', side: 1, threes: 9 }], 0);
  await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 3 }, { user: 'pablo', side: 1, threes: 9 }], 0);
  assert.deepStrictEqual((await call('ranking')).wins, []);
  for (let i = 0; i < 8; i++) await accounts.recordMatch([{ user: 'pablo', side: 0, threes: 1 }, { user: 'ana', side: 1, threes: 0 }], 0);
  const rank = await call('ranking', null, token);
  assert.deepStrictEqual(rank.wins, [['pablo', 5]]);
  assert.deepStrictEqual(rank.threes, [['pablo', 5]]);
  assert.strictEqual(rank.champion, false);
  assert.deepStrictEqual(rank.points, [['pablo', 15], ['ana', 5]]);
  assert.deepStrictEqual(rank.mine.points, { pos: 1, value: 15, gap: 0, above: '' });

  // Premio de la semana pasada: se cobra una sola vez.
  assert.strictEqual(rank.prize, null);
  assert.strictEqual((await call('account/ranking-prize', {}, token)).http, 409);

  // Historial: da igual quién pregunta o en qué orden.
  assert.deepStrictEqual(await accounts.history('u:pablo', 'g:abc'), [0, 0]);
  await accounts.addHistory('u:pablo', 'g:abc', 0); await accounts.addHistory('g:abc', 'u:pablo', 1);
  assert.deepStrictEqual(await accounts.addHistory('u:pablo', 'g:abc', 1), [2, 1]);
  assert.deepStrictEqual(await accounts.history('g:abc', 'u:pablo'), [1, 2]);
  assert.strictEqual(await accounts.history('u:pablo', ''), null);

  // Panel de visitas: se lo queda la primera cuenta que lo abre y nadie más entra.
  const other = (await call('account/register', { username: 'cotilla', password: 'secreto1' })).token;
  assert.strictEqual((await call('account/stats')).http, 401);
  const conn = { gid: 'a'.repeat(32), name: 'Ana', user: '' }, tab = { gid: 'a'.repeat(32), name: 'Ana' }, from = { ip: '1.2.3.4', country: 'ES', agent: 'iPhone Mobile' };
  accounts.visits.enter(conn, from); accounts.visits.enter(tab, from); accounts.visits.played(conn); accounts.visits.played(conn); accounts.visits.leave(tab);
  await new Promise((r) => setTimeout(r, 300));
  const panel = await call('account/stats', null, token);
  assert.strictEqual(panel.claimed, true);
  assert.strictEqual((await call('account/stats', null, other)).http, 403);
  assert.strictEqual((await call('account/stats', null, token)).claimed, false);
  assert.deepStrictEqual(panel.online.map((v) => [v.n, v.p, v.d, v.m, v.f]), [['Ana', 'ES', 'movil', 1, 1]]);
  accounts.visits.played({ visit: conn.visit }, { k: 'training' }); accounts.visits.played({ visit: conn.visit }, { k: 'party', g: 'football', x: '__proto__' }); accounts.visits.alone(conn);
  accounts.visits.at(conn, 'clans'); accounts.visits.leave(conn); await accounts.visits.flush();
  const quick = { gid: 'a'.repeat(32), name: 'Ana' }; accounts.visits.enter(quick, from); accounts.visits.at(quick, 'anuncio'); accounts.visits.at(quick, '<b>'); await accounts.visits.flush();
  const after = await call('account/stats', null, token), today = after.days[13];
  assert.deepStrictEqual([today.people, today.fresh, today.visits, today.matches], [1, 1, 2, 2]);
  assert.deepStrictEqual([after.week['k:cpu'], after.week['k:training'], after.week['k:party'], after.week['g:football'], after.week.alone, after.total.peak, after.week['r:directo']], [1, 1, 1, 1, 1, 1, 1]);
  assert.ok(!Object.keys(after.week).some((k) => k.startsWith('x:')));
  assert.deepStrictEqual([after.week.ended, after.week.played, after.players.count, after.players.back], [2, 1, 1, 1]);
  assert.deepStrictEqual([after.players.top[0].n, after.players.top[0].v, after.players.top[0].m], ['Ana', 2, 2]);
  assert.strictEqual(after.total.accounts, 2);
  assert.deepStrictEqual(after.log.map((v) => v.f), [0, 1]); assert.deepStrictEqual(after.log.map((v) => v.w), ['anuncio', 'clans'], 'la última pantalla'); assert.deepStrictEqual([after.week['w:anuncio'], after.week['w:clans']], [1, undefined], 'solo cuenta quien no jugó');
  assert.strictEqual(after.total['p:ES'], 1);
  assert.ok(!JSON.stringify(after).includes('1.2.3.4') && !JSON.stringify(after).includes('a'.repeat(32)), 'ni IP ni código secreto');

  // El camino de alguien nuevo: gana uno, deja otro a medias, compra, y su aparato avisa de un fallo.
  const V = accounts.visits, novo = { gid: 'e'.repeat(32), name: 'Nora', user: '' }; V.enter(novo, Object.assign({}, from, { from: 'invitacion' })); await new Promise((r) => setTimeout(r, 150));
  V.at(novo, 'intro'); V.did(novo, 'learn'); V.did(novo, 'learn'); V.did(novo, 'loquesea'); V.played(novo, { k: 'cpu', g: 'basketball' }); V.at(novo, 'partido'); V.ended(novo, { r: 'w', s: 70, f: 60, p: 40 }); V.ended(novo, { r: 'l' });
  novo.playedAt = 0; V.played(novo, { k: 'online', g: 'race' }); V.dropped(novo); V.at(novo, 'player'); V.bought(novo, { i: ['__proto__', 'nada'], c: 9 }); const thing = Object.keys(require('../public/shop.js').BY_KEY)[0]; V.bought(novo, { i: [thing], c: 60 });
  for (let i = 0; i < 9; i++) V.oops(novo, { m: 'TypeError: roto (https://hoopstarsv2.onrender.com/client.js?v=abc:12:3)' }); V.leave(novo); await V.flush();
  const est = await call('account/stats', null, token), W = est.week; Object.assign(after, { total: est.total, days: est.days, log: est.log, players: est.players });
  assert.deepStrictEqual(['n:in', 'n:play', 'n:end', 'n:two', 'n:three', 'n:firstw', 'a:learn', 'a:loquesea', 'e:w', 'e:l', 'e:q', 'eq:online', 'gq:race', 'ew:cpu', 'e:s', 'f:movil:bien', 'drop', 'buys', 'spent', 'i:' + thing, 'i:nada', 'rn:invitacion', 'rp:invitacion', 's:player', 'oops'].map((k) => W[k]), [2, 2, 1, 2, undefined, 1, 1, undefined, 1, undefined, 3, 1, 1, 1, 70, 1, 1, 1, 60, 1, undefined, 1, 1, 1, 5]);
  assert.deepStrictEqual([est.oops.length, est.oops[0].n, est.oops[0].m], [1, 5, 'TypeError: roto (client.js:12:3)']); assert.deepStrictEqual(est.log[0].r, ['intro', 'partido', 'player']); assert.strictEqual(est.heat.flat().reduce((a, b) => a + b), 3); assert.deepStrictEqual([est.keep.day, est.keep.week, est.cold], [[0, 0], [0, 0], []]);
  const card = est.players.top.find((p) => p.n === 'Nora'); assert.deepStrictEqual([card.g, card.w, card.q, card.dd], [{ basketball: 1, race: 1 }, 1, 1, 1]);

  // El dueño y las pruebas no cuentan, aunque su nombre o su cuenta lleguen después de entrar.
  const same = async (why) => { const s = await call('account/stats', null, token); assert.deepStrictEqual([s.total, s.days, s.log, s.players, s.online], [after.total, after.days, after.log, after.players, []], why); };
  const mine = { gid: 'c'.repeat(32), name: ' Claude ' }, late = { gid: 'd'.repeat(32), name: 'Jugador1', user: '' };
  accounts.visits.enter(mine, from); accounts.visits.played(mine, { k: 'online' }); accounts.visits.alone(mine); accounts.visits.plus(mine);
  await new Promise((r) => setTimeout(r, 100)); await same('con una prueba dentro');
  accounts.visits.leave(mine); await accounts.visits.flush(); await same('al irse');
  accounts.visits.enter(late, from); accounts.visits.played(late, { k: 'online' }); late.user = 'pserranov'; accounts.visits.rename(late);
  accounts.visits.leave(late); await accounts.visits.flush(); await same('la cuenta llega tarde');

  // Ideas para el Hoop Pass Plus: una por persona, se puede cambiar y solo las ve el dueño.
  const idea = (body, dev, tok) => fetch('http://127.0.0.1:' + server.address().port + '/api/account/plus-idea', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, dev ? { 'X-Device': dev } : {}, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(body) }).then((r) => r.status);
  const dev = 'b'.repeat(32);
  assert.strictEqual(await idea({ ways: ['coins'] }), 401); assert.strictEqual(await idea({ ways: ['nada'], text: ' a ' }, dev), 400);
  assert.strictEqual(await idea({ ways: ['coins'], text: 'uno', name: 'Leo' }, dev), 200);
  assert.strictEqual(await idea({ ways: ['gems', 'pay', 'code', 'code'], text: 'dos\n' + 'x'.repeat(900), name: 'Leo' }, dev), 200);
  let ideas = (await call('account/stats', null, token)).ideas;
  assert.deepStrictEqual([ideas.total, ideas.votes, ideas.list[0].n, ideas.list[0].t.length], [1, { code: 1, gems: 1 }, 'Leo', 300]);
  assert.strictEqual(await idea({ ways: ['play'] }, dev, other), 200); ideas = (await call('account/stats', null, token)).ideas;
  assert.deepStrictEqual([ideas.total, ideas.list[0].u, ideas.votes], [1, 'cotilla', { play: 1 }], 'al iniciar sesión no se duplica');
  assert.ok(!JSON.stringify(ideas).includes(dev));

  if (!remote) { // sobrevive a un reinicio
    const again = createAccounts({ dataDir: dir });
    assert.strictEqual((await again.userOfToken(token)).username, 'pablo');
  }
  server.close(); fake.close(); fs.rmSync(dir, { recursive: true, force: true });
}

test('cuentas y ranking con archivo local', () => scenario(false));
test('cuentas y ranking con Upstash', () => scenario(true));

test('progreso: cuenta lo que haces, guarda las medallas antiguas y Francotirador se gana en la tienda', () => {
  const Shop = require('../public/shop.js'), p = Goals.normalize({ stats: { wins: 9 }, done: ['threes100', 'threes100', '<b>', 7] });
  Goals.applyMatch(p, { win: true, sport: 'basketball', stats: { threes: 3 } }); assert.equal(p.stats.wins, 10); assert.equal(p.stats.threes, 3); assert.deepEqual(p.done, ['threes100']);
  const me = (threes, owned) => ({ shop: { stats: { threes }, owned: [] }, pass: { owned: owned || [] }, progress: p }), it = Shop.BY_KEY['title:sniper'];
  assert.equal(Shop.has(me(99), it), false); assert.equal(Shop.has(me(100), it), true); assert.equal(Shop.has(me(0, ['title:sniper']), it), true, 'quien ya lo tenía no lo pierde');
  assert.equal(Shop.items('title').filter((x) => x.id === 'sniper').length, 1); assert.ok(Shop.has(me(0, ['title:hammer']), Shop.BY_KEY['title:hammer']));
  for (const id of ['weekly', 'career', 'galactic']) assert.ok(Pass.BY_KEY['title:' + id], id);
});
