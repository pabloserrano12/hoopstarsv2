'use strict';
// Turbogol: física, reglas, máquina, red y grupos.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
const T = require('../public/turbo.js'), Sim = require('../public/sim.js'), Net = require('../public/netcode.js'), client = require('./ws.js'), net = require('node:net');
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const men = (n) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, char: i % 5, team: i % 6 }));
const start = (o) => { const g = T.createGame(Object.assign({ players: men(2), countdown: 0, duration: 60 }, o)); for (let i = 0; i < 90 && (g.phase !== 'play' || g.hold > 0); i++) T.step(g, T.DT); g.phase = 'play'; g.hold = 0; T.step(g, T.DT); return g; };
const run = (g, n) => { for (let i = 0; i < n; i++) T.step(g, T.DT); };

test('turbogol: el coche sube por la pared, vuela con el turbo y aterriza de pie', () => {
  const g = start({ training: true }), p = g.players[0]; g.ball.y = 100; g.ball.x = 720; T.setInput(p.inp, { l: true, x: true }); let top = p.y; for (let i = 0; i < 240; i++) { T.step(g, T.DT); top = Math.min(top, p.y); } assert.ok(top < 300, 'sube por la pared: ' + top);
  Object.assign(p, { x: 700, y: T.H - T.REST, vx: 0, vy: 0, a: 0, gr: 1, m: 100, pj: 0 }); T.setInput(p.inp, { u: true }); T.step(g, T.DT); T.setInput(p.inp, { l: true }); run(g, 18); assert.ok(Math.sin(p.a) < -0.7, 'con ← levanta el morro'); T.setInput(p.inp, { z: true }); run(g, 42); assert.ok(p.y < T.H - 200, 'vuela'); assert.ok(p.m < 80); T.setInput(p.inp, {}); run(g, 240); assert.equal(p.gr, 1); assert.ok(Math.abs(Math.sin(p.a)) < 0.1, 'de pie'); assert.equal(p.m, 100, 'el turbo se recarga');
});
test('turbogol: el segundo salto en el aire es una pirueta y pega más fuerte', () => {
  const hit = (flip) => { const c = { x: 0, y: 0, vx: 400, vy: 0, a: 0, fl: flip ? 0.4 : 0, gr: 0 }, b = { x: 62, y: 0, vx: 0, vy: 0 }; T.touch(c, b); return b.vx; }; assert.ok(hit(true) > hit(false) + 150);
  const g = start(), p = g.players[0]; T.setInput(p.inp, { u: true }); T.step(g, T.DT); T.setInput(p.inp, {}); run(g, 8); g.ev = []; T.setInput(p.inp, { u: true, r: true }); T.step(g, T.DT); assert.ok(g.ev.some((e) => e.e === 'cflip')); assert.ok(p.fl > 0);
});
test('turbogol: solo con ← y → se da la vuelta entera, y en el techo cada flecha va hacia su lado', () => {
  const g = start({ training: true, mode: 'fulltank' }), p = g.players[0]; g.ball.y = 300; T.setInput(p.inp, { r: true, z: true }); const seen = new Set(); for (let i = 0; i < 500; i++) { g.ball.x = 720; g.ball.y = 300; g.ball.vx = g.ball.vy = 0; T.step(g, T.DT); if (p.gr) { const s = T.surf(p.x, p.y); if (Math.abs(s.nx) > 0.9 || Math.abs(s.ny) > 0.9) seen.add(Math.round(s.nx) + ',' + Math.round(s.ny)); } } assert.equal(seen.size, 4, 'suelo, paredes y techo: ' + [...seen]);
  Object.assign(p, { x: 500, y: T.REST, vx: 0, vy: 0, a: 0, f: -1, gr: 1, ks: 0 }); T.setInput(p.inp, { r: true }); run(g, 12); assert.ok(p.x > 505, 'en el techo, → va a la derecha');
});
test('turbogol: gol, última jugada y gol de oro', () => {
  const g = start(); Object.assign(g.ball, { x: T.W - 60, y: 480, vx: 900, vy: 0, last: 0 }); g.touches[0] = 0; run(g, 20); assert.deepEqual(g.scores, [1, 0]); assert.equal(g.last.own, 0); assert.equal(g.phase, 'scored'); run(g, 240); assert.equal(g.phase, 'play');
  Object.assign(g.ball, { x: 700, y: 200, vx: 0, vy: -300 }); g.remaining = 0.05; run(g, 10); assert.equal(g.phase, 'play', 'el balón sigue en el aire'); run(g, 260); assert.equal(g.phase, 'over'); assert.equal(g.winner, 0);
  const h = start(); h.remaining = 0.05; Object.assign(h.ball, { x: 700, y: T.H - 40, vx: 0, vy: 100 }); run(h, 40); assert.ok(h.overtime); assert.equal(h.phase, 'play'); run(h, 80); Object.assign(h.ball, { x: 60, y: 480, vx: -900, vy: 0 }); h.touches = [-1, -1]; run(h, 200); assert.equal(h.winner, 1); assert.equal(h.last.own, 1, 'nadie del otro equipo la había tocado');
});
test('turbogol: contra la máquina todos los modos acaban, sin salirse ni números raros', () => {
  for (const mode of ['', ...Sim.dayModes('turbo')]) for (const n of [2, 4]) {
    const g = T.createGame({ players: men(n), countdown: 0, duration: 30, mode }), ai = g.players.map(() => T.newAI(3)); let k = 0;
    for (; g.phase !== 'over' && k < 60 * 400; k++) { ai.forEach((a, i) => T.aiStep(g, i, a)); T.step(g, T.DT); g.ev = []; for (const p of g.players) assert.ok(p.x > 0 && p.x < T.W && p.y > 0 && p.y < T.H && Number.isFinite(p.a), mode); assert.ok(g.ball.y > 0 && g.ball.y < T.H); }
    assert.equal(g.phase, 'over', mode + ' ' + n); assert.ok(g.winner === 0 || g.winner === 1);
  }
});
test('turbogol: aplastar el balón contra una pared no lo saca del campo', () => {
  for (const [bx, by, cx, cy] of [[700, 31, 700, 34], [700, T.H - 31, 700, T.H - 34], [31, 200, 34, 200], [T.W - 31, 200, T.W - 34, 200]]) { const g = start(); g.hold = 0; Object.assign(g.ball, { x: bx, y: by, vx: 0, vy: 0 }); g.players.forEach((p) => Object.assign(p, { x: cx + (cx < 700 ? 20 : cx > 700 ? -20 : 0), y: cy + (cy < 100 ? 20 : cy > 600 ? -20 : 0), vx: 0, vy: 0, gr: 0 })); T.step(g, T.DT); const b = g.ball; assert.ok(b.x >= 30 && b.x <= T.W - 30 && b.y >= 30 && b.y <= T.H - 30, [b.x, b.y].join()); }
});
test('turbogol: la máquina difícil gana casi siempre a la fácil', () => {
  let won = 0; for (let k = 0; k < 14; k++) { const g = T.createGame({ players: men(2), countdown: 0, duration: 60 }), ai = [T.newAI(3), T.newAI(1)]; for (let i = 0; g.phase !== 'over' && i < 30000; i++) { ai.forEach((a, j) => T.aiStep(g, j, a)); T.step(g, T.DT); g.ev = []; } won += g.winner === 0 ? 1 : 0; } assert.ok(won >= 10, won + ' de 14');
});
test('turbogol en línea: responde al momento y el balón no pega tirones con 160 ms', () => {
  const g = T.createGame({ players: men(2), countdown: 0.05, duration: 60 }), net = Net.create({ players: men(2), you: 0, sport: 'turbo', mode: '' }), ai = [T.newAI(3), T.newAI(3)], ghost = { inp: {} }, up = [], down = []; for (let i = 0; i < 5; i++) net.pong(160); let held = '', prev = null, jumps = 0, frames = 0, far = 0, worst = 0;
  for (let n = 1; n <= 60 * 40 && g.phase !== 'over'; n++) {
    const now = n / 60; ai.forEach((a, i) => T.aiStep(g, i, a)); ghost.inp = Object.assign({}, g.players[0].inp); const key = JSON.stringify(ghost.inp); if (key !== held) { held = key; net.input(ghost.inp, 0, now); up.push([now + 0.08, ghost.inp]); } T.setInput(g.players[0].inp, ghost.now || {}); while (up.length && up[0][0] <= now) ghost.now = up.shift()[1]; T.setInput(g.players[0].inp, ghost.now || {});
    T.step(g, T.DT); if (n % 2 === 0) down.push([now + 0.08, JSON.stringify(T.snapshot(g)), n]); while (down.length && down[0][0] <= now) { const d = down.shift(); net.snap(JSON.parse(d[1]), d[2], now); }
    const v = net.view(now, 1 / 60); if (!v) continue; assert.ok(Number.isFinite(v.b.x + v.p[0].x + v.p[0].a)); if (prev && v.ph === 'play' && !v.hold && prev.ph === 'play' && !prev.hold) { const d = Math.hypot(v.b.x - prev.b.x, v.b.y - prev.b.y); frames++; worst = Math.max(worst, d); if (d > 45) jumps++; } prev = v;
  }
  assert.ok(frames > 600); assert.ok(jumps / frames < 0.015, jumps + ' saltos en ' + frames + ' fotogramas, el mayor de ' + worst.toFixed(0));
  const n2 = Net.create({ players: men(2), you: 0, sport: 'turbo', mode: '' }), h = start(); n2.pong(200); n2.snap(JSON.parse(JSON.stringify(T.snapshot(h))), 60, 1); const a = n2.view(1, 1 / 60).p[0].x; n2.input({ r: true, x: true }, 0, 1); const b = n2.view(1.1, 0.1).p[0].x; assert.ok(b - a > 5, 'a los 100 ms ya se ha movido: ' + (b - a));
});
test('turbogol: el fotograma pesa poco', () => { const g = start({ players: men(4) }); assert.ok(JSON.stringify(T.snapshot(g)).length < 1300); });

