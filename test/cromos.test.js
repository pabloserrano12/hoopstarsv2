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
