'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('crypto');
const { createPush, encrypt, signed, newKeys, publicOf, cleanSub } = require('../push.js');

test('avisos: el cifrado da lo mismo que el ejemplo oficial (RFC 8291)', () => {
  const out = encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { key: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', salt: 'DGv6ra1nlYgDCS1FRnbzlw' });
  assert.equal(out.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('avisos: la firma se comprueba con la clave pública', () => {
  const k = newKeys(), m = /^vapid t=([\w-]+\.[\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(signed(k, 'https://fcm.googleapis.com/fcm/send/abc')); assert.ok(m); assert.equal(m[3], publicOf(k));
  const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: k.x, y: k.y }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(m[1]), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(m[2], 'base64url')));
  assert.equal(JSON.parse(Buffer.from(m[1].split('.')[1], 'base64url')).aud, 'https://fcm.googleapis.com');
});
const sub = (endpoint) => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { endpoint, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; };
test('avisos: solo se aceptan direcciones de los servicios de avisos', () => {
  assert.ok(cleanSub(sub('https://web.push.apple.com/abc'))); assert.ok(cleanSub(sub('https://updates.push.services.mozilla.com/wpush/v2/x')));
  for (const bad of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.malo.es/x', 'https://fcm.googleapis.com:8080/x', 'https://malopush.apple.com/x', 'nada']) assert.equal(cleanSub(sub(bad)), null, bad);
  assert.equal(cleanSub({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'AAAA', auth: 'AA' } }), null);
});
function memory() {
  const kv = new Map(), h = new Map(), copy = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v))), of = (k) => h.get(k) || h.set(k, new Map()).get(k);
  return { get: async (k) => copy(kv.get(k)), set: async (k, v, o) => { if (o && o.nx && kv.has(k)) return false; kv.set(k, copy(v)); return true; }, del: async (k) => { kv.delete(k); }, hvals: async (k) => [...of(k).values()].map(copy), hset: async (k, f, v) => { of(k).set(f, copy(v)); }, hdel: async (k, f) => { of(k).delete(f); } };
}
test('avisos: llegan a la cuenta, se borran los aparatos muertos y un aparato es de una sola persona', async () => {
  const sent = []; let status = 201; const need = (ok, s, m) => { if (!ok) throw new Error(m); };
  const P = createPush({ store: memory(), allow: () => true, need, fetcher: async (u, o) => { sent.push([u, o]); return { status }; } }), as = (u, body) => ({ user: u && { username: u }, body });
  await assert.rejects(P.routes['POST push-on'](as(null, {})), /cuenta/);
  assert.equal(await P.tell('ana', 'gift', 'Leo'), 0); const s = sub('https://fcm.googleapis.com/fcm/send/uno');
  await P.routes['POST push-on'](as('ana', { sub: s, lang: 'en' })); await P.routes['POST push-on'](as('ana', { sub: s, lang: 'en' }));
  assert.equal(await P.tell('ana', 'gift', 'Leo'), 1); assert.equal(sent.length, 1); assert.equal(sent[0][1].headers['Content-Encoding'], 'aes128gcm'); assert.equal(Number(sent[0][1].headers.TTL), 86400);
  await P.routes['POST push-on'](as('bea', { sub: s })); assert.equal(await P.has('ana'), false); assert.equal(await P.tell('bea', 'invite', 'Leo', '/?party=ABCD', 600), 1);
  status = 410; assert.equal(await P.tell('bea', 'gift', 'Leo'), 0); assert.equal(await P.has('bea'), false);
  status = 201; for (let i = 0; i < 9; i++) await P.routes['POST push-on'](as('bea', { sub: sub('https://fcm.googleapis.com/fcm/send/' + i) })); assert.equal(await P.tell('bea', 'gift', 'Leo'), 6);
  await P.routes['POST push-on'](as('ana', { sub: s })); await P.routes['POST push-off'](as(null, { endpoint: s.endpoint })); assert.equal(await P.has('ana'), false);
});
