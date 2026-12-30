'use strict';
// Avisos en el móvil o el ordenador (Web Push) sin librerías: claves VAPID, cifrado aes128gcm (RFC 8291) y suscripciones por cuenta.
const crypto = require('crypto');
const KEYS = 'push:vapid', MAX_DEVICES = 6, SUBJECT = 'https://hoopstarsv2.onrender.com';
// El navegador da la dirección a la que hay que avisar. Solo se aceptan las de los servicios de avisos de verdad.
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(String(s || ''), 'base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

function newKeys() { const j = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }); return { x: j.x, y: j.y, d: j.d }; }
const publicOf = (k) => b64(Buffer.concat([Buffer.from([4]), un(k.x), un(k.y)]));
// Firma que demuestra quién manda el aviso.
function signed(k, endpoint, now = Date.now()) {
  const part = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SUBJECT }));
  const key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d }, format: 'jwk' });
  return 'vapid t=' + part + '.' + b64(crypto.sign('sha256', Buffer.from(part), { key, dsaEncoding: 'ieee-p1363' })) + ', k=' + publicOf(k);
}
// `fixed` (sal y clave) solo lo usa la prueba con el ejemplo oficial.
function encrypt(text, keys, fixed) {
  const theirs = un(keys.p256dh), auth = un(keys.auth), ecdh = crypto.createECDH('prime256v1'); if (fixed) ecdh.setPrivateKey(un(fixed.key)); else ecdh.generateKeys();
  const ours = ecdh.getPublicKey(), salt = fixed ? un(fixed.salt) : crypto.randomBytes(16);
  const ikm = hmac(hmac(auth, ecdh.computeSecret(theirs)), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, ours, Buffer.from([1])])), prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce), size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
function cleanSub(v) {
  let u; try { u = new URL(String((v && v.endpoint) || '')); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname) || u.href.length > 700) return null;
  const k = v.keys || {}, p = un(k.p256dh), a = un(k.auth); if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return null;
  try { crypto.ECDH.convertKey(p, 'prime256v1'); } catch (e) { return null; }
  return { endpoint: u.href, keys: { p256dh: b64(p), auth: b64(a) } };
}
const TEXT = {
  gift: { es: (n) => [n + ' te ha enviado un regalo', 'Entra a abrirlo.'], en: (n) => [n + ' sent you a gift', 'Come in and open it.'] },
  invite: { es: (n) => [n + ' te invita a jugar', 'Toca para entrar en su grupo.'], en: (n) => [n + ' invites you to play', 'Tap to join their group.'] },
};

function createPush({ store, allow, need, fetcher = fetch }) {
  const box = (user) => 'push:' + user, idOf = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 20), known = new Map();
  let keys = null;
  function vapid() {
    if (!keys) { keys = (async () => { let k = await store.get(KEYS); if (!k) { await store.set(KEYS, newKeys(), { nx: true }); k = await store.get(KEYS); } return k; })(); keys.catch(() => { keys = null; }); }
    return keys;
  }
  async function devices(user) { const list = await store.hvals(box(user)); known.set(user, list.length); if (known.size > 5000) known.clear(); return list; }
  // ¿Se le puede avisar aunque no esté? Se recuerda para no preguntar a la base de datos cada vez.
  async function has(user) { if (!known.has(user)) await devices(user); return known.get(user) > 0; }
  async function drop(user, id) { await store.hdel(box(user), id); known.delete(user); }
  async function one(user, d, msg, ttl) {
    const text = (TEXT[msg.kind][d.lang] || TEXT[msg.kind].es)(msg.name), k = await vapid();
    const r = await fetcher(d.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: signed(k, d.endpoint) }, body: encrypt(JSON.stringify({ title: text[0], body: text[1], url: msg.url, tag: msg.kind }), d.keys) });
    if (r.status === 404 || r.status === 410) await drop(user, d.id); else if (r.status >= 400) console.error('Avisos: respuesta', r.status);
    return r.status < 300;
  }
  // Manda el aviso a todos los aparatos de esa cuenta. Nunca hace fallar a quien lo llama.
  async function tell(user, kind, name, url, ttl) {
    try {
      if (!(await has(user)) || !allow('push:' + user, 30, 3600)) return 0; const clean = String(name || '').replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 14) || 'HoopStars';
      return (await Promise.all((await devices(user)).map((d) => one(user, d, { kind, name: clean, url: url || '/' }, ttl || 86400).catch((e) => { console.error('Avisos:', e.message); return false; })))).filter(Boolean).length;
    } catch (e) { console.error('Avisos:', e.message); return 0; }
  }
  const me = (ctx) => { need(ctx.user, 401, 'Entra con tu cuenta para recibir avisos.'); return ctx.user.username; };
  const routes = {
    'POST push-key': async () => ({ key: publicOf(await vapid()) }),
    'POST push-on': async (ctx) => {
      const user = me(ctx), s = cleanSub(ctx.body.sub); need(s, 400, 'Este navegador no puede recibir avisos.'); need(allow('pushon:' + user, 30, 3600), 429, 'Demasiadas peticiones. Espera un poco.');
      const id = idOf(s.endpoint), was = await store.get('pushdev:' + id); if (was && was !== user) await drop(was, id); // en este aparato ha entrado otra persona
      const list = await store.hvals(box(user)); if (!list.some((d) => d.id === id)) for (const d of list.sort((a, b) => a.at - b.at).slice(0, Math.max(0, list.length + 1 - MAX_DEVICES))) await store.hdel(box(user), d.id);
      await store.hset(box(user), id, Object.assign(s, { id, lang: ctx.body.lang === 'en' ? 'en' : 'es', at: Date.now() })); await store.set('pushdev:' + id, user, { ttl: 400 * 86400 }); known.delete(user); return { ok: true };
    },
    // Al apagarlos o cerrar sesión. Con la dirección basta: solo la conoce ese aparato.
    'POST push-off': async (ctx) => { const id = idOf(String(ctx.body.endpoint || '')), was = await store.get('pushdev:' + id); if (was) { await drop(was, id); await store.del('pushdev:' + id); } return { ok: true }; },
  };
  return { routes, tell, has };
}
module.exports = { createPush, encrypt, signed, newKeys, publicOf, cleanSub };
