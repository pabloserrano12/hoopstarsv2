'use strict';
// Clips que se mandan los amigos. El buzón de cada cuenta guarda las fichas; la jugada va aparte y caduca al mes.
const crypto = require('crypto');
const Maker = require('./public/maker.js');
const SPORTS = ['basketball', 'football', 'volley', 'race'], TTL = 30 * 86400, BOX = 20, MAX_DATA = 260000;

function createClips({ store, allow, need, friends, notify }) {
  const boxKey = (u) => 'clips:' + u, dataKey = (id) => 'clip:' + id, okId = (id) => typeof id === 'string' && /^[a-f0-9]{20}$/.test(id);
  const who = (user) => { need(user, 401, 'Entra con tu cuenta para compartir clips.'); return user.username; };
  // Lo que hay en el buzón, de nuevo a viejo. De paso se tira lo caducado.
  async function box(u) {
    const all = (await store.hvals(boxKey(u))).filter((c) => c && okId(c.id)).sort((a, b) => b.at - a.at), old = all.filter((c, i) => i >= BOX || Date.now() - c.at > TTL * 1000);
    for (const c of old) await drop(u, c.id); return all.filter((c) => !old.includes(c));
  }
  const drop = async (u, id) => { await store.hdel(boxKey(u), id); await store.del(dataKey(id)); };
  const mine = async (u, id) => { const c = okId(id) ? await store.hread(boxKey(u), id) : null; need(c, 404, 'Ese clip ya no existe.'); return c; };
  const routes = {
    'POST clip-send': async ({ user, body }) => {
      const me = who(user), to = String(body.to || '').trim().toLowerCase(), data = body.data;
      need((await friends(me)).includes(to), 403, 'Solo puedes mandar clips a tus amigos.');
      need(typeof data === 'string' && data.length > 40 && /^[A-Za-z0-9+/]+={0,2}$/.test(data) && SPORTS.includes(body.sport), 400, 'El clip está estropeado.');
      need(data.length <= MAX_DATA, 413, 'Este clip pesa demasiado. Recórtalo y prueba otra vez.');
      need(allow('clip:' + me, 40, 3600), 429, 'Has mandado muchos clips seguidos. Espera un rato.');
      const text = (v, n) => String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), name = text(body.name, 24), by = text(body.by, 14);
      const c = { id: crypto.randomBytes(10).toString('hex'), name: !name || Maker.rude(name) ? 'Mi jugada' : name, sport: body.sport, dur: Math.max(1, Math.min(12, Math.round(Number(body.dur) * 10) / 10 || 1)), speed: ['n', 's', 'm'].includes(body.speed) ? body.speed : 'n', cam: body.cam === 'close' ? 'close' : 'wide', key: Math.max(0, Math.min(12, Number(body.key) || 0)), from: me, by: !by || Maker.rude(by) ? me : by, at: Date.now() };
      await store.set(dataKey(c.id), data, { ttl: TTL }); await store.hset(boxKey(to), c.id, c); await box(to);
      if (notify) notify(to, { t: 'clip_new', from: me, name: c.by });
      return { ok: true };
    },
    'POST clip-box': async ({ user }) => ({ list: await box(who(user)) }),
    'POST clip-get': async ({ user, body }) => { const me = who(user), c = await mine(me, body.id), data = await store.get(dataKey(c.id)); if (!data) await drop(me, c.id); need(data, 404, 'Ese clip ya no existe.'); return { clip: c, data }; },
    'POST clip-drop': async ({ user, body }) => { const me = who(user); await mine(me, body.id); await drop(me, body.id); return { ok: true }; },
  };
  return { routes };
}
module.exports = { createClips, MAX_DATA };
