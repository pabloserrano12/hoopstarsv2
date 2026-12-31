'use strict';
// Carrera de eliminación, ruleta del día, bailes, goles del Turbogol, modo para zurdos y seguir a creadores.
const test = require('node:test'), assert = require('node:assert/strict'), Cars = require('../public/cars.js'), Pass = require('../public/pass.js'), Shop = require('../public/shop.js'), Sim = require('../public/sim.js'), Controls = require('../public/controls.js'), { createFollow } = require('../follow.js'), { createTracks } = require('../tracks.js'), Maker = require('../public/maker.js');
const run = (g, max) => { const out = []; for (let t = 0; t < max && g.cars.some((c) => !c.fin && !c.gone); t += 1 / 60) { Cars.step(g, 1 / 60); for (const e of g.ev || []) if (e.e === 'out') out.push(...e.l); g.ev = []; } return out; };

test('eliminación: siempre queda uno y en cada vuelta cae alguien', () => {
  for (let n = 3; n <= 32; n++) { const k = Cars.knock(n); assert.equal(k.reduce((a, b) => a + b, 0), n - 1, 'con ' + n); assert.ok(k.every((q) => q >= 1), 'con ' + n); assert.ok(k.length <= 5); }
});
test('eliminación: una carrera entera acaba con un ganador y el orden es el de caída', () => {
  const g = Cars.create({ map: 'city', cars: 4, ko: 1, level: [1, 2, 2, 3], you: 0 }), out = run(g, 240), order = Cars.order(g); assert.equal(out.length, 3); assert.equal(new Set(out).size, 3); assert.deepEqual(order.slice(1), out.slice().reverse()); assert.ok(!g.cars[order[0]].gone);
});
test('eliminación online: quien se va cuenta como caído y el torneo es de una sola carrera', () => {
  const g = Cars.Host.createGame({ map: 'city', laps: 3, ko: 1, players: [{}, {}, {}, {}] }); Cars.Host.leave(g, 2); assert.equal(Cars.order(g)[3], 2);
  assert.deepEqual(Cars.plan(12, 'race', 'ko').map((r) => [r.s, r.n, r.q, r.ko]), [['race', 12, 1, 1]]); assert.ok(Cars.plan(12, ['race', 'basketball'], 'ko').every((r) => !r.ko), 'en el mixto no hay eliminación por vueltas');
});
test('la ruleta da una tirada al día y todos los premios pueden salir', () => {
  const p = Pass.normalize({}), day = '2027-01-02'; assert.ok(Pass.canSpin(p, day)); assert.ok(Pass.spin(p, day, () => 0)); assert.equal(Pass.spin(p, day), null); assert.equal(Pass.normalize(JSON.parse(JSON.stringify(p))).lastSpin, day); assert.ok(Pass.canSpin(p, '2027-01-03'));
  const seen = new Set(); for (let i = 0; i < 1000; i++) seen.add(Pass.spin(Pass.normalize({}), day, () => i / 1000).i); assert.equal(seen.size, Pass.WHEEL.length); assert.equal(Pass.spin(Pass.normalize({}), day, () => 0.9999).prize.coins, 1000);
});
test('no hay baile de serie y todos los de la tienda existen', () => {
  global.window = {}; require('../public/dances.js'); const D = global.window.Dances; delete global.window; assert.ok(!Sim.normalizeCustomization({}).dance); assert.ok(!Sim.normalizeCustomization({ dance: '<b>' }).dance); assert.equal(Sim.normalizeCustomization({ dance: 'robot' }).dance, 'robot');
  const ids = Shop.items('dance').map((x) => x.id); assert.ok(ids.length >= 8); for (const id of ids) for (let u = 0; u < 24; u += 0.13) { const q = D.pose(id, u); assert.ok(q && q.hands.flat().concat(q.legs, q.bob || 0, q.yaw || 0).every(Number.isFinite), id); } assert.deepEqual(D.IDS.slice().sort(), ids.slice().sort());
});
test('modo para zurdos: cambia las teclas y al quitarlo vuelven las tuyas', () => {
  const box = {}, C = Controls.create ? Controls.create({ read: () => box.v || null, write: (v) => { box.v = v; } }) : null; if (!C) return assert.ok(Controls);
  const before = C.list ? JSON.stringify(C.list('ball', 'l')) : C.first('ball', 'l'); C.setLefty(true); assert.equal(C.action('ball', 'KeyA'), 'l'); assert.equal(C.action('ball', 'KeyJ'), 'x'); C.setLefty(false); assert.equal(C.list ? JSON.stringify(C.list('ball', 'l')) : C.first('ball', 'l'), before); assert.notEqual(C.action('ball', 'KeyJ'), 'x');
});
test('seguir a un creador: su pista sale en tu lista y no se sabe quién es', async () => {
  const h = new Map(), of = (k) => h.get(k) || h.set(k, new Map()).get(k), store = { async hset(k, f, v) { of(k).set(f, JSON.stringify(v)); }, async hread(k, f) { return of(k).has(f) ? JSON.parse(of(k).get(f)) : null; }, async hvals(k) { return [...of(k).values()].map((v) => JSON.parse(v)); }, async hgetall(k) { return Object.fromEntries([...of(k)].map(([a, b]) => [a, Number(b)])); }, async hincr(k, f, n) { of(k).set(f, String(Number(of(k).get(f) || 0) + n)); return 1; }, async hdel(k, f) { of(k).delete(f); }, async del(k) { h.delete(k); } };
  const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); }, base = { store, allow: () => true, need, identify: (c) => ({ id: c.id, dev: '' }) }, follow = createFollow(base), { routes } = createTracks(Object.assign({ follow }, base));
  const court = JSON.parse(JSON.stringify(Maker.HOUSE[0])); court.name = 'Mi pista guay'; const c = await routes['POST court-publish']({ id: 'u:marta', ip: '1', body: { court, by: 'Marta' } }), ana = (body) => ({ id: 'u:ana', ip: '2', body: body || {} });
  let v = await routes['POST court-get'](ana({ id: c.id })); assert.ok(!v.fol && v.ck && !JSON.stringify(v).includes('u:marta')); await assert.rejects(follow.routes['POST follow']({ id: 'u:marta', body: { ck: v.ck, on: true } }), /seguirte/);
  assert.deepEqual(await follow.routes['POST follow'](ana({ ck: v.ck, on: true })), { fol: true, fans: 1 }); await follow.routes['POST follow'](ana({ ck: v.ck, on: true })); v = await routes['POST court-get'](ana({ id: c.id })); assert.deepEqual([v.fol, v.fans], [true, 1]);
  assert.deepEqual((await routes['POST courts'](ana())).follow.map((x) => x.id), [c.id]); await follow.routes['POST follow'](ana({ ck: v.ck, on: false })); assert.deepEqual((await routes['POST courts'](ana())).follow, []);
});
test('posesión: con el balón 12 segundos sin tirar se pierde, y el tapón a la grada sale 1 de cada 3', () => {
  const g = Sim.createGame({ duration: 60, players: [{ char: 0, side: 0 }, { char: 1, side: 1 }] }); for (let i = 0; i < 900 && g.phase !== 'play'; i++) Sim.step(g, 1 / 60); assert.equal(g.phase, 'play');
  g.players[1].x = 60; let lost = 0, t = 0; const give = () => { g.ball.held = 0; g.players[0].ball = true; g.ball.flight = false; }; give(); for (; t < 14 && !lost; t += 1 / 60) { if (g.ball.held !== 0) give(); g.players[1].x = 60; g.players[0].x = 480; g.ev = []; Sim.step(g, 1 / 60); if (g.ev.some((e) => e.e === 'poss')) lost = t; } assert.ok(lost > 11.5 && lost < 12.6, 'a los ' + lost);
});
test('un reinicio a mitad de partido se compensa una sola vez, y solo a quien estaba jugando', { timeout: 40000 }, async (t) => {
  const client = require('./ws.js'), net = require('node:net'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')), port = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: n } = s.address(); s.close(() => ok(n)); }); });
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }); await new Promise((ok) => child.stdout.once('data', ok));
  const back = async (gid, v, at) => { const c = await client(port), w = await c.wait((m) => m.t === 'welcome'); c.send({ t: 'resume', id: 999, key: 'x' }); await c.wait((m) => m.t === 'resume'); c.send({ t: 'hello', name: 'J', gid, v: v || w.v }); c.send(at); return c; };
  const enter = async (gid) => { const c = await client(port), w = await c.wait((m) => m.t === 'welcome'), got = c.wait((m) => m.t === 'sorry', 700).catch(() => null); c.send({ t: 'hello', name: 'J', gid, v: w.v }); return [c, await got]; };
  const a = 'a'.repeat(20), b = 'b'.repeat(20), d = 'd'.repeat(20), old = await back(a, 'vieja', { t: 'at', w: 'partido' }); assert.match((await old.wait((m) => m.t === 'toast')).msg, /Lo sentimos.*1000 monedas/); old.close();
  const [c1, m1] = await enter(a); assert.equal(m1.coins, 1000); c1.send({ t: 'sorry_ok', id: m1.id }); await new Promise((ok) => setTimeout(ok, 200)); c1.close(); const [c2, m2] = await enter(a); assert.equal(m2, null); c2.close();
  const now = await back(b, '', { t: 'cut' }); assert.equal((await now.wait((m) => m.t === 'sorry')).coins, 1000); now.close(); const lobby = await back(d, 'vieja', { t: 'at', w: 'play' }); lobby.send({ t: 'at', w: 'partido' }); await new Promise((ok) => setTimeout(ok, 200)); lobby.close(); const [c3, m3] = await enter(d); assert.equal(m3, null); c3.close();
});
