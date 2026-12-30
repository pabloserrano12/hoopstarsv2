'use strict';
// Regalos entre amigos: objetos de la tienda que se pagan con monedas. Esperan en el servidor hasta que la otra persona los abre.
const crypto = require('crypto');
const Shop = require('./public/shop.js');

const MAX_WAIT = 30, PER_DAY = 20, SKIP = ['calls', 'builds'];

function createGifts({ store, allow, need, friends, notify, tell }) {
  const box = (user) => 'gifts:' + user, jobs = new Map();
  // Los cambios de un mismo buzón, de uno en uno: abrir dos veces a la vez no lo entrega dos veces.
  const turn = (user, f) => { const r = (jobs.get(user) || Promise.resolve()).then(f, f), q = r.catch(() => {}).then(() => { if (jobs.get(user) === q) jobs.delete(user); }); jobs.set(user, q); return r; };
  const me = (ctx) => { need(ctx.user, 401, 'Entra con tu cuenta para hacer regalos.'); return ctx.user.username; };
  const nameOf = async (user) => { const p = await store.get('profile:' + user); return String((p && p.name) || user).slice(0, 14); };
  async function owned(user, it) {
    const p = await store.get('profile:' + user); if (!p || !p.shop || !Array.isArray(p.shop.owned)) return false;
    try { return Shop.has({ shop: Object.assign({ stats: {} }, p.shop, { unlockAll: false }), pass: p.pass && Array.isArray(p.pass.owned) ? p.pass : { owned: [] }, progress: p.progress || {} }, it); } catch (e) { return false; }
  }
  const routes = {
    'POST gifts': async (ctx) => ({ list: (await store.hvals(box(me(ctx)))).sort((a, b) => a.at - b.at) }),
    'POST gift-send': async (ctx) => {
      const user = me(ctx), to = String(ctx.body.to || '').trim().toLowerCase(), it = Object.prototype.hasOwnProperty.call(Shop.BY_KEY, ctx.body.key) ? Shop.BY_KEY[ctx.body.key] : null;
      need(it && Shop.sellable(it) && !SKIP.includes(it.cat), 400, 'Eso no se puede regalar.'); need((await friends(user)).includes(to), 403, 'Solo puedes hacer regalos a tus amigos.');
      need(allow('gift:' + user, PER_DAY, 86400), 429, 'Ya has hecho muchos regalos hoy. Mañana más.');
      return turn(to, async () => {
        const list = await store.hvals(box(to)); need(list.length < MAX_WAIT, 409, 'Tiene demasiados regalos sin abrir.'); need(!list.some((g) => g.key === it.key) && !(await owned(to, it)), 409, 'Ya lo tiene. Elige otra cosa.');
        const g = { id: crypto.randomBytes(6).toString('hex'), from: user, name: await nameOf(user), key: it.key, at: Date.now() }; await store.hset(box(to), g.id, g); if (notify) notify(to, { t: 'gift_new', name: g.name }); if (tell) tell(to, 'gift', g.name, '/'); return { ok: true };
      });
    },
    // Lista de deseos de un amigo: solo lo que se vende, aún no tiene y nadie le ha regalado ya.
    'POST gift-wishes': async (ctx) => {
      const user = me(ctx), who = String(ctx.body.user || '').trim().toLowerCase(); need((await friends(user)).includes(who), 403, 'Solo puedes ver la lista de tus amigos.'); need(allow('wishes:' + user, 120, 3600), 429, 'Demasiadas peticiones. Espera un poco.');
      const [p, waiting] = await Promise.all([store.get('profile:' + who), store.hvals(box(who))]), out = [];
      for (const k of Shop.wishes((p && p.shop) || {})) if (!waiting.some((g) => g.key === k) && !(await owned(who, Shop.BY_KEY[k]))) out.push(k); return { list: out };
    },
    'POST gift-open': async (ctx) => {
      const user = me(ctx), id = String(ctx.body.id || ''); need(/^[0-9a-f]{12}$/.test(id), 400, 'Ese regalo no existe.');
      return turn(user, async () => { const g = await store.hread(box(user), id); need(g, 404, 'Ese regalo ya está abierto.'); await store.hdel(box(user), id); if (notify) notify(g.from, { t: 'gift_opened', name: await nameOf(user), item: Shop.BY_KEY[g.key] ? Shop.BY_KEY[g.key].name : '' }); return g; });
    },
  };
  return { routes };
}
module.exports = { createGifts };
