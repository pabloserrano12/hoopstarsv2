'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const V = require('../public/volley.js'), Sim = require('../public/sim.js'), Sports = require('../public/sports.js'), Cars = require('../public/cars.js'), client = require('./ws.js');

const men = (n) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, char: i % 5, team: i % 6 }));
const until = (g, done, max = 60 * 30) => { for (let i = 0; i < max; i++) { if (done(g)) return i; V.step(g, V.DT); } return -1; };
const kinds = (g) => g.ev.map((e) => e.e);

test('voleibol: se saca, el balón cruza la red y quien está debajo lo recibe solo', () => {
  const g = V.createGame({ players: men(2), countdown: 0 }), i = g.serve.i, other = g.players[1 - i];
  assert.equal(g.ball.last, i); assert.ok(until(g, () => g.serve.t > 0.3) > 0); V.setInput(g.players[i].inp, { c: true }); V.step(g, V.DT);
  assert.equal(g.serve, null); assert.ok(kinds(g).includes('serve')); g.ev = [];
  const side = g.players[i].side, y = []; until(g, () => { if (Math.abs(g.ball.x - V.NET) < 12) y.push(g.ball.y); return (g.ball.x < V.NET ? 0 : 1) !== side && Math.abs(g.ball.x - V.NET) > 20; });
  assert.ok(y.length && Math.max(...y) < V.TOP, 'pasa por encima de la red'); const land = V.reach(g.ball, V.FLOOR - 40); other.x = land.x; until(g, () => g.hits > 1); assert.equal(g.ball.last, other.i); assert.ok(kinds(g).includes('bump')); assert.equal(g.touch.n, 1);
});

test('voleibol: el saque sale solo si nadie pulsa, y mientras se saca el reloj espera', () => {
  const g = V.createGame({ players: men(2), countdown: 0, duration: 60 }); until(g, () => g.serve.t > 2.5); assert.equal(g.remaining, 60); assert.ok(until(g, () => !g.serve, 120) >= 0);
});

test('voleibol: el tercer toque siempre cruza y nadie pasa de su campo', () => {
  for (let k = 0; k < 30; k++) {
    const g = V.createGame({ players: men(4), countdown: 0 }); g.serve = null; const p = g.players[1]; p.x = 200 + k * 7; Object.assign(g.ball, { x: p.x, y: p.y - 40, vx: 0, vy: 60, last: 0, free: 0 }); g.touch = { side: 0, n: 2 };
    V.step(g, V.DT); assert.equal(g.touch.n, 3); assert.ok(g.ball.vx > 0, 'va hacia el otro campo'); V.setInput(p.inp, { r: true }); for (let i = 0; i < 300; i++) V.step(g, V.DT); assert.ok(p.x <= V.NET - 20);
  }
});

test('voleibol: el súper pide la barra llena, para el juego y da el punto', () => {
  const g = V.createGame({ players: men(2), countdown: 0 }), p = g.players[0]; g.serve = null; const put = () => Object.assign(g.ball, { x: p.x, y: p.y - 50, vx: 0, vy: 30, last: 1, free: 0 }); put(); V.setInput(p.inp, { z: true }); V.step(g, V.DT); assert.equal(g.sup, null);
  p.m = 100; p.cd = 0; V.setInput(p.inp, {}); V.step(g, V.DT); put(); g.touch.n = 0; V.setInput(p.inp, { z: true }); V.step(g, V.DT); assert.ok(g.sup); assert.equal(p.m, 0); const was = g.scores[0]; until(g, () => g.phase === 'scored', 400); assert.equal(g.scores[0], was + 1); assert.equal(g.last.kind, 'super');
});

test('voleibol: el súper entra desde cualquier sitio del campo', () => {
  for (let k = 0; k < 400; k++) { const g = V.createGame({ players: men(2), countdown: 0 }), p = g.players[0]; g.serve = null; p.x = 25 + k; p.m = 100; Object.assign(g.ball, { x: p.x, y: p.y - 50, vx: 0, vy: 30, last: 1, free: 0 }); V.setInput(p.inp, { z: true }); V.step(g, V.DT); until(g, () => g.phase === 'scored', 400); assert.equal(g.last.kind, 'super', 'desde ' + p.x); }
});

