'use strict';
// Tráete a un amigo: un enlace por persona, solo cuenta gente nueva que juega, y cada amigo se paga una vez.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), { createBring } = require('../bring.js'), { createIdentity } = require('../clones.js');
const need = (ok, status, msg) => { if (!ok) throw Object.assign(new Error(msg), { status }); }, dev = (n) => n.repeat(20), idOf = (d) => crypto.createHash('sha256').update(d).digest('hex').slice(0, 24);
function setup(allow) {
  const kv = new Map(), h = new Map(), of = (k) => h.get(k) || h.set(k, new Map()).get(k), told = [], clock = { t: 1e6 };
  const store = { async get(k) { return kv.has(k) ? JSON.parse(kv.get(k)) : null; }, async set(k, v, o = {}) { if (o.nx && kv.has(k)) return false; kv.set(k, JSON.stringify(v)); return true; }, async hset(k, f, v) { of(k).set(f, JSON.stringify(v)); }, async hread(k, f) { return of(k).has(f) ? JSON.parse(of(k).get(f)) : null; }, async hvals(k) { return [...of(k).values()].map((v) => JSON.parse(v)); }, async hdel(k, f) { of(k).delete(f); } };
  const { routes } = createBring({ store, allow: allow || (() => true), need, identify: createIdentity(need), tell: (id, m) => told.push([id, m.t]), now: () => clock.t }), go = (name, device, body, user) => routes['POST bring-' + name]({ device, user, body: body || {}, ip: '1' });
  return { store, told, clock, go };
}
test('el camino entero: enlace, amigo nuevo, un partido y 1000 monedas una sola vez', async () => {
  const { go, told, clock } = setup(), a = dev('a'), b = dev('b'), { code } = await go('link', a); assert.match(code, /^[A-Z2-9]{8}$/); assert.equal((await go('link', a)).code, code); assert.notEqual((await go('link', b)).code, code);
  assert.equal((await go('come', b, { code: code.toLowerCase() })).ok, true); await assert.rejects(go('done', b, { name: 'Beto' }), /Todavía/); clock.t += 31000; assert.equal((await go('done', b, { name: 'Beto<b>' })).ok, true); assert.equal((await go('done', b)).ok, false); assert.deepEqual(told, [['d:' + idOf(a), 'bring']]);
  const both = await Promise.all([go('claim', a), go('claim', a)]); assert.equal(both[0].coins + both[1].coins, 1000); assert.deepEqual(both.flatMap((x) => x.names), ['Betob']); assert.equal((await go('claim', a)).coins, 0); assert.equal((await go('come', b, { code })).ok, false);
});
test('no cuentan: uno mismo, un código inventado, quien ya había venido ni quien ya tenía cuenta', async () => {
  const { go, store, clock } = setup(), a = dev('a'), b = dev('b'), c = dev('c'), { code } = await go('link', a);
  assert.equal((await go('come', a, { code })).ok, false); assert.equal((await go('come', b, { code: 'ZZZZZZZZ' })).ok, false); assert.equal((await go('come', b, { code: null })).ok, false); assert.equal((await go('come', b, { code }, { username: 'beto', createdAt: 5 })).ok, false);
  await store.hset('vis:people', idOf(b), { v: 3 }); assert.equal((await go('come', b, { code })).ok, false); assert.equal((await go('done', b)).ok, false);
  assert.equal((await go('come', c, { code })).ok, true); clock.t += 60000; assert.equal((await go('done', c, {}, { username: 'vieja', createdAt: 5 })).ok, false); assert.equal((await go('claim', a)).coins, 0);
});
test('con cuenta también llegan, aunque se haya hecho la cuenta después', async () => {
  const { go, clock } = setup(), a = dev('a'), user = { username: 'ana', createdAt: 1 }, one = await go('link', a), two = await go('link', a, {}, user); await go('come', dev('b'), { code: one.code }); await go('come', dev('c'), { code: two.code }); clock.t += 40000; await go('done', dev('b')); await go('done', dev('c')); assert.equal((await go('claim', a, {}, user)).coins, 2000);
});
test('el servidor de verdad tiene las rutas', async () => {
  const { createAccounts } = require('../accounts.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-')); assert.ok(createAccounts({ dataDir: dir }).handle); fs.rmSync(dir, { recursive: true, force: true });
});
