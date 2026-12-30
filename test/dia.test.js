'use strict';
// Modos de hoy: uno distinto cada día en cada deporte, en solitario y en grupo.
const test = require('node:test'), assert = require('node:assert'), path = require('path');
const Sim = require('../public/sim.js'), Football = require('../public/football.js'), Volley = require('../public/volley.js'), Cars = require('../public/cars.js'), Sports = require('../public/sports.js'), client = require('./ws.js');
const E = { football: Football, volley: Volley }, M = Sim.MODES, men = (n) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, char: i % 5, team: i % 6 }));
const after = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

test('cada deporte tiene varios modos y no repite hasta pasar por todos', () => {
  for (const s of Sports.IDS) {
    const l = Sim.dayModes(s); assert.ok(l.length >= 5, s); const seen = l.map((_, i) => Sim.modeOfDay(s, after('2026-12-30', i))); assert.deepEqual(seen.slice().sort(), l.slice().sort(), s); assert.equal(Sim.modeOfDay(s, '2027-01-05'), Sim.modeOfDay(s, '2027-01-05'));
    for (const id of l) assert.ok(M[id].name && M[id].icon && M[id].text, id);
  }
  assert.equal(Sim.gameDay(Date.parse('2026-12-30T23:30:00Z')), '2026-12-31', 'el día cambia a medianoche en España');
  for (let i = 0; i < 200; i++) assert.ok(!M[Sim.resolveMode('random')].day, 'los modos locos siguen siendo los de siempre');
});

test('fútbol y voleibol: todos los modos acaban, con números sanos y sin contagiar al partido de al lado', () => {
  const out = [];
  for (const s of ['football', 'volley']) for (const id of ['', ...Sim.dayModes(s)]) for (const n of [2, 4, 12]) {
    let sum = 0; const N = n === 2 ? 6 : 2;
    for (let k = 0; k < N; k++) {
      const G = E[s], g = G.createGame({ mode: id, players: men(n), countdown: 0, duration: 60 }), o = G.createGame({ players: men(2), countdown: 0, duration: 60 }), ai = g.players.map(() => G.newAI(2)); let f = 0;
      for (; g.phase !== 'over' && f < 60 * 400; f++) { g.players.forEach((_, i) => G.aiStep(g, i, ai[i], G.DT)); G.step(g, G.DT); G.step(o, G.DT); assert.ok(Number.isFinite(g.ball.x + g.ball.y + g.players[0].x)); g.ev = []; }
      assert.equal(g.phase, 'over', id + ' ' + n); assert.equal(G.snapshot(g).md, id); assert.equal(G.snapshot(o).md, ''); sum += g.scores[0] + g.scores[1];
    }
    if (n === 2) out.push((id || s) + ' ' + (sum / N).toFixed(1)); assert.ok(sum > 0, id + ': alguien marca');
  }
  console.log('# puntos por partido: ' + out.join(', '));
});

test('cada modo cambia lo que dice', () => {
  const foot = (id) => Football.createGame({ mode: id, players: men(2), countdown: 0 }); assert.equal(foot('nokeeper').keepers.length, 0); assert.equal(foot('biggoal').keepers.length, 2); assert.equal(foot('nitro').mode, '', 'un modo de otro deporte no vale');
  const shot = (id, y) => { const g = foot(id); g.keepers = []; g.players.forEach((p) => { p.x = 200; }); Object.assign(g.ball, { owner: -1, x: 860, y, vx: 700, vy: 0 }); for (let i = 0; i < 30; i++) Football.step(g, Football.DT); return g.scores[0]; };
  assert.deepEqual([shot('', 190), shot('biggoal', 190), shot('', 225), shot('nokeeper', 225)], [0, 1, 1, 0]);
  const fall = (id) => { const g = Volley.createGame({ mode: id, players: men(2), countdown: 0 }); g.serve = null; Object.assign(g.ball, { x: 150, y: 100, vx: 0, vy: 0, last: 1 }); g.players[0].x = 400; let n = 0; while (g.phase === 'play' && n++ < 600) Volley.step(g, Volley.DT); return n; };
  assert.ok(fall('floaty') > fall('') * 1.2); assert.ok(fall('bigball') < fall(''));
  const run = (id, inp, wet) => { const g = Cars.create({ mod: M[id], map: 'coast', cars: 1, laps: 9, you: 0, seed: 3 }); g.phase = 'go'; const c = g.cars[0]; Object.assign(c.inp, inp); for (let i = 0; i < 90; i++) Cars.step(g, Cars.DT); return { v: Cars.speed(c), n: c.nitro }; };
  assert.equal(run('nitro', { gas: 1, nitro: 1 }).n, 1); assert.ok(run('fastrace', { gas: 1 }).v > run('', { gas: 1 }).v * 1.1); assert.ok(run('drifters', { gas: 1 }).n <= 0.36);
});

