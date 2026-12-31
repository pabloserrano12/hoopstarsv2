'use strict';
// Habilidades creadas por la gente: siempre dentro de lo posible, siempre acaban y no valen más que las demás.
const test = require('node:test'), assert = require('node:assert/strict'), Forge = require('../public/forge.js'), Sim = require('../public/sim.js');
const men = (forge) => [{ name: 'A', char: 0, team: 0, customization: Sim.normalizeCustomization({ special: 'custom', forge }) }, { name: 'B', char: 1, team: 1 }];

test('habilidad creada: cualquier cosa que llegue se queda en algo que se puede jugar', () => {
  for (const raw of [null, 5, [], 'x', { steps: 'no' }, { n: '<b>'.repeat(40), steps: Array.from({ length: 90 }, () => ({ k: 'rocket', s: 99, p: -4, fx: 'constructor', w: '<i>'.repeat(20) })) }, { steps: [{ k: '__proto__' }], end: 'toString', sky: {}, c1: 'url(x)' }]) {
    const f = Forge.normalize(raw); if (!f) continue; assert.ok(f.steps.length <= Forge.MAX_STEPS); assert.ok(Forge.spent(f) <= Forge.BUDGET + 1e-6, 'cabe en el tiempo'); assert.ok(f.n.length <= 18); assert.ok(!/[<>]/.test(JSON.stringify(f))); assert.ok(JSON.stringify(f).length < 900); assert.deepEqual(Forge.normalize(f), f, 'normalizar dos veces no cambia nada');
  }
  assert.ok(Forge.shelf({ list: Array.from({ length: 9 }, () => Forge.random()) }).list.length <= Forge.MAX_SKILLS); assert.notEqual(Sim.normalizeCustomization({ special: 'custom' }).special, 'custom', 'sin habilidad creada no se puede llevar');
});
test('habilidad creada: 120 al azar acaban en canasta y valen 2 o 3', () => {
  for (let k = 0; k < 120; k++) {
    const g = Sim.createGame({ players: men(Forge.random()), duration: 60, countdown: 0 }); for (let i = 0; i < 5; i++) Sim.step(g, Sim.DT); g.phase = 'play'; g.tip = false; Sim.giveBall(g, 0); const p = g.players[0]; p.meter = 100; p.x = 120 + (k * 53) % 700; Sim.setInput(p.inp, { z: true }); let n = 0;
    for (; !g.scores[0] && n < 60 * 14; n++) { Sim.step(g, Sim.DT); assert.ok(Number.isFinite(p.x + p.y + g.ball.x + g.ball.y)); } assert.ok(g.scores[0] === 2 || g.scores[0] === 3, 'caso ' + k + ': ' + g.scores[0]);
  }
});
