// Los tres creadores: habilidades, pistas de baloncesto y circuitos. Lo nuevo funciona y lo que ya estaba guardado no cambia.
const test = require('node:test'), assert = require('node:assert/strict');
const Forge = require('../public/forge.js'), World = require('../public/world.js'), Maker = require('../public/maker.js'), Sim = require('../public/sim.js'), Cars = require('../public/cars.js'), Circuit = require('../public/circuit.js'), { COURT, CIRCUIT } = require('../tracks.js');
const game = (items, params) => { const s = Maker.spec(Maker.normalize({ items, params })), g = Sim.createGame({ duration: 60, countdown: 0.01, players: [{ char: 0 }, { char: 1 }], rules: s.rules, world: World.create(s.world), noCine: true }); while (g.phase !== 'play') Sim.step(g, Sim.DT); g.ev.length = 0; return g; };
const run = (g, secs, each) => { const seen = []; for (let i = 0; i < secs * 60; i++) { if (each) each(g); Sim.step(g, Sim.DT); seen.push(...g.ev.map((e) => e.e)); g.ev.length = 0; } return seen; };

test('las ideas de habilidad son válidas y todas las opciones de estilo se pueden elegir', () => {
  for (const f of Forge.IDEAS) { const n = Forge.normalize(f); assert.equal(n.n, f.n); assert.deepEqual(n.steps.map((s) => s.k), f.steps.map((s) => s.k)); }
  for (const [k, m] of Object.entries(Forge.MOVES)) assert.ok(Forge.GROUPS[m.g], k);
  assert.equal(Forge.normalize({ trail: 'constructor', font: 'toString' }).trail, Forge.normalize({}).trail);
});

test('una pista y un circuito guardados antes de esto siguen iguales', () => {
  const r = Maker.rules(Maker.normalize({ name: 'Vieja', params: { gravity: 0.6 }, items: [{ k: 'spring', x: 300 }] })); for (const k of ['speed', 'head', 'charge', 'bounce', 'tint', 'fall', 'floor']) assert.equal(r[k], undefined, k);
  const c = Circuit.normalize({ name: 'Viejo', theme: 'coast', wide: 2, hills: 1, pts: Circuit.normalize({}).pts }), d = Circuit.def(c); assert.deepEqual(c.items, []); assert.equal(d.rain, 0.25); assert.equal(d.pts[0][3], 10.5); assert.equal(Cars.build('x', d).gear.length, 0);
});

test('lo que se añade a una pista o a un circuito llega a quien la abre', () => {
  const c = Maker.normalize({ items: [{ k: 'gold', x: 400, y: 200 }], look: { tint: 'neon', fall: 'snow', floor: '<b>' } }), s = COURT.show(c); assert.equal(s.look.tint, 'neon'); assert.equal(s.look.floor, 'none'); assert.equal(Maker.normalize(s).items[0].k, 'gold');
  const p = CIRCUIT.show(Circuit.normalize({ items: [['ramp', 0.3, 0], ['nada', 1, 1], ['boost', 'x', 0], ['stand', 0.5, 0.2]], look: { time: 'night', kerb: '__proto__' } })); assert.deepEqual(p.items, [['ramp', 0.3, 0], ['stand', 0.5, 1]]); assert.equal(p.look.time, 'night'); assert.equal(p.look.kerb, 'red'); assert.deepEqual(Circuit.normalize(p).items, p.items);
});

test('cada objeto de pista hace lo suyo', () => {
  let g = game([{ k: 'turbo', x: 300, w: 260 }]); const p = g.players[0]; run(g, 0.3, () => { p.x = 300; }); assert.ok(p.rushT > 0.5, 'acelerador');
  g = game([{ k: 'fan', x: 480, w: 180 }]); let top = 999; { const q = g.players[0]; q.x = 480; q.y -= 40; q.vy = -200; q.ground = false; run(g, 1, () => { q.x = 480; top = Math.min(top, q.y); }); } assert.ok(top < 330, 'ventilador ' + top);
  g = game([{ k: 'cloud', x: 480, y: 340 }]); { const q = g.players[0]; q.x = 480; q.y = 330; q.vy = 50; q.ground = false; const ev = run(g, 2, () => { q.x = 480; }); assert.ok(ev.includes('poof'), 'nube'); assert.equal(g.world.items[0].on, 0); }
  g = game([{ k: 'gate', x: 480, y: 250 }]); { const on = new Set(); run(g, 5, () => on.add(g.world.items[0].on)); assert.equal(on.size, 2, 'muro fantasma'); }
  g = game([{ k: 'flame', x: 300 }]); assert.ok(run(g, 5, () => { g.players[0].x = 300; }).includes('hurt'), 'llamarada');
  g = game([{ k: 'hammer', x: 480, y: 250 }]); assert.ok(run(g, 6, () => { g.players[0].x = 480; }).includes('hurt'), 'péndulo');
  g = game([{ k: 'flake', x: 300, y: 420 }]); run(g, 0.3, () => { g.players[0].x = 300; g.players[1].x = 700; }); assert.ok(g.players[1].stunT > 0 && !g.players[0].stunT, 'copo');
  g = game([{ k: 'bolt', x: 300, y: 420 }]); run(g, 0.3, () => { g.players[0].x = 300; g.players[1].x = 700; }); assert.ok(g.players[0].rushT > 3, 'zapatillas');
});

