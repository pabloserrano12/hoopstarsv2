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
  const SLOTS = new Set();
  for (const s of Pass.SEASONS) {
    const top = s.track.slice(30), own = top.filter((r) => typeof r === 'string'); assert.equal(s.track.length, 100); assert.match(s.track[99], /^ball:hundred/); assert.equal(own.length, 35); own.forEach((k) => { assert.ok(Pass.BY_KEY[k], k); SLOTS.add(k.split(':')[0]); });
    assert.ok(new Set(own.map((k) => k.split(':')[0])).size >= 18, 'variados'); assert.ok(top.filter((r) => r.coins).length <= 12, 'pocas monedas'); assert.ok(top.every((r) => typeof r === 'string' || r.coins || r.box || r.boost));
    for (let i = 1; i < 70; i++) { const a = top[i - 1], b = top[i]; assert.notEqual(typeof a, typeof b); }
  }
  const p = Pass.normalize({ layout: 2, season: 's1', xp: 19635, claimed: Array.from({ length: 30 }, (_, i) => i + 1) });
  assert.equal(Pass.level(p), 49); assert.deepEqual(Pass.claimable(p), Array.from({ length: 19 }, (_, i) => i + 31)); assert.equal(Pass.claimLevel(p, 40).item.key, 'uniforms:epicwinter'); assert.equal(Pass.claimLevel(p, 50), null);
  p.xp = 9e6; assert.equal(Pass.level(p), 100); for (const n of Pass.claimable(p)) Pass.claimLevel(p, n); assert.deepEqual(Pass.normalize(JSON.parse(JSON.stringify(p))), p); assert.ok(p.owned.includes('ball:hundredone') && p.boost > 40);
});

test('quien ya había recogido los primeros premios del 31 en adelante los devuelve y tiene los nuevos sin recoger, una sola vez', () => {
  const old = { season: 's1', xp: 19635, claimed: Array.from({ length: 49 }, (_, i) => i + 1), owned: ['title:icebreaker', 'ball:gold', 'title:sniper'] }, p = Pass.normalize(old);
  assert.equal(p.back, 4950); assert.equal(p.xp, 19635); assert.deepEqual(Pass.claimable(p), Array.from({ length: 19 }, (_, i) => i + 31)); assert.ok(!p.owned.includes('title:icebreaker')); assert.ok(p.owned.includes('ball:gold') && p.owned.includes('title:sniper')); assert.equal(p.claimed.length, 30);
  delete p.back; for (const n of Pass.claimable(p)) Pass.claimLevel(p, n); const q = Pass.normalize(JSON.parse(JSON.stringify(p))); assert.deepEqual(q, p); assert.ok(q.owned.includes('uniforms:epicwinter'));
  assert.ok(!Pass.normalize({ season: 's1', xp: 800, claimed: [1, 2] }).back);
});

test('XP doble y cofres', () => {
  const p = Pass.normalize({ layout: 2, boost: 2, firstWin: '2027-01-05' }), m = { win: true, stats: { baskets: 2 } }, xs = [0, 1, 2].map(() => Pass.applyMatch(p, m, '2027-01-05'));
  assert.deepEqual(xs.map((x) => x.boosted), [true, true, false]); assert.equal(xs[1].xp, xs[2].xp * 2); assert.equal(p.boost, 0);
  const c = { shop: { coins: 0, owned: [], stats: {}, unlockAll: false, wish: '' }, pass: { owned: [] }, progress: {} }; let n = 0, r;
  for (const size of [1, 2]) { while ((r = Shop.openBox(c, size)).item) { n++; assert.ok(!r.item.only && r.item.price >= 100); assert.ok(n < 400); } assert.ok(r.coins >= 600 * size); }
  assert.ok(n > 120); assert.equal(new Set(c.shop.owned).size, n);
  for (let i = 0; i < 300; i++) for (const [k, id] of Object.entries(Shop.botCar('bot' + i))) assert.ok(!id || !Shop.find(k, id).only, 'los bots no enseñan premios del pase');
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
