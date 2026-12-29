'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { clean, createShowcase } = require('../showcase.js'), Showcase = require('../public/showcase.js'), Controls = require('../public/controls.js');

test('la vitrina solo guarda números conocidos', () => {
  const c = clean({ lv: 7, st: { wins: 12.9, matches: -4, otra: 5 }, tr: { wins: 12, '<b>': 3, constructor: 'x', clip: 9 }, laps: { city: 42.12345, marte: 3, coast: 'x' }, wall: '33', name: '<script>' });
  assert.deepEqual(c, { lv: 7, st: { matches: 0, wins: 12, threes: 0, dunks: 0, blocks: 0 }, tr: { wins: 12, clip: 9 }, laps: { city: 42.123 }, wall: 33 }); assert.deepEqual(clean(null).tr, {});
});
test('el trofeo del clip de la semana lo pone el servidor, no el navegador', async () => {
  const kv = {}, S = createShowcase({ store: { get: async (k) => kv[k] || null, set: async (k, v) => { kv[k] = v; } }, allow: () => true, need: (ok, s, m) => { if (!ok) throw new Error(m); }, pins: async () => [], wins: async (u) => (u === 'ana' ? 2 : 0) });
  for (const u of ['ana', 'leo']) await S.routes['POST show-save']({ user: { username: u }, body: { tr: { clip: 50, wins: 10 } } });
  assert.deepEqual((await S.load('ana')).tr, { wins: 10, clip: 2 }); assert.deepEqual((await S.load('leo')).tr, { wins: 10 }); await assert.rejects(S.routes['POST show-save']({ body: {} }), /cuenta/);
});
test('los trofeos suben de bronce a oro', () => {
  const t = Showcase.BY_ID.wins; assert.deepEqual([9, 10, 50, 999].map((n) => Showcase.tier(t, n)), [0, 1, 2, 3]);
  assert.deepEqual(Showcase.collect({ wins: 3 }, { career: { titles: { barrio: 2, nacional: 1 } }, bosses: { a: 3, b: 0 }, club: { cups: 1, leagues: 2 } }), { wins: 3, threes: 0, dunks: 0, blocks: 0, career: 3, bosses: 1, club: 3 }); assert.equal(Showcase.collect(null, null).club, 0);
});
test('teclas: se cambian, se intercambian si estaban ocupadas y las fijas no se tocan', () => {
  const mem = {}, store = { read: () => mem.v || null, write: (v) => { mem.v = v; } }, C = Controls.create(store); assert.equal(C.action('ball', 'KeyX'), 'x'); const x = C.keysOf('ball', 'x').slice(), c = C.keysOf('ball', 'c').slice();
  const r = C.put('ball', 'x', c[0], 'C'); assert.equal(r.ok, true); assert.equal(C.action('ball', c[0]), 'x'); assert.equal(C.action('ball', x[0]), 'c', 'la que tenía pasa a la otra acción'); assert.ok(!C.put('ball', 'x', 'Escape', 'Esc').ok); assert.ok(!Controls.allowed('Digit1'));
  C.resetKeys('ball'); assert.equal(C.action('ball', 'KeyX'), 'x');
  const p1 = Object.keys(Controls.SETS.p1).flatMap((a) => C.keysOf('p1', a)), p2 = Object.keys(Controls.SETS.p2).flatMap((a) => C.keysOf('p2', a)); assert.equal(p1.filter((k) => p2.includes(k)).length, 0, 'los dos jugadores no comparten teclas');
});
