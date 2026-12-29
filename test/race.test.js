'use strict';
// Carreras de coches: física, bots, geometría, tienda, servidor y torneos (solo carreras y mixtos).
const test = require('node:test'), assert = require('node:assert/strict'), net = require('node:net'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process'), client = require('./ws.js'), Cars = require('../public/cars.js'), Mesh = require('../public/race-mesh.js'), Shop = require('../public/shop.js'), Sim = require('../public/sim.js');
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
async function server(t) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok)); return port;
}
test('enlaces por deporte y archivos que el navegador puede guardar', async (t) => {
  const web = 'http://127.0.0.1:' + (await server(t)), get = (u, o) => fetch(web + u, o), html = await (await get('/')).text();
  const refs = [...html.matchAll(/([\w-]+\.(?:js|css))\?v=([\w-]+)/g)]; assert.ok(refs.length > 40); assert.ok(refs.every((r) => /^[0-9a-f]{10}$/.test(r[2])));
  for (const r of refs) { const a = await get('/' + r[0]); assert.equal(a.status, 200, r[0]); assert.match(a.headers.get('cache-control'), /immutable/, r[0]); await a.arrayBuffer(); }
  for (const u of ['/client.js', '/client.js?v=vieja', '/']) { const a = await get(u); assert.equal(a.headers.get('cache-control'), 'no-cache', u); await a.arrayBuffer(); }
  assert.ok(!/<script src="race-(gl|mesh)/.test(html)); assert.match(html, /name="race-src" content="race-mesh/);
  for (const [u, title] of [['/baloncesto', 'Baloncesto'], ['/futbol', 'Fútbol'], ['/f%C3%BAtbol', 'Fútbol'], ['/Carreras', 'Carreras de coches']]) { const a = await get(u); assert.equal(a.status, 200, u); assert.ok((await a.text()).includes('<title>' + title + ' · HoopStars'), u); }
  const slash = await get('/carreras/?claude', { redirect: 'manual' }); assert.equal(slash.status, 302); assert.equal(slash.headers.get('location'), '/carreras?claude');
  const tag = (await get('/')).headers.get('etag'); assert.equal((await get('/', { headers: { 'If-None-Match': tag } })).status, 304);
  for (const u of ['/games', '/%', '/..%2fserver.js']) assert.ok((await get(u)).status >= 400, u);
});
async function group(port, n) {
  const all = await Promise.all(Array.from({ length: n }, () => client(port)));
  all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i })); all[0].send({ t: 'party_create' });
  const p = await all[0].wait((m) => m.t === 'party'); all[0].me = p.you;
  for (const c of all.slice(1)) { c.send({ t: 'party_join', code: p.code }); c.me = (await c.wait((m) => m.t === 'party')).you; }
  await all[0].wait((m) => m.t === 'party' && m.members.length === n); return all;
}
// Lleva un coche por el centro de la pista a la velocidad dada y va avisando al servidor.
function driver(c, start, speed) {
  const T = Cars.track(start.map); let s = Cars.newCar(T, start.you).prog, last = Date.now(), run = false;
  c.wait((m) => m.t === 'snap' && m.s.ph === 'play', 15000).then(() => { run = true; last = Date.now(); }, () => {});
  return setInterval(() => { const now = Date.now(); if (run) { s += speed * (now - last) / 1000; const p = Cars.at(T, ((s % T.len) + T.len) % T.len); c.send({ t: 'car', c: [p.x, p.z, p.h, speed, 0, 0] }); } last = now; }, 66);
}

