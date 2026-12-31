'use strict';
// Online justo: robar, taponar, entrar y tirar tienen que salir igual con buena o con mala conexión.
const test = require('node:test'), assert = require('node:assert/strict');
const Net = require('../public/netcode.js'), Sim = require('../public/sim.js'), Football = require('../public/football.js');

/* Servidor y jugador unidos por una red de mentira: todo tarda `lag` segundos (más un baile `jit`) en ir y otro tanto en volver.
   `keys` decide mirando solo lo que se ve en la pantalla, como una persona. `fair: false` es el juego sin compensar. */
function online({ engine, sport, lag, jit = 0, secs, keys, world, fair = true }) {
  const players = [{ name: 'A', char: 0, team: 0 }, { name: 'B', char: 0, team: 1 }], g = engine.createGame({ players, duration: 900, countdown: 0.05 }), net = Net.create({ players, you: 0, sport, mode: '' });
  const up = [], down = [], out = []; let seed = 11, lastUp = 0, lastDown = 0, held = '', v = null; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wire = (last, now) => Math.max(last + 1e-4, now + lag + rnd() * jit);
  for (let i = 0; i < 5; i++) net.pong((lag * 2 + jit) * 1000);
  for (let n = 1; n <= secs * 60; n++) {
    const now = n / 60, k = Object.assign({ l: false, r: false, u: false, d: false, x: false, z: false }, v ? keys(v, now) : null), id = JSON.stringify(k);
    if (id !== held) { held = id; net.input(k, 0, now); up.push([lastUp = wire(lastUp, now), k, net.stamp(now)]); }
    while (up.length && up[0][0] <= now) { const [, q, s] = up.shift(), p = g.players[0]; if (fair && s.a !== undefined) { p.back = Math.max(0, Math.min(Sim.BACK, n - 1 - s.a)); g.past = g.past || []; } engine.setInput(p.inp, Object.assign({ hold: fair && s.h ? s.h / 1000 : 0 }, q)); }
    if (world) world(g, now); engine.step(g, 1 / 60); if (g.past) Sim.remember(g); out.push(...g.ev.map((e) => Object.assign({ now }, e))); g.ev = [];
    if (n % 2 === 0) down.push([lastDown = wire(lastDown, now), JSON.stringify(engine.snapshot(g)), n]);
    while (down.length && down[0][0] <= now) { const d = down.shift(); net.snap(JSON.parse(d[1]), d[2], now); }
    v = net.view(now, 1 / 60);
  }
  return { g, ev: out };
}
const pct = (a, b) => Math.round(a / Math.max(1, b) * 100);