test('voleibol: entrenar es jugar contra la pared', () => {
  const solo = (o) => V.createGame(Object.assign({ players: men(2), countdown: 0, training: true }, o)), put = (g, b) => { g.serve = null; Object.assign(g.ball, { x: V.NET - 40, y: 250, vx: 500, vy: 0, last: 0, free: 0, hot: 0, sp: 0 }, b); };
  let g = solo({ best: 2 }); assert.equal(g.serve.i, 0); put(g, {}); g.wall.y = 300; until(g, () => g.wall.n > 0, 60); assert.deepEqual([g.wall.n, g.wall.best, g.wall.rec], [1, 2, 0]); assert.ok(g.ball.vx < 0, 'el balón vuelve'); assert.equal(g.touch.n, 0);
  put(g, {}); g.wall.y = 254; until(g, () => g.wall.n > 1, 60); assert.deepEqual([g.wall.n, g.wall.best, g.wall.rec, g.wall.kind], [4, 4, 1, 'diana']);
  put(g, { y: 420 }); until(g, () => g.phase === 'scored', 300); assert.equal(g.wall.n, 4, 'por debajo de la línea no puntúa'); assert.deepEqual(g.scores, [0, 0]);
  until(g, () => g.phase === 'play', 300); assert.deepEqual([g.wall.n, g.wall.best, g.serve.i], [0, 4, 0]);
  // Un rato largo jugando: nunca atraviesa la pared, la partida no acaba sola y nadie juega al otro lado
  for (const d of [1, 2, 3]) { g = solo(); const ai = V.newAI(d); let hits = 0; for (let i = 0; i < 60 * 90; i++) { V.aiStep(g, 0, ai); V.step(g, V.DT); hits += g.ev.filter((e) => e.e === 'wallhit').length; g.ev = []; assert.ok(Number.isFinite(g.ball.x + g.ball.y) && g.ball.x < V.NET && g.touch.n <= 3 && g.phase !== 'over'); } assert.ok(hits > 5, 'da a la pared: ' + hits); assert.equal(g.players[1].vx, 0); }
  assert.equal(V.snapshot(V.createGame({ players: men(2) })).wl, undefined);
});

test('voleibol: partidos enteros entre máquinas, de 2 a 12 personas, acaban siempre y sin números rotos', () => {
  for (const n of [2, 4, 6, 12]) for (let k = 0; k < 25; k++) {
    const g = V.createGame({ players: men(n), countdown: 0, duration: 30 }), ai = g.players.map(() => V.newAI(1 + k % 3)), T = Sim.newTally(n); let f = 0;
    for (; g.phase !== 'over' && f < 60 * 400; f++) { g.players.forEach((_, i) => V.aiStep(g, i, ai[i])); V.step(g, V.DT); for (const e of g.ev) Sim.tally(T, e, g.players); g.ev = []; assert.ok(Number.isFinite(g.ball.x + g.ball.y + g.players[0].x + g.players[0].y)); assert.ok(g.touch.n <= 3); }
    assert.equal(g.phase, 'over', n + ' jugadores'); assert.notEqual(g.scores[0], g.scores[1]); assert.equal(g.winner, g.scores[0] > g.scores[1] ? 0 : 1); assert.ok(T.p.reduce((a, s) => a + s.point, 0) <= g.scores[0] + g.scores[1]); assert.ok(T.p.some((s) => s.dig > 0));
    assert.ok(JSON.stringify(V.snapshot(g)).length < 1700);
  }
});

test('voleibol: quien juega mejor gana casi siempre', () => {
  let won = 0; for (let k = 0; k < 20; k++) { const g = V.createGame({ players: men(2), countdown: 0, duration: 60 }), ai = [V.newAI(3), V.newAI(1)]; for (let f = 0; g.phase !== 'over' && f < 60 * 400; f++) { ai.forEach((a, i) => V.aiStep(g, i, a)); V.step(g, V.DT); g.ev = []; } won += g.winner === 0; } assert.ok(won >= 14, won + ' de 20');
});

