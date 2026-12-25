'use strict';
const test = require('node:test'), assert = require('node:assert');
const Sim = require('../public/sim.js'), World = require('../public/world.js'), Bosses = require('../public/bosses.js'), Pass = require('../public/pass.js'), Goals = require('../public/goals.js');
const fight = (b) => { const s = Bosses.setup(b, { char: 0, customization: Sim.normalizeCustomization({}) }), w = World.create(s.world); const g = Sim.createGame({ duration: s.time, countdown: 0.05, players: [{ char: 0 }, s.foe], rules: s.rules, world: w, noCine: true }); w.setBoss(g, b); return { g, w, s }; };
const run = (g, secs, each) => { for (let i = 0; i < secs * 60 && g.phase !== 'over'; i++) { if (each) each(i); Sim.step(g, Sim.DT); g.ev.length = Math.min(g.ev.length, 200); } };

test('cada jefe tiene fases, ataques que existen y un premio propio', () => {
  assert.equal(Bosses.LIST.length, 10); const items = new Set();
  for (const b of Bosses.LIST) { assert.equal(b.phases.length, 3); for (const p of b.phases) for (const a of p.attacks) assert.ok(World.ATTACKS[a], a); assert.ok(Pass.BY_KEY[b.item], b.item); items.add(b.item); }
  assert.equal(items.size, 10);
});
test('todos los ataques funcionan sin romper el partido', () => {
  for (const b of Bosses.LIST) for (const id of new Set(b.phases.flatMap((p) => p.attacks))) { const { g, w } = fight(b); run(g, 0.3); w.boss.next = 99; w.boss.queue = { id, at: 0 }; run(g, 4); for (const p of g.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), b.id + id); assert.doesNotThrow(() => JSON.stringify(Sim.snapshot(g))); }
});
test('un golpe avisa, quita el balón y da un respiro', () => {
  const { g, w } = fight(Bosses.LIST[2]); run(g, 0.2); w.boss.next = 99; const p = g.players[0], z = w.add({ k: 'zone', x: p.x, w: 80, warn: 0.5, live: 0.4, look: 'tentacle' });
  p.vx = 0; run(g, 0.3); assert.ok(!(p.safeT > 0)); z.x = p.x; run(g, 0.4, () => { z.x = p.x; }); assert.ok(p.safeT > 0); assert.ok(p.stunT > 0); assert.equal(w.hit(g, p, p.x, 'x'), false);
});
test('el combate acaba cuando el jefe se queda sin vida, tú sin corazones o se va el tiempo', () => {
  const b = Bosses.LIST[0]; let { g, w } = fight(b); g.scores[0] = b.hp; w.scored(g); assert.ok(w.after(g)); assert.equal(g.winner, 0);
  ({ g, w } = fight(b)); g.scores[1] = b.hearts; w.scored(g); assert.ok(w.after(g)); assert.equal(g.winner, 1);
  ({ g, w } = fight(b)); assert.ok(w.timeUp(g)); assert.equal(g.winner, 1);
});
test('se desbloquean en orden y el progreso se limpia al guardar', () => {
  assert.ok(Bosses.unlocked({}, 0)); assert.ok(!Bosses.unlocked({}, 1)); assert.ok(Bosses.unlocked({ muelle: 1 }, 1));
  assert.deepEqual(Goals.normalize({ bosses: { muelle: 9, krako: 'x', nadie: 3 } }).bosses, { muelle: 3 });
  assert.equal(Bosses.stars(Bosses.LIST[0], 0, 80), 3); assert.equal(Bosses.stars(Bosses.LIST[0], 14, 5), 1);
});
test('el tiro perfecto entra con viento y con aros que se deslizan', () => {
  for (const rules of [{ wind: 300 }, { slide: 120 }, { sway: 50, wind: -250 }]) {
    let made = 0;
    for (let k = 0; k < 6; k++) {
      const g = Sim.createGame({ duration: 60, countdown: 0.02, players: [{ char: 0 }, { char: 1 }], rules, world: World.create({ rules }) }), p = g.players[0];
      run(g, 0.1); Sim.giveBall(g, 0); p.x = 560 + k * 20; Sim.setInput(p.inp, { u: true }); let done = false;
      run(g, 3.5, () => { g.players[1].x = 60; g.players[1].stunT = 9; if (p.shoot && !done && p.shoot.t > 0.3) { p.shoot.aim = 2 / 3; Sim.setInput(p.inp, { u: false }); done = true; Object.defineProperty(p.shoot, 'aim', { value: 2 / 3, writable: false, configurable: true }); } });
      if (g.scores[0] > 0) made++;
    }
    assert.equal(made, 6, JSON.stringify(rules));
  }
});
test('las pistas creadas se limpian: nada fuera de sitio ni desconocido', () => {
  const list = World.cleanItems([{ k: 'spring', x: -999, y: 3 }, { k: 'bomba' }, null, { k: 'platform', x: 300, y: 'a', w: 9999, mv: { dx: 9e9, sp: NaN } }, ...Array(40).fill({ k: 'orb', x: 100, y: 200 })]);
  assert.ok(list.length <= World.MAX); assert.equal(list[0].x, 60); assert.equal(list[0].y, Sim.FLOOR); assert.equal(list[1].w, 260); assert.equal(list[1].mv.dx, 220);
});