// Graba la mejor vuelta de un bot, como hace el navegador al entrenar.
function botLap(map) {
  const g = Cars.create({ map, cars: 1, laps: 1, seed: 7, level: [4], free: true }); let trace = [], n = 0, at = -1; g.you = -1;
  for (let k = 0; k < 60 * 300; k++) { Cars.step(g, Cars.DT); const l = g.ev.find((e) => e.e === 'lap'); g.ev = []; if (l && l.lap === 2) return { map, t: l.time, p: trace }; const c = g.cars[0]; if (!c.go) continue; if (at !== c.lapAt) { at = c.lapAt; trace = []; n = 0; } if (n++ % 6 === 0) trace.push(Math.round(c.x * 100), Math.round(c.z * 100), Math.round(c.h * 100)); }
  throw new Error('sin vuelta');
}
test('mejores tiempos: solo valen vueltas posibles, se ordenan y hay lista de amigos', async (t) => {
  const laps = Object.fromEntries(Cars.MAP_IDS.map((m) => [m, botLap(m)])); for (const m of Cars.MAP_IDS) assert.ok(Cars.checkLap(m, laps[m].t, laps[m].p), m);
  const L = laps.city, cut = L.p.slice(0, L.p.length >> 1), warp = L.p.slice(); warp.splice(300, 90); const fast = L.p.filter((_, i) => Math.floor(i / 3) % 2 === 0);
  for (const [t0, p] of [[L.t - 5, L.p], [cut.length / 30, cut], [warp.length / 30, warp], [fast.length / 30, fast], [L.t, 'x'], [NaN, L.p]]) assert.equal(Cars.checkLap('city', t0, p), false);
  const web = 'http://127.0.0.1:' + (await server(t)) + '/api/account/', post = async (path, body, o) => { const r = await fetch(web + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, o.token ? { Authorization: 'Bearer ' + o.token } : {}, { 'X-Device': o.dev }), body: JSON.stringify(body) }); return Object.assign(await r.json(), { status: r.status }); };
  const A = { dev: 'a'.repeat(32) }, B = { dev: 'b'.repeat(32) }, C = { dev: 'c'.repeat(32) };
  assert.equal((await post('lap', { map: 'city', t: 20, p: [], name: 'Pillo' }, A)).status, 400);
  const one = await post('lap', Object.assign({ name: 'Ana' }, L), A); assert.deepEqual([one.pos, one.total], [1, 1]);
  assert.equal((await post('lap', Object.assign({ name: 'claude' }, L), C)).status, 200); // las pruebas no cuentan para los demás
  const two = await post('lap', Object.assign({ name: 'Bea' }, L), B); assert.deepEqual([two.pos, two.total], [2, 2]);
  let r = await post('laps', {}, B); assert.deepEqual(r.maps.city.all.rows.map((x) => [x.pos, x.n, x.me]), [[1, 'Ana', false], [2, 'Bea', true]]); assert.equal(r.friends, false); assert.equal(r.maps.alps.all.total, 0);
  B.token = (await post('register', { username: 'beatriz', password: 'secreto1', profile: {} }, B)).token; r = await post('laps', {}, B); // al entrar con cuenta conserva su tiempo
  assert.equal(r.maps.city.all.total, 2); assert.equal(r.maps.city.all.me.n, 'Bea'); assert.deepEqual(r.maps.city.mates.rows.map((x) => x.n), ['Bea']);
});
test('hay tres circuitos distintos, cerrados y sin tramos encima de otros', () => {
  assert.equal(Cars.MAP_IDS.length, 3);
  for (const id of Cars.MAP_IDS) { const T = Cars.track(id), a = T.S[0], b = T.S[T.n - 1]; assert.ok(T.len > 1200, id); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 4, id + ' cierra'); assert.ok(T.S.every((s) => [s.x, s.y, s.z, s.w, s.h].every(Number.isFinite))); }
});

test('los bots acaban la carrera en todos los circuitos, con y sin lluvia, y con 32 coches', () => {
  for (const id of Cars.MAP_IDS) for (const rain of [false, true]) {
    const n = id === 'city' ? 32 : 8, g = Cars.create({ map: id, cars: n, laps: 1, rain, seed: 4, level: Array.from({ length: n }, (_, i) => 1 + (i % 4)) }); g.you = -1;
    for (let k = 0; k < 60 * 120 && g.cars.some((c) => !c.fin); k++) { Cars.step(g, Cars.DT); g.ev.length = 0; }
    assert.ok(g.cars.every((c) => c.fin > 20), id + ' ' + rain); const o = Cars.order(g); assert.equal(new Set(o).size, n); for (let i = 1; i < n; i++) assert.ok(g.cars[o[i]].fin >= g.cars[o[i - 1]].fin);
  }
});

test('las rondas clasifican a la mitad o a los que se elija, y nunca se repite deporte en los mixtos', () => {
  const s = (n, sport, cut) => Cars.plan(n, sport, cut).map((r) => r.s[0] + r.n).join(' ');
  assert.equal(s(32, 'race', '0'), 'r32'); assert.equal(s(32, 'race', 'half'), 'r32 r16 r8 r4'); assert.equal(s(32, ['race', 'basketball'], '8'), 'r32 b8 r4 b2');
  for (const mix of [['race', 'basketball'], ['race', 'football']]) for (const cut of ['half', '2', '4', '8', '16']) for (let n = 3; n <= 32; n++) {
    const p = Cars.plan(n, mix, cut), tag = mix + ' ' + n + ' ' + cut; assert.ok(p.some((r) => r.s === 'race'), tag); assert.equal(p[p.length - 1].q, 1, tag);
    p.forEach((r, i) => { if (i) { assert.equal(r.n, p[i - 1].q, tag); } assert.ok(r.q < r.n, tag); });
  }
});

test('las piezas de coches y circuitos no tienen números rotos', () => {
  const fine = (o, tag) => { const see = (v) => { if (ArrayBuffer.isView(v)) { for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) assert.fail(tag); return v.length; } if (Array.isArray(v)) return v.reduce((a, x) => a + see(x), 0); if (v && typeof v === 'object') return Object.values(v).reduce((a, x) => a + see(x), 0); return 0; }; assert.ok(see(o) > 0, tag + ' vacío'); };
  for (const b of Mesh.BODY_IDS) for (const w of Object.keys(Mesh.WINGS).length ? (Array.isArray(Mesh.WINGS) ? Mesh.WINGS : Object.keys(Mesh.WINGS)) : ['none']) fine(Mesh.car(b, w, 'five', false), b + ' ' + w);
  for (const id of Cars.MAP_IDS) fine(Mesh.world(id), id);
});

