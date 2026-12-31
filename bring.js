'use strict';
// Tráete a un amigo: cada uno tiene su enlace. Cuando alguien que nunca había venido entra con él y termina un partido, quien lo trajo recibe monedas.
const crypto = require('crypto'), COINS = 1000, DAY_MAX = 10, LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', WAIT = 30000, CODE = /^[A-Z2-9]{8}$/;

function createBring({ store, allow, need, identify, tell = () => {}, wait = WAIT, now = Date.now }) {
  const text = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n), coming = (id) => 'bring:of:' + id;
  // Tu enlace: siempre el mismo.
  async function codeOf(id) {
    const had = await store.get('bring:me:' + id); if (had) return had;
    const code = [...crypto.randomBytes(8)].map((b) => LETTERS[b % LETTERS.length]).join('');
    if (!(await store.set('bring:me:' + id, code, { nx: true }))) return store.get('bring:me:' + id);
    await store.set('bring:code:' + code, id); return code;
  }
  const routes = {
    'POST bring-link': async (ctx) => { const who = identify(ctx); need(allow('bring-link:' + ctx.ip, 60, 3600), 429, 'Demasiadas peticiones seguidas. Espera un poco.'); return { code: await codeOf(who.id), coins: COINS }; },
    // El amigo acaba de abrir el enlace. Solo vale si es su primera vez.
    'POST bring-come': async (ctx) => {
      const who = identify(ctx), code = String(ctx.body.code || '').toUpperCase(), owner = CODE.test(code) ? await store.get('bring:code:' + code) : null; need(allow('bring-come:' + ctx.ip, 40, 3600), 429, 'Demasiadas peticiones seguidas. Espera un poco.');
      if (!owner || !who.dev || ctx.user || owner === who.dev || owner === who.id || await store.hread('vis:people', who.dev.slice(2))) return { ok: false };
      return { ok: await store.set(coming(who.dev), { to: owner, at: now(), done: false }, { nx: true }) };
    },
    // Ha terminado su primer partido: las monedas quedan guardadas para quien lo trajo, esté o no conectado.
    'POST bring-done': async (ctx) => {
      const who = identify(ctx), v = who.dev && await store.get(coming(who.dev)); if (!v || v.done || (ctx.user && (ctx.user.createdAt < v.at || v.to === who.id))) return { ok: false };
      need(now() - v.at >= wait, 425, 'Todavía no.'); if (!(await store.set('bring:paid:' + who.dev, 1, { nx: true }))) return { ok: false };
      await store.set(coming(who.dev), Object.assign(v, { done: true })); if (!allow('bring:' + v.to, DAY_MAX, 86400)) return { ok: false };
      await store.hset('bring:due:' + v.to, who.dev, { id: who.dev, n: text(ctx.body.name, 14) || 'Tu amigo', at: now() }); tell(v.to, { t: 'bring' }); return { ok: true };
    },
    // Recoger lo pendiente: cada amigo se paga una sola vez, aunque haya dos aparatos abiertos.
    'POST bring-claim': async (ctx) => {
      const who = identify(ctx), names = [];
      for (const id of [...new Set([who.id, who.dev].filter(Boolean))]) for (const q of await store.hvals('bring:due:' + id)) { const mine = await store.set('bring:got:' + q.id, 1, { nx: true }); await store.hdel('bring:due:' + id, q.id); if (mine) names.push(q.n); }
      return { names, coins: names.length * COINS };
    },
  };
  return { routes };
}
module.exports = { createBring, COINS };
