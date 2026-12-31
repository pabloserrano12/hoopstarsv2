'use strict';
// Supervivencia, circuitos de jugadores, regalos y racha.
const test = require('node:test'), assert = require('node:assert');
const Circuit = require('../public/circuit.js'), Cars = require('../public/cars.js'), Mesh = require('../public/race-mesh.js'), Goals = require('../public/goals.js'), Shop = require('../public/shop.js'), Sim = require('../public/sim.js');
const { createTracks, CIRCUIT } = require('../tracks.js'), { createIdentity } = require('../clones.js'), { createGifts } = require('../gifts.js');
const memory = () => { const h = {}, kv = {}, copy = (v) => JSON.parse(JSON.stringify(v)); return { h, kv, hset: async (k, f, v) => { (h[k] = h[k] || {})[f] = copy(v); }, hread: async (k, f) => (h[k] && h[k][f] ? copy(h[k][f]) : null), hvals: async (k) => Object.values(h[k] || {}).map(copy), hdel: async (k, f) => { if (h[k]) delete h[k][f]; }, hgetall: async (k) => Object.assign({}, h[k]), hincr: async (k, f, n) => { return (h[k] = h[k] || {})[f] = (h[k][f] || 0) + n; }, del: async (k) => { delete h[k]; delete kv[k]; }, get: async (k) => (kv[k] === undefined ? null : copy(kv[k])), set: async (k, v) => { kv[k] = copy(v); } }; };
const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); };
const rnd = (seed) => { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };

