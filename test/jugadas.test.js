'use strict';
// Alley-oop, racha en llamas, cambio de mano y foto del año.
const test = require('node:test'), assert = require('node:assert');
const Sim = require('../public/sim.js'), Goals = require('../public/goals.js');
const start = (n) => { const g = Sim.createGame({ players: Array.from({ length: (n || 1) * 2 }, () => ({ customization: { special: 'oop' } })), countdown: 0.01, noCine: true, duration: 60 }); run(g, 0.1); return g; };
const run = (g, sec) => { for (let i = 0; i < sec * 60; i++) Sim.step(g, 1 / 60); };

test('el superpoder de serie es el alley-oop y vale dos puntos, y solo sale con compañero', () => {
  assert.equal(Sim.DEFAULT_CUSTOMIZATION.special, 'oop');
  for (const n of [1, 2]) { let kind = ''; const g = start(n), p = g.players[0]; Sim.giveBall(g, 0); p.x = 400; p.meter = 100; for (const q of g.players) if (q !== p) q.x = 200; Sim.setInput(p.inp, { z: true }); const was = g.scores[0]; for (let i = 0; i < 360; i++) { Sim.step(g, 1 / 60); if (g.special) kind = g.special.kind; } assert.ok(g.scores[0] - was >= 2, n + ' contra ' + n); assert.equal(kind, n === 1 ? 'stick' : 'oop', 'en 1 contra 1 no hay quien la ponga'); }
});
test('la racha enciende al jugador a la tercera y el cambio de mano no suelta el balón', () => {
  const g = start(), p = g.players[0]; Sim.giveBall(g, 0); p.x = 400; Sim.setInput(p.inp, { x: true }); run(g, 0.3); assert.ok(p.crossT > 0); assert.equal(Sim.snapshot(g).b.h, 0); assert.equal(Sim.snapshot(g).p[0].cr > 0, true);
  run(g, 1); assert.ok(!(p.crossT > 0)); assert.equal(p.hot || 0, 0);
});
test('la foto del año se guarda con el progreso y solo con números', () => {
  const p = Goals.normalize({ wrap: { y: 2026, m: 12.4, w: '<b>', t: -3 }, oop: 1 }); assert.equal(p.wrap.m, 12); assert.equal(p.wrap.w, 0); assert.equal(p.wrap.t, 0); assert.equal(p.oop, 1); assert.equal(Goals.normalize({}).wrap, undefined);
});