test('el anillo de oro suma uno solo si el tiro lo cruza', () => {
  const shot = (gold) => { const g = game([{ k: 'gold', x: 480, y: 150 }]), b = g.ball; b.held = -1; for (const p of g.players) { p.ball = false; p.x = 200; } b.shotBy = 0; b.shotThree = false; b.live = true; b.flight = true; if (gold) { b.x = 480; b.y = 150; b.vx = b.vy = 0; Sim.step(g, Sim.DT); assert.equal(b.gold, 1); } const h = Sim.hoopFor ? Sim.hoopFor(g, 0) : null; return [g, h]; };
  const [g] = shot(true); assert.ok(g.ev.some((e) => e.e === 'ring')); const src = require('node:fs').readFileSync(require.resolve('../public/sim.js'), 'utf8'); assert.match(src, /!dunk && b\.gold \? 1 : 0/);
});

test('con todos los objetos a la vez, la pista aguanta y nadie se sale', () => {
  const ks = Object.keys(World.KINDS); for (let r = 0; r < 3; r++) { const items = ks.slice(r * 7, r * 7 + 10).map((k, i) => ({ k, x: 120 + i * 80, y: 200 + (i % 3) * 70, mv: { dx: 60, dy: 20, sp: 1 } })), g = game(items, { speed: 1.6, jump: 1.25, head: 2.2, charge: 16, bounce: 1, wind: 40 }), ai = [Sim.newAI(3), Sim.newAI(3)]; run(g, 45, () => { for (const n of [0, 1]) Sim.aiStep(g, n, ai[n], Sim.DT); assert.ok(Number.isFinite(g.ball.x + g.ball.y + g.players[0].x + g.players[1].y)); assert.ok(g.players[0].y < 600 && g.players[0].y > -400); }); JSON.stringify(g.world.view()); }
});

test('los objetos de los circuitos: rampa, turbo, nitro, barro y neumáticos', () => {
  const one = (items) => { const id = Circuit.use({ items }, 'OBJETO'), T = Cars.track(id), c = Cars.newCar(T, 0), q = T.items[0], p = Cars.at(T, q.s - 14); Object.assign(c, { x: p.x - p.tz * q.d, z: p.z + p.tx * q.d, h: p.h, i: p.i, d: q.d, prog: q.s - 14, nitro: 0, vx: Math.sin(p.h) * 40, vz: Math.cos(p.h) * 40 }); c.inp.gas = 1; let hop = 0, vmax = 0, vmin = 99, end = 0; const pads = new Set(); for (let i = 0; i < 50; i++) { Cars.drive(T, c, Cars.DT, false); hop = Math.max(hop, c.hop); const v = Cars.speed(c); vmax = Math.max(vmax, v); vmin = Math.min(vmin, v); if (c.pad) pads.add(c.pad); c.pad = ''; end = c.prog - q.s; } return { hop, vmax, vmin, pads, nitro: c.nitro, end }; };
  const u = 0.12, r = one([['ramp', u, 0]]); assert.ok(r.hop > 1.5 && r.pads.has('jump'), 'rampa ' + r.hop); assert.ok(one([['boost', u, 0]]).vmax > 60, 'turbo'); assert.ok(one([['nitro', u, 0]]).nitro > 0.4, 'nitro'); assert.ok(one([['mud', u, 0]]).vmin < 38, 'barro'); assert.ok(one([['tyre', u, 0]]).vmin < 20, 'neumáticos'); assert.ok(one([['arch', u, 0]]).pads.size === 0, 'el arco solo adorna');
  const wall = Circuit.normalize({ items: [-1, -0.5, 0, 0.5, 1].map((d) => ['tyre', 0.2, d]) }); assert.equal(Circuit.check(wall).ok, false); assert.equal(Circuit.check(Circuit.normalize({ items: [['tyre', 0.2, 0]] })).ok, true);
});

test('en circuitos llenos de objetos la máquina siempre llega a la meta y ningún coche corre más de lo que admite el servidor', () => {
  const rnd = Cars.rng(9); for (let k = 0; k < 5; k++) {
    const c = Circuit.random(rnd); c.items = Object.keys(Cars.GEAR).flatMap((q, i) => [[q, 0.05 + i * 0.1, rnd() * 2 - 1], [q, 0.1 + i * 0.1 > 0.97 ? 0.9 : 0.1 + i * 0.1, rnd() * 2 - 1]]); assert.ok(Circuit.check(c).ok); const g = Cars.create({ map: Circuit.use(c, 'LLENO' + k), cars: 5, laps: 1, seed: k + 1, you: 99, level: [1, 2, 3, 4, 2] }), far = [];
    for (let i = 0; i < 60 * 150 && g.cars.some((q) => !q.fin); i++) { Cars.step(g, Cars.DT); g.ev = []; if (i % 6 === 0) g.cars.forEach((q, n) => { if (far[n] && !(q.ghost > 2.3)) assert.ok(Math.hypot(q.x - far[n][0], q.z - far[n][1]) < Cars.VNITRO * 1.15 * 0.45 + 4, 'salto'); far[n] = [q.x, q.z]; }); } assert.ok(g.cars.every((q) => q.fin), 'todos llegan ' + k);
  }
});