test('el garaje de la tienda: el coche se guarda, y todo lo que se vende existe', () => {
  const look = Shop.carLook({}); assert.equal(look.body, 'gt'); assert.match(look.paint, /^#/);
  for (const it of Shop.items('carBody')) assert.ok(Mesh.BODY_IDS.includes(it.id), it.id);
  assert.equal(Sim.normalizeCustomization({ carBody: 'hyper', carPaint: '<b>' }).carBody, 'hyper'); assert.equal(Sim.normalizeCustomization({ carPaint: '<b>' }).carPaint, 'red');
  assert.deepEqual(Shop.botCar('Luna'), Shop.botCar('Luna')); for (const n of ['Max', 'Kira', 'Leo']) assert.match(Shop.carLook(Shop.botCar(n)).paint, /^#/);
});

test('un grupo corre junto: salen todos los libres, y si uno se va los demás siguen', async (t) => {
  const all = await group(await server(t), 5), [a, b, c, d, e] = all;
  a.send({ t: 'party_set', sport: 'race', map: 'coast', laps: 2, sky: 'rain' }); await a.wait((m) => m.t === 'party' && m.settings.sport === 'race' && m.settings.map === 'coast');
  a.send({ t: 'party_go', kind: 'duel' }); const st = await Promise.all(all.map((x) => x.wait((m) => m.t === 'match_start')));
  for (const m of st) assert.deepEqual([m.sport, m.map, m.laps, m.rain, m.players.length], ['race', 'coast', 2, true, 5]); assert.equal(new Set(st.map((m) => m.you)).size, 5);
  const gone = st[4].you; e.send({ t: 'leave_match' }); await a.wait((m) => m.t === 'snap' && m.s.c[gone][8] === 1); await assert.rejects(a.wait((m) => m.t === 'match_end', 400));
  await a.wait((m) => m.t === 'snap' && m.s.ph === 'play', 15000); const mine = Cars.newCar(Cars.track('coast'), st[0].you); a.send({ t: 'car', c: [mine.x + 900, mine.z, 0, 50, 0, 0] }); a.send({ t: 'car', c: ['x'] }); // un salto imposible no cuenta
  const s = await a.wait((m) => m.t === 'snap' && m.s.tm > 0.5); assert.ok(Math.abs(s.s.c[st[0].you][0] - mine.x) < 5);
  for (const x of [b, c, d]) x.send({ t: 'leave_match' }); const end = await a.wait((m) => m.t === 'match_end'); assert.equal(end.winner, st[0].you); assert.equal(end.order.length, 5);
  for (const x of all) x.close();
});

test('buscar rival en carreras no junta con quien busca baloncesto', async (t) => {
  const port = await server(t), [a, b, c] = await Promise.all([client(port), client(port), client(port)]); [a, b, c].forEach((x, i) => x.send({ t: 'hello', name: 'Q' + i }));
  a.send({ t: 'queue', size: 2, sport: 'race' }); await a.wait((m) => m.t === 'queue'); b.send({ t: 'queue', size: 2, sport: 'basketball', any: true }); await assert.rejects(b.wait((m) => m.t === 'match_start', 500));
  c.send({ t: 'queue', size: 2, sport: 'race' }); const [x, y] = await Promise.all([a, c].map((q) => q.wait((m) => m.t === 'match_start', 6000))); assert.equal(x.sport, 'race'); assert.equal(x.mid, y.mid); for (const q of [a, b, c]) q.close();
});

test('torneo mixto de verdad: carrera de cuatro, pasan los dos primeros y juegan la final a baloncesto', { timeout: 90000 }, async (t) => {
  const all = await group(await server(t), 4), [a] = all;
  a.send({ t: 'party_set', sport: 'mixed_bc', map: 'city', laps: 1, cut: 'half', sky: 'dry' }); await a.wait((m) => m.t === 'party' && m.settings.sport === 'mix' && m.settings.mix.includes('race') && m.settings.laps === 1); a.send({ t: 'party_tourney' });
  const st = await Promise.all(all.map((x) => x.wait((m) => m.t === 'match_start', 15000))); assert.ok(st.every((m) => m.sport === 'race' && m.players.length === 4 && m.pass === 2));
  const timers = all.map((x, i) => driver(x, st[i], [78, 69, 84, 61][i])); t.after(() => timers.forEach(clearInterval));
  const finals = [all[0], all[2]].map((x) => x.wait((m) => m.t === 'match_start' && m.sport === 'basketball', 85000)), end = await a.wait((m) => m.t === 'match_end', 80000); timers.forEach(clearInterval);
  assert.deepEqual(end.order, [st[2].you, st[0].you, st[1].you, st[3].you]); assert.ok(end.times[st[2].you][0] > 15);
  const [f0, f2] = await Promise.all(finals); assert.equal(f0.mid, f2.mid); const done = a.wait((m) => m.t === 'party' && m.tourney && m.tourney.status === 'done', 15000); all[0].send({ t: 'leave_match' });
  const p = await done; assert.equal(p.tourney.champion, all[2].me); for (const x of all) x.close();
});
