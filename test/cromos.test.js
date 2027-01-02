'use strict';
// Cromos: se ganan una vez, mejoran al repetir y siguen a la persona cuando se hace cuenta.
const test = require('node:test'), assert = require('node:assert');
const Cards = require('../public/cards.js'), { createCards, fromConn } = require('../cards.js'), { createIdentity } = require('../clones.js');
const memory = () => { const h = {}, kv = {}, copy = (v) => JSON.parse(JSON.stringify(v)); return { h, kv, hset: async (k, f, v) => { (h[k] = h[k] || {})[f] = copy(v); }, hread: async (k, f) => (h[k] && h[k][f] ? copy(h[k][f]) : null), hvals: async (k) => Object.values(h[k] || {}).map(copy), hgetall: async (k) => copy(h[k] || {}), hdel: async (k, f) => { if (h[k]) delete h[k][f]; }, hincr: async (k, f, n) => { h[k] = h[k] || {}; h[k][f] = (h[k][f] || 0) + n; return h[k][f]; } }; };
const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); };
const make = () => { const store = memory(); let day = '2027-01-01'; const cards = createCards({ store, allow: () => true, need, identify: createIdentity(need), dayOf: () => day }), open = (n, name, st, user) => cards.routes['POST cards']({ ip: '1', device: 'dispositivo00000' + n, user: user ? { username: user } : null, body: { look: { name }, st: Object.assign({ m: 10 }, st) } }); return { store, cards, open, next: () => { day += 'x'; } }; };
const conn = (n) => 'g:dispositivo00000' + n;

