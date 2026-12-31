// En 2v2, las dos personas de un equipo se turnan delante y detrás. Con la CPU de pareja, cada uno sigue en su sitio.
const test = require('node:test'), assert = require('node:assert/strict');
const Sim = require('../public/sim.js'), Football = require('../public/football.js'), Volley = require('../public/volley.js'), Turbo = require('../public/turbo.js'), Shop = require('../public/shop.js'), Pass = require('../public/pass.js');
const four = (n) => [0, 1, 2, 3].map((i) => ({ name: 'J' + i, side: i < 2 ? 0 : 1, human: i < n })), mid = { basketball: 480, football: 480, volley: 480, turbo: 480 };
const front = (g, side, half) => { const [a, b] = g.players.filter((p) => p.side === side); return Math.abs(a.x - half) < Math.abs(b.x - half) ? a.i : b.i; };

test('baloncesto: saca una vez cada persona y cambia quien va delante', () => {
  for (const pattern of [[0, 0, 0, 0], [0, 1, 0, 1, 0, 1, 0, 1], [1, 1, 0, 0, 1, 1, 0, 0]]) {
    const g = Sim.createGame({ players: four(4), countdown: 0.01, duration: 999 }), had = [[], []], fronts = [new Set(), new Set()];
    for (const scorer of pattern) {
      g.phase = 'scored'; g.last = scorer; g.phaseT = 0; g.special = null; for (let i = 0; i < 400 && g.phase === 'scored'; i++) Sim.step(g, 1 / 60);
      const h = g.players[g.ball.held]; assert.equal(h.side, 1 - scorer); assert.notEqual(front(g, h.side, 480), h.i, 'saca quien va detrás'); had[h.side].push(h.i); for (const s of [0, 1]) fronts[s].add(front(g, s, 480));
    }
    for (const l of had) l.forEach((i, k) => k && assert.notEqual(i, l[k - 1])); for (const s of fronts) assert.equal(s.size, 2);
  }
});
test('con la CPU de pareja nadie cambia de sitio', () => {
  const g = Sim.createGame({ players: four(1), countdown: 0.01, duration: 999 });
  for (let k = 0; k < 4; k++) { g.phase = 'scored'; g.last = 1; g.phaseT = 0; for (let i = 0; i < 400 && g.phase === 'scored'; i++) Sim.step(g, 1 / 60); assert.equal(g.ball.held, 0); assert.equal(front(g, 0, 480), 1); }
});
test('fútbol, voleibol y turbogol también se turnan', () => {
  for (const [name, E, W] of [['football', Football, 960], ['volley', Volley, 960], ['turbo', Turbo, Turbo.W || 960]]) for (const n of [4, 2, 1]) {
    const g = E.createGame({ players: four(n), countdown: 0, duration: 999 }), seen = [new Set(), new Set()], half = (Math.min(...g.players.map((p) => p.x)) + Math.max(...g.players.map((p) => p.x))) / 2;
    for (let k = 0; k < 6; k++) {
      g.lastScoringSide = k % 2; g.scores[k % 2]++; g.phase = 'scored'; g.phaseT = 0; g.last = g.last || { side: k % 2 }; g.last.side = k % 2;
      E.step(g, 1 / 60); for (let i = 0; i < 300 && g.phase !== 'play'; i++) E.step(g, 1 / 60); assert.equal(g.phase, 'play', name); if (name !== 'volley') for (const s of [0, 1]) seen[s].add(front(g, s, half)); else { const mate = g.players.find((p) => p.side === g.players[g.serve.i].side && p.i !== g.serve.i); if (n === 4) assert.ok(Math.abs(mate.x - half) < 200, 'la pareja de quien saca, delante'); for (const s of [0, 1]) seen[s].add(front(g, s, half)); }
      for (const p of g.players) assert.ok(Number.isFinite(p.x + p.y));
    }
    assert.equal(seen[0].size, n > 1 ? 2 : name === 'volley' ? seen[0].size : 1, name + ' ' + n); if (n === 4) assert.equal(seen[1].size, 2, name);
  }
});
test('el ambiente de la pista ya no existe y se devuelve lo que costó', () => {
  assert.ok(!Object.keys(Shop.BY_KEY).concat(Object.keys(Pass.BY_KEY), Pass.SEASONS.flatMap((s) => s.track.filter((x) => typeof x === 'string'))).some((k) => k.startsWith('court:')));
  assert.ok(!Shop.CATS.court && !('court' in Sim.normalizeCustomization({ court: 'lanterns' })));
  assert.deepEqual(Shop.refund(['shoes:court', 'court:lanterns', 'court:petals', 'court:petals']), { owned: ['shoes:court'], coins: 1400 });
  const old = Pass.normalize({ layout: 2, season: 's1', xp: 12000, claimed: [30], owned: ['court:aurora'] }); assert.deepEqual(old.owned, ['pet:diamdragon']);
  for (const b of Shop.BUNDLES) for (const k of b.keys) assert.ok(Shop.BY_KEY[k], k);
});