test('turbogol en grupo: cuatro personas juegan dos contra dos y las teclas llegan', async (t) => {
  const port = await freePort(), cp = require('node:child_process').spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: String(port), UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', DATA_DIR: require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'turbo-')) }), stdio: ['ignore', 'pipe', 'inherit'] }); t.after(() => cp.kill());
  await new Promise((ok) => cp.stdout.once('data', ok)); const all = await Promise.all([0, 1, 2, 3].map(() => client(port))); t.after(() => all.forEach((c) => c.close()));
  all.forEach((c, i) => c.send({ t: 'hello', name: 'J' + i, char: 0, team: i, gid: String(i).repeat(20) })); all[0].send({ t: 'party_create' }); const p = await all[0].wait((m) => m.t === 'party'); for (const c of all.slice(1)) c.send({ t: 'party_join', code: p.code }); await all[0].wait((m) => m.t === 'party' && m.members.length === 4);
  all[0].send({ t: 'party_set', sport: 'turbo' }); await all[1].wait((m) => m.t === 'party' && m.settings.sport === 'turbo'); all[0].send({ t: 'party_go', kind: 'doubles' });
  const s = await all[1].wait((m) => m.t === 'match_start'); assert.equal(s.sport, 'turbo'); assert.equal(s.players.length, 4); const q = await all[1].wait((m) => m.t === 'snap'); assert.equal(q.s.sport, 'turbo'); assert.equal(q.s.p.length, 4);
});