test('las cuentas del cromo salen de lo jugado y siempre entre 40 y 99', () => {
  const poor = Cards.rate({}), star = Cards.rate({ m: 200, w: 190, t: 900, d: 500, b: 400, lv: 90 }); for (const r of [poor, star]) for (const n of Object.values(r)) assert.ok(n >= 40 && n <= 99, String(n)); assert.ok(star.avg > poor.avg + 25); assert.equal(Cards.tierOf(poor.avg).id, 'bronce'); assert.equal(Cards.tierOf(star.avg).id, 'estrella');
  assert.ok(Cards.rate({ m: 1, w: 1, t: 5 }).shot < Cards.rate({ m: 50, w: 50, t: 250 }).shot, 'un solo partido bueno no hace una estrella'); assert.equal(Cards.finishOf(0), -1); assert.equal(Cards.finishOf(3), 1); assert.equal(Cards.nextOf(8), null);
});
test('ganar en línea da el cromo, repetir lo mejora y hay un tope por día', async () => {
  const { cards, open, next } = make(); await open(1, 'Ana'); await open(2, 'Leo'); assert.equal((await open(1, 'Ana')).left.length, 1);
  const got = await cards.match([conn(1), conn(2)], [{ side: 0, name: 'Ana' }, { side: 1, name: 'Leo' }], 0); assert.equal(got.length, 1); assert.equal(got[0].slot, 0); assert.equal(got[0].card.n, 'Leo'); assert.equal(got[0].card.k, 1);
  for (let i = 0; i < 5; i++) await cards.match([conn(1), conn(2)], [{ side: 0 }, { side: 1 }], 0); const a = await open(1, 'Ana'); assert.equal(a.got[0].k, 3); assert.equal(a.left.length, 0); assert.equal((await open(2, 'Leo')).held, 1); next(); await cards.match([conn(1), conn(2)], [{ side: 0 }, { side: 1 }], 0); assert.equal((await open(1, 'Ana')).got[0].k, 4);
});
test('en las carreras te llevas a quien llega detrás, y la máquina no cuenta', async () => { const { cards } = make(), l = await cards.match([conn(1), '', conn(3)], [{ name: 'Ana' }, { name: 'CPU' }, { name: 'Sol' }], 2, [2, 1, 0]); assert.deepEqual(l.map((q) => [q.slot, q.card.n]), [[2, 'Ana']]); });
test('al hacerse cuenta no se pierde el álbum ni se duplica la persona', async () => {
  const { cards, open } = make(); await open(1, 'Ana'); await open(2, 'Leo'); await cards.match([conn(1), conn(2)], [{ side: 0 }, { side: 1 }], 0); await cards.match([conn(1), conn(2)], [{ side: 0 }, { side: 1 }], 1);
  const a = await open(1, 'Ana', {}, 'ana'); assert.equal(a.got.length, 1); assert.equal(a.held, 1, 'quien tenía su cromo lo sigue teniendo'); const l = await open(2, 'Leo'); assert.equal(l.got.length, 1); assert.equal(l.got[0].id, 'u:ana'); assert.equal(l.left.length, 0); assert.equal(fromConn('u:ana'), 'u:ana');
});
test('las copias de la casa y los nombres feos', async () => { const { cards, open } = make(); await open(1, 'Ana'); const me = fromConn(conn(1)); assert.equal((await cards.beat(me, 'h:3')).k, 1); assert.equal((await open(1, 'Ana')).house['h:3'], 1); assert.equal(await cards.beat(me, me), null); assert.equal(await cards.beat(me, 'd:nadie'), null); });
test('la nota sale de los 10 últimos partidos y se puede subir y bajar aunque se haya jugado mucho', () => {
  const old = { m: 2000, w: 1000, t: 2000, d: 1000, b: 1000, lv: 50 }, play = (f, n, won, s) => { for (let i = 0; i < n; i++) f = Cards.played(f, true, won, s); return f; }, rate = (f) => Cards.rate(Object.assign({}, old, Cards.late(f)));
  const none = rate(null), up = rate(play(null, 10, true, { threes: 6, dunks: 4, blocks: 4 })), down = rate(play(null, 10, false, {})); assert.deepEqual(none, Cards.rate(old), 'sin partidos nuevos nadie cambia de golpe'); assert.ok(up.avg > none.avg + 8 && down.avg < none.avg - 8, [up.avg, none.avg, down.avg].join());
  const f = play(play(null, 30, true, { threes: 9 }), 10, false, {}); assert.deepEqual(rate(f), down, 'solo cuentan los 10 últimos'); assert.equal(f.h.length, 10);
  const other = Cards.played(play(null, 10, true, { threes: 5 }), false, true, {}); assert.equal(Cards.late(other).ht, 50, 'un partido de fútbol no baja el tiro'); assert.deepEqual(Cards.late(other), Cards.late(play(null, 10, true, { threes: 5 })), 'otros deportes no cuentan para nada'); assert.match(require('fs').readFileSync(require('path').join(__dirname, '../server.js'), 'utf8'), /m\.sport === 'basketball'\) accounts\.cards\(/); assert.deepEqual(Cards.form({ h: 'x', g: 7 }), { h: [], g: '' }); assert.ok(Cards.clean({ gn: 3, gw: 9 }).gw <= 3);
});
test('cinco derrotas seguidas contra la misma persona quitan su cromo, y ganarle lo devuelve igual', async () => {
  const { store, cards, open } = make(); await open(1, 'Ana'); await open(2, 'Leo'); const ids = [conn(1), conn(2)], info = [{ side: 0, name: 'Ana' }, { side: 1, name: 'Leo' }], play = async (w) => { const l = await cards.match(ids, info, w); return { l, r: await cards.row(ids, info, w) }; };
  await play(0); await play(0); const k = (await open(1, 'Ana')).got[0].k; assert.equal(k, 2);
  assert.equal((await play(1)).r, null); assert.equal((await play(1)).r, null); const warn = (await play(1)).r; assert.deepEqual([warn.slot, warn.name, warn.n, warn.of, warn.lost], [0, 'Leo', 3, 5, undefined]); await play(0); assert.equal((await play(1)).r, null, 'ganar una vez pone la cuenta a cero'); const now = (await open(1, 'Ana')).got[0].k;
  await play(1); await play(1); assert.equal((await play(1)).r.n, 4); assert.equal((await play(1)).r.lost, 1); let a = await open(1, 'Ana'); assert.equal(a.got.length, 0); assert.equal(a.left.length, 1); assert.equal((await open(2, 'Leo')).held, 0); assert.equal((await play(1)).r, null, 'sin cromo no hay nada que perder');
  const back = await play(0); assert.equal(back.l[0].card.back, 1); a = await open(1, 'Ana'); assert.equal(a.got[0].k, now); assert.equal((await open(2, 'Leo')).held, 1); assert.deepEqual(Object.keys(store.h['cards:gone:' + fromConn(conn(1))] || {}), []);
  assert.equal(await cards.row([...ids, conn(3), conn(4)], [...info, ...info], 1), null, 'por equipos no cuenta'); assert.equal(await cards.row([conn(1), ''], info, 1), null, 'la máquina no cuenta');
});
test('la explicación de la nota dice la verdad: haciendo lo que pide se llega a la meta, y con un poco menos no', () => {
  for (const per of [[0, 0, 0], [1, 1, 0], [4, 2, 1], [9, 4, 3]]) {
    let f = null; for (let i = 0; i < 10; i++) f = Cards.played(f, true, i % 2, { threes: per[0], dunks: per[1], blocks: per[2] }); const st = Object.assign({ m: 80, w: 40, lv: 20 }, Cards.late(f)), e = Cards.explain(st); assert.equal(e.avg, Cards.rate(st).avg);
    for (const [i, r] of e.rows.entries()) { assert.equal(r.now, per[i]); assert.equal(r.score, Cards.rate(st)[r.k]); if (!r.goal) { assert.equal(r.score, 99); continue; } const at = (n) => Cards.rate(Object.assign({}, st, { [['ht', 'hd', 'hb'][i]]: Math.round(n * 10) }))[r.k]; assert.ok(at(r.need) >= r.goal && r.need > r.now, r.k + ' ' + r.need); assert.ok(at(r.need - 0.1) < r.goal, r.k + ' pide de más'); }
  } assert.equal(Cards.explain({ m: 9 }).next.name, 'Plata');
});
