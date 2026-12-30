'use strict';
// Reseñas con estrellas y respuesta del dueño.
const test = require('node:test'), assert = require('node:assert'); const { createReviews } = require('../reviews.js'), { createIdentity } = require('../clones.js');
const memory = () => { const h = {}, copy = (v) => JSON.parse(JSON.stringify(v)); return { hset: async (k, f, v) => { (h[k] = h[k] || {})[f] = copy(v); }, hread: async (k, f) => (h[k] && h[k][f] ? copy(h[k][f]) : null), hvals: async (k) => Object.values(h[k] || {}).map(copy), hdel: async (k, f) => { if (h[k]) delete h[k][f]; } }; };
const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); }, dev = (c) => c.repeat(20), leo = { username: 'leo' }, boss = { username: 'jefe' };
const make = () => createReviews({ store: memory(), allow: () => true, need, identify: createIdentity(need), isOwner: async (u) => u.username === 'jefe' });

test('una reseña sin cuenta se contesta, se lee una vez y sigue ahí al iniciar sesión', async () => {
  const V = make(), r = V.routes, ctx = (body, user, device = dev('a')) => ({ body, user, device, ip: '1' });
  await assert.rejects(r['POST review'](ctx({ s: 0 })), /estrella/); await assert.rejects(r['POST review'](ctx({ s: 9 })), /estrella/); await r['POST review'](ctx({ s: 4, text: ' Más\n pistas ', name: 'Leo' }));
  let d = await V.report(); assert.equal(d.total, 1); assert.equal(d.avg, 4); assert.equal(d.list[0].t, 'Más pistas'); const id = d.list[0].id;
  await assert.rejects(r['POST review-reply'](ctx({ id, text: 'hola' })), (e) => e.status === 403); await assert.rejects(r['POST review-reply'](ctx({ id, text: 'hola' }, leo)), (e) => e.status === 403); await assert.rejects(r['POST review-reply'](ctx({ id: 'd:nada', text: 'hola' }, boss)), (e) => e.status === 404);
  await r['POST review-reply'](ctx({ id, text: '¡Hecho!' }, boss)); assert.equal((await r['POST review-mine'](ctx({}, null, dev('b')))).list.length, 0, 'nadie más la ve');
  const list = async (user) => (await r['POST review-mine'](ctx({}, user))).list; let [m] = await list(leo); assert.equal(m.re, '¡Hecho!'); assert.equal(m.seen, 0); await r['POST review-seen'](ctx({ rat: m.rat }, leo)); assert.equal((await list(leo))[0].seen, 1);
  assert.equal((await list({ username: 'ana' })).length, 0, 'al entrar otra cuenta en el aparato no ve las de leo');
  await r['POST review'](ctx({ s: 2, text: 'Otra cosa', name: 'Leo' }, leo)); const mine = await list(leo); assert.equal(mine.length, 2, 'se pueden dejar varias'); assert.ok(mine.some((q) => q.re === '¡Hecho!'), 'la contestada sigue ahí');
  d = await V.report(); assert.equal(d.total, 2); assert.equal(d.people, 1); assert.ok(!d.list[0].re, 'primero las que faltan por contestar'); assert.equal(d.by.reduce((a, b) => a + b), 1, 'la nota cuenta una vez por persona');
});
test('las reseñas de prueba no cuentan', async () => { const V = make(); await V.routes['POST review']({ body: { s: 1, name: 'claude' }, device: dev('c'), ip: '1' }); assert.equal((await V.report()).total, 0); });
