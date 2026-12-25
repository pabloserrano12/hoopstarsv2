'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Pass = require('../public/pass.js');
const next = (d) => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);

test('las temporadas van seguidas, sin huecos y sin repetir premios', () => {
  const seen = new Set();
  Pass.SEASONS.forEach((s, i) => {
    assert.ok(s.start < s.end); assert.equal(s.n, i + 1); assert.equal(s.zones.length, 3);
    if (i) assert.equal(s.start, next(Pass.SEASONS[i - 1].end), s.id);
    for (const k of s.track) if (typeof k === 'string') { assert.ok(!seen.has(k), k); seen.add(k); assert.equal(Pass.seasonOf(k), s); }
  });
  assert.equal(Pass.ITEMS.length, new Set(Pass.ITEMS.map((x) => x.key)).size);
});

test('cada temporada entra el día que toca', () => {
  const id = (d) => Pass.seasonAt(d).id;
  assert.equal(id('2020-01-01'), 's1'); assert.equal(id('2027-01-31'), 's1'); assert.equal(id('2027-02-01'), 's2');
  assert.equal(id('2027-03-31'), 's2'); assert.equal(id('2027-04-01'), 's3'); assert.equal(id('2027-06-01'), 's4'); assert.equal(id('2027-07-31'), 's4');
  assert.equal(Pass.daysLeft('2027-01-31'), 1); assert.equal(Pass.daysLeft('2027-02-01'), 59);
  assert.ok(Pass.seasonOpen('2027-07-31')); assert.ok(!Pass.seasonOpen('2027-08-01')); assert.equal(Pass.daysLeft('2027-08-01'), 0);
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
  const p = Pass.normalize(); Pass.roll(p, '2027-06-10'); assert.equal(p.season, 's4');
  Pass.applyMatch(p, { win: false, stats: {} }, '2027-06-10'); assert.ok(p.xp > 0);
  const xp = p.xp; Pass.applyMatch(p, { win: false, stats: {} }, '2027-08-15'); assert.equal(p.xp, xp, 'cerrada la última, no suma');
});
