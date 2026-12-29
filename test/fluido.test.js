'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Net = require('../public/netcode.js'), Sim = require('../public/sim.js'), Football = require('../public/football.js'), Volley = require('../public/volley.js');

// Un partido con red de mentira: el servidor a 60 pasos por segundo, un fotograma cada 2, y todo llega `lag` segundos tarde (con baile `jit`).
function play({ sport, engine, lag, jit, secs, keys, setup }) {
  const players = [{ name: 'A', char: 0, team: 0 }, { name: 'B', char: 1, team: 1 }], g = engine.createGame({ players, duration: 90, countdown: 0.05 }); if (setup) setup(g);
  const net = Net.create({ players, you: 0, sport, mode: '' }), up = [], down = [], log = []; let seed = 7, lastUp = 0, lastDown = 0, now = 0, held = ''; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wire = (last) => Math.max(last + 1e-4, now + lag + rnd() * jit);
  for (let i = 0; i < 5; i++) net.pong((lag * 2 + jit) * 1000);
  for (let n = 1; n <= secs * 60; n++) {
    now = n / 60; const k = keys(now), key = JSON.stringify(k);
    if (key !== held) { held = key; net.input(k, 0, now); up.push([lastUp = wire(lastUp), k]); }
    while (up.length && up[0][0] <= now) engine.setInput(g.players[0].inp, up.shift()[1]);
    engine.step(g, 1 / 60); if (n % 2 === 0) down.push([lastDown = wire(lastDown), JSON.stringify(engine.snapshot(g)), n]);
    while (down.length && down[0][0] <= now) { const d = down.shift(); net.snap(JSON.parse(d[1]), d[2], now); }
    const v = net.view(now, 1 / 60); log.push({ now, v: v && { x: v.p[0].x, y: v.p[0].y, sm: v.p[0].sm, sh: v.p[0].sh, ox: v.p[1].x }, sx: g.players[0].x, sy: g.players[0].y, aim: g.players[0].shoot && !g.players[0].shoot.rel ? g.players[0].shoot.aim : null, ox: g.players[1].x });
  }
  return { log, net, g };
}
const still = { l: false, r: false, u: false, d: false, x: false, z: false }, key = (o) => Object.assign({}, still, o);

for (const [sport, engine] of [['basketball', Sim], ['football', Football], ['volley', Volley]]) test('con 200 ms de ida y vuelta, tu jugador responde al momento: ' + sport, () => {
  const noServe = (g) => { if (g.serve) g.serve.i = 1; }, { log } = play({ sport, engine, lag: 0.1, jit: 0.02, secs: 3, setup: noServe, keys: (t) => (t < 1 ? still : t < 1.5 ? key({ l: true }) : t < 2 ? key({ r: true }) : still) });
  const at = (t) => log[Math.round(t * 60) - 1], from = at(1).v.x; assert.ok(from - at(1.09).v.x > 3, 'a los 90 ms ya se mueve: ' + (from - at(1.09).v.x)); assert.ok(Math.abs(at(1.09).sx - at(1).sx) < 1, 'el servidor aún no se ha enterado');
  assert.ok(Math.abs(at(3).v.x - at(3).sx) < 6, 'al parar acaba donde dice el servidor: ' + (at(3).v.x - at(3).sx));
  let worst = 0; for (let i = 90; i < log.length; i++) worst = Math.max(worst, Math.abs((log[i].v.x - log[i - 1].v.x))); assert.ok(worst < 12, 'sin saltos: ' + worst);
});

test('la barra del tiro enseña lo que valdrá en el servidor al soltar', () => {
  const { log } = play({ sport: 'basketball', engine: Sim, lag: 0.12, jit: 0, secs: 3, setup: (g) => { g.phase = 'play'; g.tip = false; Sim.giveBall(g, 0); g.players[0].x = 400; g.players[1].x = 900; }, keys: (t) => (t < 1 || t > 1.3 ? still : key({ u: true })) });
  const mine = log.filter((l) => l.now > 1 && l.now <= 1.3 && l.v.sm > 0), shown = mine[mine.length - 1].v.sm, real = log.filter((l) => l.aim != null).map((l) => l.aim).pop();
  assert.ok(mine[0].now < 1.05, 'sale al pulsar'); assert.ok(Math.abs(shown - real) < 0.08, 'enseñado ' + shown + ', real ' + real);
});

test('el rival se ve sin tirones aunque los mensajes lleguen a destiempo', () => {
  const ai = Sim.newAI(2); let game; const { log } = play({ sport: 'basketball', engine: Object.assign({}, Sim, { step(g, dt) { game = g; g.players[1].vx = 0; g.players[1].x = 600 + 200 * Math.sin(g.t * 2); Sim.step(g, dt); g.players[1].x = 600 + 200 * Math.sin(g.t * 2); } }), lag: 0.05, jit: 0.07, secs: 5, keys: () => still }); assert.ok(ai && game);
  const d = []; for (let i = 180; i < log.length; i++) d.push(log[i].v.ox - log[i - 1].v.ox); let jerk = 0; for (let i = 1; i < d.length; i++) jerk = Math.max(jerk, Math.abs(d[i] - d[i - 1])); assert.ok(jerk < 6, 'tirón máximo de ' + jerk.toFixed(1) + ' px entre fotogramas');
});

test('las barras de señal bajan cuando empeora la conexión', () => {
  const mk = (ms) => { const n = Net.create({ players: [{}, {}], you: 0, sport: 'basketball' }); for (let i = 0; i < 5; i++) n.pong(ms); n.snap(Sim.snapshot(Sim.createGame({})), 1, 1); return n; };
  assert.equal(mk(40).signal(1.1).bars, 4); assert.equal(mk(200).signal(1.1).bars, 2); assert.equal(mk(700).signal(1.1).bars, 1); assert.equal(mk(40).signal(4).bars, 0);
});
