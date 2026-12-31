'use strict';
// Movimiento seguido a cualquier velocidad de pantalla y ritmo constante cuando el equipo no llega.
const test = require('node:test'), assert = require('node:assert');
const Smooth = require('../public/smooth.js'), DT = 1 / 60;

function run(hz, shake) { // un jugador a velocidad constante, visto en una pantalla de `hz`
  const g = { players: [{ x: 0, y: 0, a: 3 }], ball: { x: 0, y: 0 } }, seen = []; let acc = 0, was = null, t = 0;
  for (let i = 0; i < 300; i++) {
    const dt = 1 / hz + (shake ? Math.sin(i * 7) * 0.002 : 0); acc += dt; t += dt;
    while (acc > 1e-6) { was = Smooth.mark(g); g.players[0].x += 300 * DT; acc -= DT; }
    const s = Smooth.blend({ p: [Object.assign({}, g.players[0])], b: { x: 0, y: 0 } }, was, 1 + acc / DT); seen.push([t, s.p[0].x]);
  }
  return seen;
}
test('se mueve igual de seguido a 60, 75, 120, 144 y 165 Hz, y aunque los fotogramas lleguen a destiempo', () => {
  for (const hz of [60, 75, 120, 144, 165]) for (const shake of [false, true]) for (const [t, x] of run(hz, shake)) assert.ok(Math.abs(x - 300 * t) < 0.01, hz + ' Hz: ' + x + ' en vez de ' + 300 * t);
});
test('los saltos grandes no se suavizan y los giros van por el camino corto', () => {
  const far = Smooth.blend({ p: [{ x: 500, y: 0 }], b: { x: 0, y: 0 } }, { p: [[100, 0]], b: [0, 0], k: null }, 0.5); assert.strictEqual(far.p[0].x, 500);
  const s = Smooth.blend({ p: [{ x: 0, y: 0, a: -3.1 }], b: { x: 0, y: 0 } }, { p: [[0, 0, 3.1]], b: [0, 0], k: null }, 0.5, true); assert.ok(Math.abs(Math.abs(s.p[0].a) - Math.PI) < 0.01);
});
test('los coches vuelven a su sitio después de dibujarlos', () => {
  const l = [{ x: 1, y: 0, z: 2, h: 0.2 }], back = Smooth.cars(l, [[0, 0, 0, 0]], 0.5); assert.ok(Math.abs(l[0].x - 0.5) < 1e-9 && Math.abs(l[0].z - 1) < 1e-9); back(); assert.deepStrictEqual(l, [{ x: 1, y: 0, z: 2, h: 0.2 }]);
});
test('el ritmo: a tope si llega, a la mitad si no llega en 144 Hz, y nunca por debajo de 60', () => {
  const play = (hz, miss) => { const p = Smooth.pace(); let t = 0; for (let i = 0; i < 1500; i++) { t += (1000 / hz) * (miss && p.nth === 1 && i % 5 === 0 ? 2 : 1); p.skip(t); } return p.nth; };
  assert.strictEqual(play(144, false), 1); assert.strictEqual(play(144, true), 2); assert.strictEqual(play(120, true), 2); assert.strictEqual(play(60, true), 1); assert.strictEqual(play(75, true), 1);
});