test('un circuito de jugador se limpia, se comprueba y se corre', () => {
  const c = Circuit.normalize({ name: ' <b>Mío</b> ', theme: 'luna', wide: 9, hills: -3, pts: [[1, 2]] }); assert.equal(c.theme, 'city'); assert.equal(c.wide, 3); assert.equal(c.hills, 0); assert.ok(!/[<>]/.test(c.name)); assert.ok(c.pts.length >= Circuit.MIN);
  assert.ok(Circuit.check(Circuit.normalize({})).ok, 'el de partida vale');
  const eight = Circuit.check(Circuit.normalize({ pts: [[-250, 20], [0, 180], [250, 340], [330, 180], [250, 20], [0, 182], [-250, 340], [-330, 180]] })); assert.ok(!eight.ok); assert.ok(eight.bad.length, 'enseña dónde está el fallo');
  for (let i = 1; i <= 6; i++) { const r = Circuit.random(rnd(i * 77)); assert.ok(Circuit.check(r).ok); const id = Circuit.use(r, 'PRUEBA' + i), g = Cars.create({ map: id, cars: 4, laps: 1, seed: i, you: 9, level: [2, 2, 3, 3] }); for (let k = 0; k < 60 * 150 && g.cars.some((q) => !q.fin); k++) { Cars.step(g, 1 / 60); g.ev = []; } assert.ok(g.cars.every((q) => q.fin), 'los bots acaban ' + i); }
  assert.equal(Cars.MAP_IDS.length, 3); for (const theme of Object.keys(Circuit.THEMES)) { const w = Mesh.world(Circuit.use({ theme, hills: 2 }, 'TEMA' + theme.toUpperCase())); assert.ok(w.chunks.length > 5, theme); assert.ok(w.chunks.every((q) => q.c.every(Number.isFinite)), theme); }
  assert.equal(Circuit.use({}, '__proto__'), 'city');
});
test('publicar circuitos: solo si se pueden correr, y cada cosa en su sitio', async () => {
  const store = memory(), { routes: r, load } = createTracks({ store, allow: () => true, need, identify: createIdentity(need) }, CIRCUIT), ctx = (n, body) => ({ body, device: 'dispositivo000000' + n, ip: '10.0.0.' + n }), good = Object.assign(Circuit.normalize({}), { name: 'La espiral' });
  const c = await r['POST circuit-publish'](ctx(1, { circuit: good, by: 'Ana' })); assert.ok(Circuit.isCode(c.id)); assert.deepEqual(c.pts, good.pts); assert.equal((await load(c.id)).name, 'La espiral');
  await assert.rejects(r['POST circuit-publish'](ctx(1, { circuit: Object.assign({}, good, { pts: [[-250, 20], [0, 180], [250, 340], [330, 180], [250, 20], [0, 182], [-250, 340], [-330, 180]] }), by: 'Ana' })), /cruzan|cerrada/);
  assert.equal((await r['POST circuit-like'](ctx(2, { id: c.id }))).likes, 1); assert.equal((await r['POST circuits'](ctx(2, {}))).fresh.length, 1); assert.ok(!store.h['courts:all']); await r['POST circuit-delete'](ctx(1, { id: c.id })); assert.equal(await load(c.id), null);
});
test('regalos: solo a amigos, solo lo que se vende, y se abren una vez', async () => {
  const store = memory(), sent = [], r = createGifts({ store, allow: () => true, need, friends: async (u) => (u === 'ana' ? ['leo'] : ['ana']), notify: (to, m) => sent.push([to, m]) }).routes, ana = { username: 'ana' }, leo = { username: 'leo' };
  const it = Shop.items('hat').find((x) => Shop.sellable(x) && !x.need), free = Shop.items('uniforms').find((x) => !x.price); store.kv['profile:ana'] = { name: 'Ana' };
  await assert.rejects(r['POST gift-send']({ body: { to: 'leo', key: it.key } }), /cuenta/); await assert.rejects(r['POST gift-send']({ user: ana, body: { to: 'otro', key: it.key } }), /amigos/); await assert.rejects(r['POST gift-send']({ user: ana, body: { to: 'leo', key: free.key } }), /regalar/); await assert.rejects(r['POST gift-send']({ user: ana, body: { to: 'leo', key: '__proto__' } }), /regalar/);
  await r['POST gift-send']({ user: ana, body: { to: 'leo', key: it.key } }); assert.deepEqual(sent[0], ['leo', { t: 'gift_new', name: 'Ana' }]); await assert.rejects(r['POST gift-send']({ user: ana, body: { to: 'leo', key: it.key } }), /Ya lo tiene/);
  const { list } = await r['POST gifts']({ user: leo, body: {} }); assert.equal(list.length, 1); assert.equal(list[0].key, it.key); await assert.rejects(r['POST gift-open']({ user: ana, body: { id: list[0].id } }), /abierto/);
  const both = await Promise.allSettled([1, 2].map(() => r['POST gift-open']({ user: leo, body: { id: list[0].id } }))); assert.equal(both.filter((x) => x.status === 'fulfilled').length, 1); assert.equal(sent.at(-1)[0], 'ana');
  store.kv['profile:leo'] = { shop: { owned: [it.key], stats: {} }, pass: { owned: [] } }; await assert.rejects(r['POST gift-send']({ user: ana, body: { to: 'leo', key: it.key } }), /Ya lo tiene/);
});
test('la racha y el récord de Supervivencia se guardan limpios y dan título', () => {
  const p = Goals.normalize({ survival: { basketball: 12.7, football: 'x', race: 5 }, streak: -4, topStreak: 11 }); assert.deepEqual(p.survival, { basketball: 12, football: 0, volley: 0 }); assert.equal(p.streak, 0); assert.equal(p.topStreak, 11);
  const c = { shop: { stats: {}, owned: [] }, pass: { owned: [] }, progress: p }; const t = Shop.earned(c); assert.ok(t.includes('survivor')); assert.ok(!t.includes('immortal')); assert.ok(t.includes('onfire'));
  assert.equal(Sim.normalizeCustomization({ streak: 7.9 }).streak, 7); assert.equal(Sim.normalizeCustomization({ streak: 'mil' }).streak, 0);
});
test('clanes: crear, entrar, puntos, guerra con cuatro y premio una sola vez', async () => {
  const { createClans } = require('../clans.js'); let week = 0; const id = (n) => '2026-01-' + String(5 + 7 * n).padStart(2, '0'), weekOf = (d, o = 0) => ({ id: id(week + o), daysLeft: 3 });
  const store = memory(); store.set = async (k, v, o) => { if (o && o.nx && store.kv[k] !== undefined) return false; store.kv[k] = JSON.parse(JSON.stringify(v)); return true; }; const make = () => createClans({ store, allow: () => true, need, weekOf }), K = make(), r = K.routes, as = (u, body) => ({ user: u && { username: u }, body: body || {}, ip: '1' });
  await assert.rejects(async () => r['POST clan-create'](as('', { name: 'Los Lobos' })), /cuenta/); await assert.rejects(r['POST clan-create'](as('a1', { name: 'x' })), /3 letras/);
  const ids = {}; for (const n of ['a', 'b', 'c', 'd', 'e']) { const d = await r['POST clan-create'](as(n + '1', { name: 'Clan ' + n, crest: { s: 9, i: 3, a: '2', b: -1 }, open: n !== 'b' })); ids[n] = d.mine; }
  assert.deepEqual(ids.a.c, { s: 0, i: 3, a: 2, b: 0 }); await assert.rejects(r['POST clan-create'](as('z1', { name: 'clan A' })), /Ya hay/); await assert.rejects(r['POST clan-join'](as('b2', { id: ids.b.id })), /código/);
  const peek = (u, key) => r['POST clan-peek'](as(u, { key })); assert.deepEqual([(await peek('', ids.b.key.toLowerCase())).n, (await peek('', ids.b.key)).mine, (await peek('b1', ids.b.key)).mine, (await peek('a1', ids.b.key)).mine], ['Clan b', '', 'same', 'other'], 'el enlace enseña el clan'); await assert.rejects(peek('', 'NADA22'), /ya no vale/);
  for (const n of ['a', 'b', 'c']) await r['POST clan-join'](as(n + '2', { key: ids[n].key.toLowerCase() })); await assert.rejects(r['POST clan-join'](as('a2', { id: ids.c.id })), /Ya estás/);
  let v = await r['POST clans'](as('a1')); assert.equal(v.war.have, 3); assert.equal(v.war.sides, null, 'con tres clanes no hay guerra'); assert.ok(!(await r['POST clans'](as(''))).list.some((c) => c.key), 'el código no se enseña');
  await r['POST clan-join'](as('d2', { id: ids.d.id })); await r['POST clan-join'](as('e2', { id: ids.e.id })); await K.played('a1'); await K.played('a1'); await K.won('a2'); await K.played('b1');
  v = await r['POST clans'](as('a1')); assert.equal(v.mine.p, 3, 'dos partidos seguidos en nada solo cuentan uno'); assert.ok(v.war.sides); assert.equal(store.kv['clanwar:' + id(0)].sets.map((s) => s.length).join(), '2,2', 'quien llega con la guerra empezada espera al lunes'); assert.equal((await r['POST clans'](as('b1'))).mine.members[0].u, 'b1'); assert.equal((await r['POST clans'](as('b2'))).mine.members[0].u, undefined);
  week = 1; const K2 = make().routes; v = await K2['POST clans'](as('a2')); assert.equal(v.prize.res, 'win'); assert.equal(v.mine.p, 0); const two = await Promise.allSettled([1, 2].map(() => K2['POST clan-prize'](as('a2')))); assert.equal(two.filter((x) => x.status === 'fulfilled').length, 1); assert.equal(two[0].value.box, 2); assert.equal((await K2['POST clans'](as('b2'))).prize, null, 'sin puntos no hay premio');
  await assert.rejects(K2['POST clan-kick'](as('a2', { user: 'a1' })), /quien manda/); v = await K2['POST clan-leave'](as('a1')); assert.ok(!v.mine); assert.ok((await K2['POST clans'](as('a2'))).mine.boss, 'manda quien queda'); await K2['POST clan-leave'](as('a2')); assert.ok(!(await K2['POST clans'](as(''))).list.some((c) => c.n === 'Clan a'));
});
test('fantasma de un amigo: solo entre amigos y solo si ha corrido ese circuito', async () => {
  const { createLaps } = require('../laps.js'), store = memory(), pals = { ana: ['leo'], leo: ['ana'], eva: [] }, r = createLaps({ store, allow: () => true, need, identify: createIdentity(need), friends: async (u) => pals[u] }).routes, as = (u, body) => ({ user: u && { username: u }, body, ip: '1', device: 'dispositivo000000' + (u || 'x') });
  const g = Cars.create({ map: 'city', cars: 1, laps: 1, seed: 7, level: [4], free: true }); let p = [], n = 0, at = -1, lap = null; g.you = -1;
  for (let k = 0; k < 60 * 300 && !lap; k++) { Cars.step(g, Cars.DT); const l = g.ev.find((e) => e.e === 'lap'); g.ev = []; if (l && l.lap === 2) { lap = { map: 'city', t: l.time, p }; break; } const c = g.cars[0]; if (!c.go) continue; if (at !== c.lapAt) { at = c.lapAt; p = []; n = 0; } if (n++ % 6 === 0) p.push(Math.round(c.x * 100), Math.round(c.z * 100), Math.round(c.h * 100)); }
  store.h['laps:city'] = { 'u:leo': { id: 'u:leo', n: 'Leo', t: Math.round(lap.t * 1000) / 1000, at: 1 } }; // un tiempo de antes, sin recorrido
  await assert.rejects(r['POST ghost'](as('ana', { map: 'city', user: 'leo' })), /todavía no/); assert.equal((await r['POST laps'](as('leo', {}))).maps.city.all.me.g, false);
  await r['POST lap'](as('leo', Object.assign({ name: 'Leo' }, lap))); const v = await r['POST laps'](as('ana', {})); assert.deepEqual([v.maps.city.mates.rows[0].u, v.maps.city.mates.rows[0].g], ['leo', true]); assert.ok(!('u' in v.maps.city.all.rows[0]), 'a los demás no se les enseña la cuenta');
  const x = await r['POST ghost'](as('ana', { map: 'city', user: 'leo' })); assert.equal(x.n, 'Leo'); assert.equal(x.p.length, lap.p.length); assert.equal(x.look.body, 'gt'); await assert.rejects(r['POST ghost'](as('eva', { map: 'city', user: 'leo' })), /amigos/); await assert.rejects(r['POST ghost'](as('ana', { map: 'alps', user: 'leo' })), /todavía no/); await assert.rejects(r['POST ghost'](as('', { map: 'city', user: 'leo' })), /cuenta/);
  Circuit.use({}, 'AJENO1'); await assert.rejects(r['POST lap'](as('ana', Object.assign({}, lap, { map: 'AJENO1' }))), /no existe/);
});
test('Supervivencia: cada rival falla la mitad, siguen mejorando y los especiales son más duros', () => {
  const Level = require('../public/survival-level.js'); assert.equal(Level.hard(2).miss, Level.hard(1).miss / 2); assert.equal(Level.hard(4).miss, Level.hard(3).miss / 2);
  assert.ok(Level.hard(5).rank > Level.hard(6).rank); assert.ok(Level.hard(31).charge > Level.hard(21).charge, 'no hay tope');
  // El último gana de largo al primero en los tres deportes.
  for (const [name, E] of [['basketball', Sim], ['football', require('../public/football.js')], ['volley', require('../public/volley.js')]]) {
    const total = [0, 0]; for (let k = 0; k < 6; k++) {
      const g = E.createGame({ duration: 45, players: [{ name: 'a', char: 0, team: 0 }, { name: 'b', char: 0, team: 1 }], countdown: 0.1, noCine: true }), hs = [Level.hard(1), Level.hard(9)], ai = hs.map((h, i) => { Level.apply(g, i, h); return E.newAI(h.diff, h.style); });
      for (let i = 0; i < 60 * 200 && g.phase !== 'over'; i++) { ai.forEach((a, j) => { E.aiStep(g, j, a, 1 / 60); Level.tick(g, j, hs[j], 1 / 60); }); E.step(g, 1 / 60); } g.scores.forEach((n, i) => { total[i] += n; });
    } assert.ok(total[1] > total[0] * 1.5, name + ' ' + total);
  }
});
test('Supervivencia: tirar siempre de tres deja de valer, porque el rival alto tapona hasta el tiro perfecto', () => {
  const Level = require('../public/survival-level.js'); assert.equal(Level.hard(1).size, 1); assert.ok(Level.hard(2).size >= 1.3); const sum = [0, 0]; let blocks = 0;
  for (let k = 0; k < 8; k++) {
    const h = Level.hard(5), g = Sim.createGame({ duration: 45, players: [{ name: 'a' }, { name: 'b', size: h.size }], countdown: 0.1, noCine: true }), foe = Sim.newAI(h.diff, h.style), me = Sim.newAI(3, { acc: 1 }), p = g.players[0]; Level.apply(g, 1, h);
    for (let i = 0; i < 60 * 200 && g.phase !== 'over'; i++) {
      if (p.ball && !p.special) Sim.setInput(p.inp, { u: p.shoot ? (p.shoot.aim || 0) < 0.655 : !p.inp.u }); else Sim.aiStep(g, 0, me, 1 / 60);
      Sim.aiStep(g, 1, foe, 1 / 60); Sim.step(g, 1 / 60); blocks += g.ev.filter((e) => e.e === 'block' && e.p === 1).length; g.ev = [];
    } g.scores.forEach((n, i) => { sum[i] += n; });
  } assert.ok(blocks > 20, 'tapones ' + blocks); assert.ok(sum[1] > sum[0] * 2, String(sum));
});
test('la sede del clan: ladrillos, salas, ventajas y premios una sola vez', async () => {
  const { createClans } = require('../clans.js'), HQ = require('../public/hq.js'), store = memory(), clans = createClans({ store, allow: () => true, need, weekOf: (d, o = 0) => ({ id: '2026-0' + (5 + o), daysLeft: 3 }), dayOf: () => 'hoy' }), r = clans.routes, as = (u, body) => ({ ip: '1', user: u ? { username: u } : null, body: body || {} });
  await r['POST clan-create'](as('ana', { name: 'Los Lobos', crest: {} })); assert.deepEqual(await r['POST clan-perks'](as('leo')), {}); await assert.rejects(r['POST clan-hq'](as('leo')), /ningún clan/); let d = await r['POST clan-hq'](as('ana')); assert.equal(d.bricks, 0); assert.equal(d.supply, null); await assert.rejects(r['POST clan-up'](as('ana', { room: 'store', from: 0 })), /ladrillos/);
  for (let i = 0; i < 23; i++) await clans.won('ana'); d = await r['POST clan-hq'](as('ana')); assert.equal(d.bricks, 46); assert.equal(d.goal.need, HQ.need(1)); const two = await Promise.allSettled([1, 2].map(() => r['POST clan-up'](as('ana', { room: 'store', from: 0 })))); assert.equal(two.filter((q) => q.status === 'fulfilled').length, 1, 'dos a la vez no gastan el doble'); d = await r['POST clan-hq'](as('ana')); assert.equal(d.bricks, 26); assert.equal(d.lv.store, 1);
  assert.equal((await r['POST clan-supply'](as('ana'))).coins, 40); await assert.rejects(r['POST clan-supply'](as('ana')), /Ya has recogido/); assert.equal((await r['POST clan-goal'](as('ana'))).box, 1); await assert.rejects(r['POST clan-goal'](as('ana')), /Ya has abierto/);
  for (let i = 0; i < 3; i++) d = await r['POST clan-donate'](as('ana')); assert.equal(d.bricks, 41); assert.equal(d.gifts, 0); await assert.rejects(r['POST clan-donate'](as('ana')), /Hoy ya/); await r['POST clan-up'](as('ana', { room: 'hall', from: 0 })); assert.equal((await r['POST clans'](as('ana'))).max, 22); await assert.rejects(r['POST clan-up'](as('ana', { room: '__proto__', from: 0 })), /no existe/);
  assert.equal((await r['POST clan-say'](as('ana', { i: 2 }))).board[0].i, 2); await assert.rejects(r['POST clan-say'](as('ana', { i: 99 })), /no existe/); const e = await r['POST clan-edit'](as('ana', { name: 'Los Lobos', crest: { f: 5 } })); assert.equal(e.mine.c.f, undefined, 'sin taller no hay marco');
});
