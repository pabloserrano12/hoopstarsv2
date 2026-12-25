const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../public/sim.js');

test('old saved customizations migrate without losing data', () => {
  const c = Sim.normalizeCustomization({ jersey: 'classic', crowd: 'colors' });
  assert.deepStrictEqual(c.identity, { name: '', number: null, c1: null, c2: null });
  assert.strictEqual(c.stands.density, 'mid');
  assert.strictEqual(Sim.resolveTeam({ team: 2, customization: c }).name, Sim.TEAMS[2].name);
});
test('identity is sanitized and overrides the legacy team', () => {
  const c = Sim.normalizeCustomization({ identity: { name: '<b>Lobos</b>', number: 7, c1: '#FF0000', c2: 'nope' }, stands: { banner: 'hola', density: 'x' } });
  const t = Sim.resolveTeam({ team: 0, customization: c });
  assert.strictEqual(t.c1, '#ff0000');
  assert.ok(!/[<>]/.test(t.name));
  assert.strictEqual(Sim.jerseyNumber({ char: 3, customization: c }), 7);
  assert.deepStrictEqual(c.stands.banners, [{ text: 'HOLA', shape: 'rect', size: 'm', color: '#ffd34d' }]); // migración del cartel único
  const d = Sim.normalizeStands({ banners: Array.from({ length: 9 }, (_, i) => ({ text: 'x' + i, shape: i ? 'bad' : 'shield', size: 'l', color: 'zz' })) });
  assert.strictEqual(d.banners.length, 5);
  assert.strictEqual(d.banners[0].shape, 'shield'); assert.strictEqual(d.banners[1].shape, 'rect'); assert.strictEqual(d.banners[0].color, '#ffd34d');
  assert.strictEqual(c.stands.density, 'mid');
});
test('rival colors are separated', () => {
  const r = Sim.separateTeams([{ team: 0, side: 0, customization: { identity: { c1: '#ff0000' } } }, { team: 1, side: 1, customization: { identity: { c1: '#fe0101' } } }]);
  assert.notStrictEqual(r[1].customization.identity.c1, '#fe0101');
});
test('saved players: always five sanitized slots without crowd or calls', () => {
  assert.deepStrictEqual(Sim.normalizeSavedPlayers(undefined), [null, null, null, null, null]);
  const slots = Sim.normalizeSavedPlayers([{ name: '<Ana>', char: 3, customization: { jersey: 'classic', hairStyle: 'afro' } }, null, 'x', {}, {}, {}]);
  assert.strictEqual(slots.length, 5);
  assert.strictEqual(slots[0].name, 'Ana');
  assert.strictEqual(slots[0].customization.hairStyle, 'afro');
  assert.ok(!('stands' in slots[0].customization) && !('calls' in slots[0].customization));
  assert.strictEqual(slots[1], null);
  assert.deepStrictEqual(Sim.normalizePlayer(slots[0]), slots[0]);
});
test('christmas decoration runs from December 1st to January 31st', () => {
  const Xmas = require('../public/xmas.js');
  for (const [y, m, d, on] of [[2026, 10, 30, false], [2026, 11, 1, true], [2026, 11, 31, true], [2027, 0, 31, true], [2027, 1, 1, false]]) assert.strictEqual(Xmas.inSeason(new Date(y, m, d, 12)), on);
});
test('hoop pass: xp, levels, daily rewards and exclusive items', () => {
  const Pass = require('../public/pass.js');
  const p = Pass.normalize();
  for (const s of Pass.SEASONS) { assert.strictEqual(s.track.length, Pass.LEVELS); assert.ok(s.track.filter((r) => typeof r === 'string').every((k) => Pass.BY_KEY[k] && !Pass.CHEST.includes(k)), s.id); }
  const r = Pass.applyMatch(p, { win: true, sport: 'basketball', stats: { baskets: 4, threes: 2 } }, '2026-12-26');
  assert.ok(r.firstWin && r.xp >= 360);
  assert.ok(!Pass.applyMatch(p, { win: true, stats: {} }, '2026-12-26').firstWin);
  p.xp = 800;
  assert.deepStrictEqual(Pass.claimable(p), [1, 2]);
  assert.strictEqual(Pass.claimLevel(p, 2).item.key, 'ball:snow');
  assert.strictEqual(Pass.claimLevel(p, 2), null);
  for (let d = 1; d <= 6; d++) assert.ok(Pass.claimDaily(p, '2027-01-0' + d));
  assert.strictEqual(Pass.claimDaily(p, '2027-01-06'), null);
  assert.ok(Pass.CHEST.includes(Pass.claimDaily(p, '2027-01-20').item.key), 'the streak survives missed days');
  const xp = p.xp; Pass.applyMatch(p, { win: true, stats: {} }, '2027-02-01'); assert.strictEqual(p.xp, xp);
  assert.deepStrictEqual(Pass.normalize(JSON.parse(JSON.stringify(p))), p);
});
