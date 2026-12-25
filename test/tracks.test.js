'use strict';
const test = require('node:test'), assert = require('node:assert');
const Maker = require('../public/maker.js'), World = require('../public/world.js'), Sim = require('../public/sim.js'), { createTracks } = require('../tracks.js'), { createIdentity } = require('../clones.js');
function memory() { const h = {}, kv = {}; return { hset: async (k, f, v) => { (h[k] = h[k] || {})[f] = JSON.parse(JSON.stringify(v)); }, hread: async (k, f) => (h[k] && h[k][f] ? JSON.parse(JSON.stringify(h[k][f])) : null), hvals: async (k) => Object.values(h[k] || {}), hdel: async (k, f) => { if (h[k]) delete h[k][f]; }, hgetall: async (k) => Object.assign({}, h[k]), hincr: async (k, f, n) => { h[k] = h[k] || {}; return (h[k][f] = (h[k][f] || 0) + n); }, del: async (k) => { delete h[k]; delete kv[k]; } }; }
const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); };
const make = () => createTracks({ store: memory(), allow: () => true, need, identify: createIdentity(need) });
const ctx = (n, body) => ({ body, device: 'dispositivo000000' + n, ip: '10.0.0.' + n });
const court = { name: 'Mi prueba', venue: 'beach', params: { gravity: 0.6, wind: 9999 }, items: [{ k: 'spring', x: 300 }] };

test('publicar, encontrar, votar y borrar una pista', async () => {
  const { routes: r, load } = make(), c = await r['POST court-publish'](ctx(1, { court, by: 'Ana' }));
  assert.ok(Maker.isCode(c.id)); assert.equal(c.params.wind, 350); assert.ok(c.mine); assert.ok(!JSON.stringify(c).includes('d:'), 'no enseña de quién es');
  assert.equal((await r['POST courts'](ctx(2, {}))).fresh.length, 1); assert.equal((await r['POST court-like'](ctx(2, { id: c.id }))).likes, 1); assert.ok((await r['POST court-get'](ctx(2, { id: c.id }))).liked); assert.equal((await r['POST court-like'](ctx(2, { id: c.id }))).likes, 0);
  await assert.rejects(r['POST court-like'](ctx(1, { id: c.id })), /propia/); await assert.rejects(r['POST court-delete'](ctx(2, { id: c.id })), /no es tuya/);
  assert.equal((await load(c.id)).name, 'Mi prueba'); assert.equal(await load('NOEXIS'), null);
  await r['POST court-delete'](ctx(1, { id: c.id })); await assert.rejects(r['POST court-get'](ctx(1, { id: c.id })), /ya no existe/);
});
test('nombres feos, pistas vacías y demasiadas pistas no entran', async () => {
  const { routes: r } = make(), pub = (o) => r['POST court-publish'](ctx(1, { court: Object.assign({}, court, o), by: 'Ana' }));
  await assert.rejects(pub({ name: 'm1erda total' }), /nombre/); await assert.rejects(pub({ params: {}, items: [] }), /vacía/); for (let i = 0; i < 8; i++) await pub({}); await assert.rejects(pub({}), /Ya tienes 8/);
});
test('tres denuncias desde sitios distintos esconden la pista', async () => {
  const { routes: r, load } = make(), c = await r['POST court-publish'](ctx(1, { court, by: 'Ana' }));
  for (const n of [2, 2, 2, 3]) await r['POST court-report'](ctx(n, { id: c.id })); assert.equal((await r['POST courts'](ctx(9, {}))).fresh.length, 1);
  await r['POST court-report'](ctx(4, { id: c.id })); assert.equal((await r['POST courts'](ctx(9, {}))).fresh.length, 0); assert.equal(await load(c.id), null); assert.ok((await r['POST courts'](ctx(1, {}))).mine[0].hidden);
});
test('en las pistas oficiales la máquina también consigue encestar', () => {
  for (const c of Maker.HOUSE) { const s = Maker.spec(c); let pts = 0; for (let k = 0; k < 2; k++) { const g = Sim.createGame({ duration: 60, countdown: 0.1, players: [{ char: 0 }, { char: 1 }], rules: s.rules, world: World.create(s.world), noCine: true }), ai = [Sim.newAI(3), Sim.newAI(3)]; for (let i = 0; i < 60 * 200 && g.phase !== 'over'; i++) { for (const n of [0, 1]) Sim.aiStep(g, n, ai[n], Sim.DT); Sim.step(g, Sim.DT); g.ev.length = 0; } assert.equal(g.phase, 'over', c.name); pts += g.scores[0] + g.scores[1]; } assert.ok(pts > 10, c.name + ' ' + pts); }
});