// Un rival que va y viene botando: se le roba cuando se le ve al lado, ya escapándose. De cada 100 intentos, ¿cuántos llegan?
function steals(lag, fair) {
  let press = 0, wait = 0, was = 0; const { ev } = online({ engine: Sim, sport: 'basketball', lag, fair, secs: 240,
    world(g, now) { if (g.phase !== 'play') { g.phase = 'play'; g.tip = false; } g.time = 90; g.poss && (g.poss.t = 20); const [a, b] = g.players; if (g.ball.held !== 1) Sim.giveBall(g, 1); a.stunT = b.stunT = 0; a.stats = Object.assign({}, a.stats, { steal: 1.7 }); a.x = 480; a.y = b.y = Sim.FLOOR; b.x = 520 + 130 * Math.sin(now * 1.9); b.ground = true; b.shoot = null; g.special = null; },
    keys(v, now) { const d = v.p[1].x - v.p[0].x, away = Math.abs(d) > was; was = Math.abs(d); if (now > wait && now > 1 && away && was > 40 && was < 60) { press++; wait = now + 1.1; } return { x: now < wait - 1 }; } });
  return pct(ev.filter((e) => e.e === 'steal' && e.p === 0).length, press);
}
// Un rival que tira: se salta en cuanto se le ve saltar a él.
function blocks(lag, fair) {
  let t0 = -9, shots = 0, was = 0, jump = -9; const { ev } = online({ engine: Sim, sport: 'basketball', lag, fair, secs: 240,
    world(g, now) {
      if (g.phase !== 'play') { g.phase = 'play'; g.tip = false; } g.time = 90; if (g.poss) g.poss.t = 20; const [a, b] = g.players; a.stunT = 0;
      if (now - t0 > 2.6) { t0 = now; shots++; Sim.giveBall(g, 1); b.stunT = 0; b.shoot = null; b.y = a.y = Sim.FLOOR; b.vy = a.vy = 0; b.ground = a.ground = true; b.x = 560; a.x = 520; b.vx = a.vx = 0; g.special = null; }
      Sim.setInput(b.inp, { u: now - t0 > 0.8 && now - t0 < 1.15 }); // suelta fuera de lo verde
    },
    keys(v, now) { const s = v.p[1].sh; if (s && !was) jump = now; was = s; return { u: now >= jump && now < jump + 0.2 }; } });
  return pct(ev.filter((e) => e.e === 'block' && e.p === 0).length, shots);
}
// Fútbol: entrada al rival que pasa corriendo.
function tackles(lag, fair) {
  let press = 0, wait = 0, was = 0; const { ev } = online({ engine: Football, sport: 'football', lag, fair, secs: 240,
    world(g, now) { g.phase = 'play'; g.time = 90; const [a, b] = g.players; g.ball.owner = 1; a.x = 480; a.y = b.y = 300; a.vx = a.vy = 0; a.stealCd = Math.min(a.stealCd, 0.5); b.x = 480 + 170 * Math.sin(now * 1.6); b.vx = 0; },
    keys(v, now) { const d = Math.abs(v.p[1].x - v.p[0].x), away = d > was; was = d; if (now > wait && now > 1 && away && d > 45 && d < 65) { press++; wait = now + 1.1; } return { x: now < wait - 1 }; } });
  return pct(ev.filter((e) => e.e === 'steal' && e.p === 0).length, press);
}
// Se suelta el tiro justo cuando la barra enseña lo verde: con la red bailando tiene que seguir siendo verde.
function greens(lag, jit, fair) {
  let shots = 0, good = 0, t0 = -9, up = false; const { g } = online({ engine: Sim, sport: 'basketball', lag, jit, fair, secs: 150,
    world(g, now) { if (g.phase !== 'play') { g.phase = 'play'; g.tip = false; } g.time = 90; if (g.poss) g.poss.t = 20; const [a, b] = g.players; b.x = 60; b.stunT = 1; if (now - t0 > 2.4) { t0 = now; Sim.giveBall(g, 0); a.stunT = 0; a.shoot = null; a.x = 480; a.y = Sim.FLOOR; a.vy = a.vx = 0; a.ground = true; } if (a.shoot && a.shoot.rel && !a.shoot.seen) { a.shoot.seen = 1; shots++; if (Math.abs(a.shoot.aim - 2 / 3) <= Sim.snapshot(g).p[0].sg / 2) good++; } },
    keys(v, now) { const p = v.p[0], ready = p.b && !p.sh && p.gr; if (ready && now - t0 > 0.7 && now - t0 < 1) up = true; if (up && p.sm >= 0.655) up = false; return { u: up }; } });
  assert.ok(g && shots > 30, 'tiros: ' + shots); return pct(good, shots);
}

// Con MIDE=1 se imprime la comparación sin y con el arreglo.
if (process.env.MIDE) for (const lag of [0, 0.05, 0.1]) console.log(lag * 2000 + ' ms', JSON.stringify({ robo: [steals(lag, false), steals(lag)], tapon: [blocks(lag, false), blocks(lag)], entrada: [tackles(lag, false), tackles(lag)], verde: [greens(lag, 0.06, false), greens(lag, 0.06)] }));

test('robar al rival que se escapa funciona igual con 200 ms de retraso', () => { const near = steals(0), far = steals(0.1); assert.ok(far > 60, 'con retraso roba el ' + far + ' %'); assert.ok(Math.abs(near - far) < 25, near + ' % y ' + far + ' %'); });
test('taponar saltando cuando se ve saltar al rival, también con 200 ms', () => { assert.ok(blocks(0) > 90); assert.ok(blocks(0.1) > 85); });
test('la entrada del fútbol llega a quien se ve al lado', () => { assert.ok(tackles(0) > 90); assert.ok(tackles(0.1) > 90); });
test('soltar en lo verde es verde aunque la red baile', () => assert.ok(greens(0.1, 0.06) > 95));
test('el retraso que cuenta tiene un tope', () => {
  const g = Sim.createGame({ players: [{}, {}] }), [a, b] = g.players; g.past = []; for (let i = 0; i < 40; i++) { b.x = i; Sim.remember(g); }
  assert.equal(g.past.length, Sim.BACK + 1); a.back = 0; assert.equal(Sim.seen(g, a, b), b); a.back = Sim.BACK; assert.equal(Sim.seen(g, a, b).x, 39 - Sim.BACK); a.back = 99; assert.equal(Sim.seen(g, a, b), b, 'más allá de lo guardado, la posición de ahora');
});
