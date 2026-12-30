'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Pass = require('../public/pass.js');
const Sim = require('../public/sim.js');
const Shop = require('../public/shop.js');
const next = (d) => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);

test('las temporadas van seguidas, sin huecos y sin repetir premios', () => {
  const seen = new Set();
  Pass.SEASONS.forEach((s, i) => {
    assert.ok(s.start < s.end); assert.equal(s.n, i + 1); assert.equal(s.zones.length, 3);
    if (i) assert.equal(s.start, next(Pass.SEASONS[i - 1].end), s.id);
    assert.equal(s.track[9], 'characters:char-' + s.hero); assert.ok(Sim.CHARS[s.hero].form); assert.equal(Pass.BY_KEY[s.track[9]].name, Sim.CHARS[s.hero].name); if (i) assert.equal(s.hints.length, 2);
    for (const k of s.track) if (typeof k === 'string') { assert.ok(!seen.has(k), k); seen.add(k); assert.equal(Pass.seasonOf(k), s); }
  });
  assert.equal(Pass.ITEMS.length, new Set(Pass.ITEMS.map((x) => x.key)).size);
});

test('cien niveles: quien pasó del 30 recupera de golpe lo que ya había ganado', () => {
  assert.equal(Pass.LEVELS, 100);
  for (const s of Pass.SEASONS) { assert.equal(s.track.length, 100); assert.equal(s.track[99], 'ball:hundred' + ['one', 'two', 'three', 'four', 'five', 'six'][s.n - 1]); assert.equal(s.track.slice(30).filter((r) => typeof r === 'string').length, 5); assert.ok(s.track.every((r) => typeof r === 'string' ? Pass.BY_KEY[r] : r.coins > 0)); }
  const p = Pass.normalize({ season: 's1', xp: 19635, claimed: Array.from({ length: 30 }, (_, i) => i + 1) });
  assert.equal(Pass.level(p), 49); assert.deepEqual(Pass.claimable(p), Array.from({ length: 19 }, (_, i) => i + 31)); assert.equal(Pass.claimLevel(p, 40).item.key, 'title:icebreaker'); assert.equal(Pass.claimLevel(p, 50), null);
  p.xp = 9e6; assert.equal(Pass.level(p), 100); for (const n of Pass.claimable(p)) Pass.claimLevel(p, n); assert.equal(Pass.normalize(JSON.parse(JSON.stringify(p))).claimed.length, 100); assert.ok(p.owned.includes('ball:hundredone'));
});

test('cada temporada entra el día que toca', () => {
  const id = (d) => Pass.seasonAt(d).id;
  assert.equal(id('2020-01-01'), 's1'); assert.equal(id('2027-01-31'), 's1'); assert.equal(id('2027-02-01'), 's2');
  assert.equal(id('2027-03-31'), 's2'); assert.equal(id('2027-04-01'), 's3'); assert.equal(id('2027-06-01'), 's4'); assert.equal(id('2027-07-31'), 's4');
  assert.equal(Pass.daysLeft('2027-01-31'), 1); assert.equal(Pass.daysLeft('2027-02-01'), 59);
  assert.ok(Pass.seasonOpen('2027-07-31')); assert.equal(id('2027-08-01'), 's5'); assert.equal(id('2027-11-30'), 's6'); assert.ok(!Pass.seasonOpen('2027-12-01')); assert.equal(Pass.daysLeft('2027-12-01'), 0);
  assert.equal(Pass.nextSeason('2020-01-01').id, 's2'); assert.equal(Pass.nextSeason('2027-02-01').id, 's3'); assert.equal(Pass.nextSeason('2027-10-01'), null);
});

test('al cambiar de temporada se guarda lo ganado y se empieza de cero', () => {
  // Un perfil guardado antes de que existieran las demás temporadas.
  const p = Pass.normalize({ season: 's1', xp: 4 * Pass.LEVEL_XP + 30, claimed: [1, 2], owned: ['ball:snow'], streak: 3, lastClaim: '2027-01-30' });
  assert.equal(Pass.roll(p, '2027-01-31'), null); assert.equal(p.xp, 4 * Pass.LEVEL_XP + 30);
  const r = Pass.roll(p, '2027-02-01');
  assert.deepEqual([r.from, r.to, r.level, r.coins, r.items.map((x) => x.key)], ['s1', 's2', 4, 150, ['hat:elf']]);
  assert.deepEqual([p.season, p.xp, p.claimed, p.owned, p.streak], ['s2', 0, [], ['ball:snow', 'hat:elf'], 3]);
  assert.equal(Pass.roll(p, '2027-02-01'), null, 'no se cobra dos veces');
  Pass.applyMatch(p, { win: true, stats: { baskets: 10 } }, '2027-02-02'); p.xp += 800;
  assert.equal(Pass.claimLevel(p, 2).item.key, 'ball:neon');
  assert.deepEqual(Pass.normalize(JSON.parse(JSON.stringify(p))), p);
  // Reloj mal puesto: al volver atrás se recupera la temporada anterior, sin premios repetidos.
  const back = Pass.roll(p, '2027-01-20');
  assert.equal(p.season, 's1'); assert.equal(Pass.level(p), 4); assert.deepEqual(Pass.claimable(p), []);
  assert.equal(back.coins, 250);
  assert.equal(Pass.roll(p, '2027-02-03').coins, 0); assert.ok(p.xp > 800); assert.deepEqual(p.claimed.sort(), [1, 2, 3]);
});

test('saltarse una temporada entera no rompe nada', () => {
  const p = Pass.normalize(); Pass.roll(p, '2027-10-10'); assert.equal(p.season, 's6');
  Pass.applyMatch(p, { win: false, stats: {} }, '2027-10-10'); assert.ok(p.xp > 0);
  const xp = p.xp; Pass.applyMatch(p, { win: false, stats: {} }, '2027-12-15'); assert.equal(p.xp, xp, 'cerrada la última, no suma');
});

test('los personajes de temporada no se venden, no son mejores y no los lleva la máquina', () => {
  const sum = (c) => c.speed + c.jump + c.shoot + c.steal + c.block, base = Sim.CHARS.slice(0, Sim.BASE_CHARS), best = Math.max(...base.map(sum));
  assert.equal(Sim.BASE_CHARS, 8); assert.ok(base.every((c) => !c.form)); assert.equal(Sim.CHARS.length, 8 + Pass.SEASONS.length);
  for (const c of Sim.CHARS.slice(8)) { assert.ok(sum(c) <= best, c.name); for (const k of ['speed', 'jump', 'shoot', 'steal', 'block']) assert.ok(c[k] >= 0.9 && c[k] <= 1.2, c.name + ' ' + k); }
  const me = { shop: { coins: 1e6, owned: [], stats: {}, unlockAll: true }, pass: { owned: [] }, progress: {} }, it = Shop.find('characters', 'char-9');
  assert.equal(Shop.has(me, it), false); assert.ok(Shop.buy(me, it)); me.pass.owned.push('characters:char-9'); assert.ok(Shop.has(me, it));
  assert.equal(Sim.normalizePlayer({ char: 13 }).char, 13);
});

test('quien ya recogió un nivel que ahora da otra cosa, la recibe', () => {
  const p = Pass.normalize({ season: 's1', xp: 5000, claimed: [8, 10], owned: ['pet:penguin'] });
  assert.deepEqual(p.owned, ['pet:penguin', 'characters:char-8']);
});