test('carreras: con cualquier modo los coches de la máquina llegan a la meta', () => {
  const out = []; for (const id of ['', ...Sim.dayModes('race')]) for (const map of Cars.MAP_IDS) {
    const g = Cars.create({ mod: M[id], map, cars: 4, laps: 2, you: 0, seed: 5, level: [2, 1, 2, 3] }); for (let i = 0; i < 60 * 400 && g.cars.some((c) => !c.fin); i++) { g.ev = []; Cars.step(g, Cars.DT); }
    assert.ok(g.cars.every((c) => c.fin && Number.isFinite(c.x)), id + ' ' + map); if (map === 'coast') out.push((id || 'normal') + ' ' + g.cars[2].fin.toFixed(0) + ' s');
  }
  console.log('# dos vueltas en la costa: ' + out.join(', '));
});

test('servidor: el anfitrión activa el modo de hoy y vale para partidos, carreras y torneos', async (t) => {
  const { spawn } = require('child_process'), port = 41000 + Math.floor(Math.random() * 9000), srv = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: require('fs').mkdtempSync(path.join(require('os').tmpdir(), 'hs-')), UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }) });
  t.after(() => srv.kill()); await new Promise((r) => srv.stdout.once('data', r));
  const all = []; for (let i = 0; i < 4; i++) { const c = await client(port); c.send({ t: 'hello', name: 'D' + i }); all.push(c); } const [a, b] = all; let last = 0;
  a.send({ t: 'party_create' }); const { code } = await a.wait((m) => m.t === 'party'); for (const c of all.slice(1)) c.send({ t: 'party_join', code }); await a.wait((m) => m.t === 'party' && m.members.length === 4);
  b.send({ t: 'party_set', daily: true }); a.send({ t: 'party_set', daily: true, sport: 'football' }); const st = await b.wait((m) => m.t === 'party' && m.settings.daily); assert.equal(st.settings.sport, 'football', 'solo lo cambia el anfitrión');
  const go = async (set, kind) => {
    const from = last, start = (c) => c.wait((x) => x.t === 'match_start' && x.mid > from); a.send(Object.assign({ t: 'party_set' }, set)); a.send({ t: kind === 'tourney' ? 'party_tourney' : 'party_go', kind });
    const got = kind === 'tourney' ? await Promise.all(all.map(start)) : [await Promise.any(all.map(start))]; last = Math.max(...got.map((x) => x.mid)); if (kind === 'tourney') a.send({ t: 'party_tourney_stop' }); await new Promise((r) => setTimeout(r, 150)); for (const c of all) c.send({ t: 'leave_match' }); await new Promise((r) => setTimeout(r, 250)); return got[0];
  };
  for (const s of Sports.IDS) { const m = await go({ sport: s }, 'duel'); assert.equal(m.sport, s); assert.equal(m.mode, Sim.modeOfDay(s)); }
  let m = await go({ sport: 'volley' }, 'doubles'); assert.deepEqual([m.players.length, m.mode], [4, Sim.modeOfDay('volley')]);
  m = await go({ sport: 'mix', mix: ['football', 'volley'] }, 'tourney'); assert.equal(m.mode, Sim.modeOfDay(m.sport)); m = await go({ sport: 'race' }, 'tourney'); assert.equal(m.mode, Sim.modeOfDay('race'));
  m = await go({ sport: 'crazy', crazy: 'moon' }, 'duel'); assert.equal(m.mode, 'moon', 'los modos locos mandan'); m = await go({ sport: 'football', daily: false }, 'duel'); assert.equal(m.mode, ''); for (const c of all) c.close();
});