test('torneos con varios deportes: valen dos o más, entran los elegidos y acaban con un ganador', () => {
  assert.equal(Sports.mix(['football']), null); assert.equal(Sports.mix(['football', 'football']), null); assert.equal(Sports.mix('football'), null); assert.deepEqual(Sports.mix(['volley', 'ajedrez', 'race']), ['volley', 'race']);
  const pick = Sports.IDS; for (let bits = 0; bits < 16; bits++) { const list = pick.filter((_, i) => bits & (1 << i)); if (list.length < 2) continue;
    for (const cut of ['half', '2', '8']) for (let n = 2; n <= 32; n++) { const p = Cars.plan(n, list, cut), tag = list + ' ' + n + ' ' + cut; assert.equal(p[0].n, n, tag); assert.equal(p[p.length - 1].q, 1, tag); p.forEach((r, i) => { assert.ok(list.includes(r.s), tag); assert.ok(r.q < r.n, tag); if (i) assert.equal(r.n, p[i - 1].q, tag); if (r.s === 'race') assert.ok(r.n > 2, tag); }); }
    assert.ok(new Set(Cars.plan(32, list, 'half').map((r) => r.s)).size === list.length, 'con 32 personas se juega a todo: ' + list); }
});

test('servidor: 2 contra 2 de voleibol, deportes a elegir y por equipos hasta 6 contra 6', async (t) => {
  const { spawn } = require('child_process'), port = 41000 + Math.floor(Math.random() * 9000), srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: port, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', DATA_DIR: fs.mkdtempSync(path.join(require('os').tmpdir(), 'voley-')) }), stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => srv.kill()); await new Promise((r) => srv.stdout.once('data', r));
  assert.match(await (await fetch('http://127.0.0.1:' + port + '/voleibol')).text(), /<title>Voleibol/);
  const all = []; for (let i = 0; i < 4; i++) { const c = await client(port); c.send({ t: 'hello', name: 'V' + i }); all.push(c); } const [a, b] = all;
  a.send({ t: 'party_create' }); const { code } = await a.wait((m) => m.t === 'party'); for (const c of all.slice(1)) c.send({ t: 'party_join', code }); await a.wait((m) => m.t === 'party' && m.members.length === 4);
  a.send({ t: 'party_set', sport: 'mix', mix: ['volley'] }); assert.equal((await a.wait((m) => m.t === 'party' && m.settings.sport === 'mix')).settings.mix.length, Sports.IDS.length, 'con uno solo no se cambia');
  a.send({ t: 'party_set', mix: ['volley', 'football'] }); assert.deepEqual((await b.wait((m) => m.t === 'party' && m.settings.mix.length === 2)).settings.mix, ['volley', 'football']);
  a.send({ t: 'party_tourney' }); const st = await Promise.all(all.map((c) => c.wait((m) => m.t === 'match_start'))); assert.ok(st.every((m) => m.sport === 'volley' && m.players.length === 2));
  const tr = (await a.wait((m) => m.t === 'party' && m.tourney)).tourney; assert.deepEqual(tr.plan.map((r) => r.s), ['volley', 'football']); a.send({ t: 'party_tourney_stop' }); await a.wait((m) => m.t === 'party' && m.tourney && m.tourney.status === 'cancelled'); for (const c of all) c.send({ t: 'leave_match' });
  a.send({ t: 'party_set', sport: 'volley', foot: 'teams' }); await a.wait((m) => m.t === 'party' && m.settings.sport === 'volley' && m.settings.foot === 'teams' && m.members.every((x) => !x.busy)); a.send({ t: 'party_tourney' });
  const big = await Promise.all(all.map((c) => c.wait((m) => m.t === 'match_start' && m.players.length === 4))); assert.equal(new Set(big.map((m) => m.mid)).size, 1); assert.equal(big[0].sport, 'volley'); assert.equal(big[0].squad, 1);
  const snap = await a.wait((m) => m.t === 'snap' && m.s.sport === 'volley' && m.s.p.length === 4); assert.equal(snap.s.p.length, 4); for (const c of all) c.close();
});

test('se puede sacar por abajo (C) o por arriba (F): el alto va más tenso', () => {
  const fly = (k) => { const g = V.createGame({ countdown: 0 }), p = g.players[g.serve.i]; for (let i = 0; i < 20; i++) V.step(g, 1 / 60); V.setInput(p.inp, { [k]: true }); V.step(g, 1 / 60); assert.equal(g.serve, null); assert.equal(p.an, k === 'c' ? 7 : 6); return { up: -g.ball.vy, vx: Math.abs(g.ball.vx) }; };
  for (let i = 0; i < 10; i++) { const low = fly('c'), high = fly('f'); assert.ok(high.vx > low.vx && high.up < low.up); }
});
