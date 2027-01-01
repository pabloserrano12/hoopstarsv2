'use strict';
// Aguante: nada de lo que hagan los jugadores (salir, retar a destiempo, quedarse sin red) puede colgar un partido, un torneo ni el servidor.
const test = require('node:test'), assert = require('node:assert/strict'), net = require('node:net'), os = require('node:os'), fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process'), client = require('./ws.js'), Football = require('../public/football.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
async function server(t, env) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port), DATA_DIR: dir, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', DUR_OVERRIDE: '30', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const s = { port, errors: '', dead: false }; child.stderr.on('data', (d) => { s.errors += d; }); child.on('exit', () => { s.dead = true; });
  t.after(() => { child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((ok) => child.stdout.once('data', ok)); return s;
}
async function group(port, n) {
  const all = await Promise.all(Array.from({ length: n }, () => client(port)));
  for (const [i, c] of all.entries()) { const w = await c.wait((m) => m.t === 'welcome'); c.me = w.id; c.key = w.key; c.send({ t: 'hello', name: 'J' + i }); }
  all[0].send({ t: 'party_create' }); all[0].send({ t: 'party_set', sport: 'basketball' }); const { code } = await all[0].wait((m) => m.t === 'party');
  for (const c of all.slice(1)) c.send({ t: 'party_join', code });
  await all[0].wait((m) => m.t === 'party' && m.members.length === n); return all;
}

test('aceptar un reto viejo durante un torneo no tira el servidor', async (t) => {
  const s = await server(t), a = await group(s.port, 4);
  a[1].send({ t: 'party_challenge', to: a[2].me }); await a[2].wait((m) => m.t === 'challenge');
  a[0].send({ t: 'party_tourney' }); await Promise.all(a.map((c) => c.wait((m) => m.t === 'match_start')));
  for (const c of a) c.send({ t: 'leave_match' });
  await a[0].wait((m) => m.t === 'party' && m.tourney && m.tourney.nextIn);
  a[2].send({ t: 'challenge_reply', from: a[1].me, ok: true }); assert.match((await a[2].wait((m) => m.t === 'error')).msg, /ya no vale/);
  await a[0].wait((m) => m.t === 'party' && m.tourney && m.tourney.round === 1); assert.equal(s.dead, false); assert.equal(s.errors, '');
  for (const c of a) c.close();
});

test('si los dos que juegan salen del grupo, nadie se queda bloqueado', async (t) => {
  const s = await server(t), [a, b] = await group(s.port, 2);
  a.send({ t: 'party_go', kind: 'duel' }); await b.wait((m) => m.t === 'match_start');
  a.send({ t: 'party_leave' }); b.send({ t: 'party_leave' }); await b.wait((m) => m.t === 'party_left');
  b.send({ t: 'queue', size: 2 }); await b.wait((m) => m.t === 'queue' && m.state === 'waiting', 3000);
  a.close(); b.close();
});

test('un corte de red no echa a nadie: vuelve a su sitio y a su partido', async (t) => {
  const s = await server(t), [a, b] = await group(s.port, 2);
  a.send({ t: 'party_go', kind: 'duel' }); const { mid, you } = await b.wait((m) => m.t === 'match_start');
  b.close(); await a.wait((m) => m.t === 'party' && m.members.some((x) => x.id === b.me && x.busy === 2));
  const thief = await client(s.port); thief.send({ t: 'resume', id: b.me, key: 'nada' }); assert.equal((await thief.wait((m) => m.t === 'resume')).ok, 0, 'sin la clave no se entra en el sitio de otro');
  const c = await client(s.port); c.send({ t: 'resume', id: b.me, key: b.key });
  const r = await c.wait((m) => m.t === 'resume'); assert.deepEqual([r.ok, r.id, r.match], [1, b.me, mid]);
  const again = await c.wait((m) => m.t === 'match_start'); assert.deepEqual([again.mid, again.you], [mid, you]); await c.wait((m) => m.t === 'snap');
  const p = await c.wait((m) => m.t === 'party'); assert.equal(p.members.length, 2); assert.ok(p.members.every((x) => x.customization), 'al volver llega el aspecto de todos');
  a.close(); c.close(); thief.close();
});

test('al recargar la página se vuelve al partido, que se para mientras tanto', async (t) => {
  const s = await server(t), a = await client(s.port), b = await client(s.port); for (const [i, c] of [a, b].entries()) { const w = await c.wait((m) => m.t === 'welcome'); c.me = w.id; c.key = w.key; c.send({ t: 'hello', name: 'J' + i }); c.send({ t: 'queue', sport: 'basketball', size: 2, mode: '2' }); }
  const { mid } = await b.wait((m) => m.t === 'match_start'); await a.wait((m) => m.t === 'match_start'); a.send({ t: 'skip' }); b.send({ t: 'skip' }); await a.wait((m) => m.t === 'snap' && m.s.ph === 'play');
  b.raw(0x8); const miss = await a.wait((m) => m.t === 'missing' && m.on === 1); assert.deepEqual([miss.name, miss.s], ['J1', 6]);
  const s1 = await a.wait((m) => m.t === 'snap' && m.s.hold === 1); await wait(700); let now = null; a.wait((m) => { if (m.t === 'snap') now = m; return false; }, 60000).catch(() => {}); await wait(150);
  assert.ok(now.n > s1.n); assert.equal(now.s.t, s1.s.t, 'el reloj no corre mientras se le espera');
  const c = await client(s.port); c.send({ t: 'resume', id: b.me, key: b.key }); assert.equal((await c.wait((m) => m.t === 'resume')).match, mid); await a.wait((m) => m.t === 'missing' && m.on === 0);
  await wait(3200); assert.ok(!now.s.hold && now.s.t < s1.s.t, 'sigue al volver'); a.close(); c.close();
});

test('si tarda en volver, la máquina juega por él y nadie pierde el partido', async (t) => {
  const s = await server(t, { FREEZE_S: '0.4' });
  for (const sport of ['basketball', 'football']) {
    const a = await client(s.port), b = await client(s.port); for (const [i, c] of [a, b].entries()) { const w = await c.wait((m) => m.t === 'welcome'); c.me = w.id; c.key = w.key; c.send({ t: 'hello', name: 'J' + i }); c.send({ t: 'queue', sport, size: 2, mode: '2' }); }
    const { mid, you } = await b.wait((m) => m.t === 'match_start'); await a.wait((m) => m.t === 'match_start'); a.send({ t: 'skip' }); b.send({ t: 'skip' }); await a.wait((m) => m.t === 'snap' && m.s.ph === 'play', 9000);
    b.raw(0x8); await a.wait((m) => m.t === 'missing' && m.on === 1); const x = (m) => (m.s.p[you].x === undefined ? m.s.p[you][0] : m.s.p[you].x), one = await a.wait((m) => m.t === 'snap' && !m.s.hold); await wait(2500); const spots = new Set(); await a.wait((m) => { if (m.t === 'snap') { if (!m.s.hold) spots.add(x(m)); } return spots.size > 8; }, 6000); assert.ok(one);
    const c = await client(s.port); c.send({ t: 'resume', id: b.me, key: b.key }); const r = await c.wait((m) => m.t === 'resume'); assert.deepEqual([r.match, r.sub], [mid, 1], sport); a.close(); c.close();
  }
});

test('en una carrera, el coche de quien se corta sigue solo por la pista', () => {
  const Cars = require('../public/cars.js'), g = Cars.Host.createGame({ map: 'city', laps: 1, players: [{}, {}] }); g.phase = 'play'; g.auto = new Set([1]); const from = g.cars[1].prog;
  for (let k = 0; k < 60 * 20; k++) Cars.Host.step(g, 1 / 60); const c = g.cars[1]; assert.ok(c.prog - from > 350, 'avanza: ' + (c.prog - from)); assert.ok(Math.abs(Cars.locate(g.T, c.x, c.z).d) < 3); assert.ok(Math.abs(((c.prog % g.T.len) + g.T.len) % g.T.len - Cars.locate(g.T, c.x, c.z).s) < 5); assert.equal(g.cars[0].prog, Cars.Host.createGame({ map: 'city', laps: 1, players: [{}, {}] }).cars[0].prog);
  for (let k = 0; k < 60 * 90 && !c.fin; k++) Cars.Host.step(g, 1 / 60); assert.ok(c.fin > 30, 'también llega a la meta');
});

test('quien no vuelve pierde el partido y deja su sitio', async (t) => {
  const s = await server(t, { HOLD_MS: '500' }), [a, b] = await group(s.port, 2);
  a.send({ t: 'party_go', kind: 'duel' }); await b.wait((m) => m.t === 'match_start'); b.close();
  assert.equal((await a.wait((m) => m.t === 'match_end', 4000)).forfeit, true);
  await a.wait((m) => m.t === 'chat' && /ha salido/.test(m.text), 4000); a.close();
});

test('unos penaltis de fútbol sin que nadie toque nada también terminan', () => {
  for (const n of [2, 4]) {
    const g = Football.createGame({ duration: 5, players: Array.from({ length: n }, (_, i) => ({ name: 'J' + i, side: i < n / 2 ? 0 : 1 })) }); let sec = 0;
    while (g.phase !== 'over' && sec < 150) { Football.step(g, 1 / 60); g.ev.length = 0; sec += 1 / 60; }
    assert.equal(g.phase, 'over'); assert.notEqual(g.scores[0], g.scores[1]);
  }
});

test('un torneo de 32 llega a la segunda ronda con 16 partidos a la vez', async (t) => {
  const s = await server(t), all = await group(s.port, 32); all[0].send({ t: 'party_tourney' });
  const starts = await Promise.all(all.map((c) => c.wait((m) => m.t === 'match_start'))); assert.equal(new Set(starts.map((m) => m.mid)).size, 16);
  all.forEach((c, i) => { if (starts[i].you === 0) c.send({ t: 'leave_match' }); });
  const p = await all[0].wait((m) => m.t === 'party' && m.tourney && m.tourney.round === 1 && m.live.length === 8, 12000);
  assert.ok(p.tourney.rounds[0].every((x) => x.w != null)); await wait(200); assert.equal(s.dead, false); assert.equal(s.errors, '');
  for (const c of all) c.close();
});

test('el contador de conectados cuenta personas: ni pestañas repetidas, ni cortes, ni conexiones sin presentar', async (t) => {
  const s = await server(t), [a, b] = await group(s.port, 2), last = {}; let all = [];
  a.wait((m) => { if (m.t === 'lobby') { all.push(m.online); last.n = m.online; } return false; }, 60000).catch(() => {});
  const count = async (n) => { for (let i = 0; i < 40 && last.n !== n; i++) await wait(100); assert.equal(last.n, n, 'llegaron: ' + all); };
  await count(2);
  const mute = await client(s.port), tab = await client(s.port), tab2 = await client(s.port);
  for (const c of [tab, tab2]) c.send({ t: 'hello', name: 'Ana', gid: 'e'.repeat(32) });
  await count(3);
  const guest = await client(s.port); guest.send({ t: 'hello', name: 'Leo' }); await count(4); guest.send({ t: 'bye' }); await count(3); await wait(1300);
  a.send({ t: 'party_go', kind: 'duel' }); await b.wait((m) => m.t === 'match_start');
  tab.close(); tab2.close(); await wait(1300);
  a.send({ t: 'leave_match' }); await count(2); // al volver del partido llega el número de ahora
  b.close(); await count(1); // se le guarda el sitio, pero ya no está
  a.close(); mute.close();
});
test('revancha en otro deporte: empieza cuando los dos piden el mismo', async (t) => {
  const s = await server(t, { DUR_OVERRIDE: '1' }), [a, b] = await Promise.all([client(s.port), client(s.port)]);
  for (const [i, c] of [a, b].entries()) { await c.wait((m) => m.t === 'welcome'); c.send({ t: 'hello', name: 'R' + i, gid: String(i + 1).repeat(20) }); c.send({ t: 'queue', size: 2, sport: 'volley' }); }
  const first = await a.wait((m) => m.t === 'match_start'); await b.wait((m) => m.t === 'match_start'); a.send({ t: 'skip' }); b.send({ t: 'skip' }); const keys = setInterval(() => { a.send({ t: 'in', r: true, c: Date.now() % 1200 < 600 }); }, 120); t.after(() => clearInterval(keys)); await Promise.all([a, b].map((c) => c.wait((m) => m.t === 'match_end', 60000)));
  clearInterval(keys); a.send({ t: 'rematch', sport: 'football' }); assert.equal((await b.wait((m) => m.t === 'rematch_req')).sport, 'football'); b.send({ t: 'rematch', sport: 'turbo' }); assert.equal((await a.wait((m) => m.t === 'rematch_req')).sport, 'turbo', 'pedir otro no empieza nada');
  b.send({ t: 'rematch', sport: 'football' }); const next = await a.wait((m) => m.t === 'match_start' && m.mid !== first.mid); assert.equal(next.sport, 'football'); assert.ok(!s.dead && !s.errors, s.errors);
});
