'use strict';
// Reseñas del juego: de 1 a 5 estrellas y un comentario. Cada persona puede dejar varias; el dueño contesta cada una y la respuesta le sale al entrar.
const crypto = require('crypto'), { isTester } = require('./visits.js');
const KEY = 'reviews:all', MAX_ALL = 3000, MAX_EACH = 30;
const clean = (v, max) => String(v == null ? '' : v).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max);

function createReviews({ store, allow, need, identify, isOwner }) {
  const owner = (r) => r.o || r.id;
  // Las suyas, de la más nueva a la más vieja. Las que dejó en este aparato antes de iniciar sesión pasan a su cuenta.
  async function mine(ctx) {
    const who = identify(ctx), all = await store.hvals(KEY), list = all.filter((r) => owner(r) === who.id || owner(r) === who.dev).sort((a, b) => b.at - a.at);
    for (const r of list) if (owner(r) !== who.id) { r.o = who.id; r.u = ctx.user.username; await store.hset(KEY, r.id, r); }
    return { who, list, total: all.length };
  }
  const routes = {
    'POST review': async (ctx) => {
      const s = Math.round(Number(ctx.body.s)), t = clean(ctx.body.text, 400); need(s >= 1 && s <= 5, 400, 'Pulsa una estrella.'); const { who, list, total } = await mine(ctx);
      need(allow('review:' + who.id, 6, 3600) && allow('reviewip:' + ctx.ip, 20, 3600), 429, 'Has enviado muchas reseñas seguidas. Prueba más tarde.');
      need(total < MAX_ALL && list.length < MAX_EACH, 409, 'Ahora mismo no caben más reseñas. Prueba otro día.'); const at = Date.now(), id = who.id + ':' + at.toString(36) + crypto.randomBytes(3).toString('hex');
      await store.hset(KEY, id, { id, o: who.id, n: clean(ctx.body.name, 14) || 'Jugador', u: ctx.user ? ctx.user.username : '', s, t, at }); return { ok: true };
    },
    'POST review-mine': async (ctx) => ({ list: (await mine(ctx)).list.map((r) => ({ s: r.s, t: r.t, at: r.at, re: r.re || '', rat: r.rat || 0, seen: r.seen ? 1 : 0 })) }),
    'POST review-seen': async (ctx) => { const upTo = Number(ctx.body.rat) || 0; for (const r of (await mine(ctx)).list) if (r.re && !r.seen && r.rat <= upTo) { r.seen = 1; await store.hset(KEY, r.id, r); } return { ok: true }; },
    'POST review-reply': async (ctx) => {
      need(ctx.user && await isOwner(ctx.user), 403, 'Solo puede contestar el dueño del juego.'); const text = clean(ctx.body.text, 500), id = String(ctx.body.id || '').slice(0, 80); need(text, 400, 'Escribe tu respuesta.');
      const r = await store.hread(KEY, id); need(r, 404, 'Esa reseña ya no está. Actualiza la lista.'); await store.hset(KEY, id, Object.assign(r, { re: text, rat: Date.now(), seen: 0 })); return { ok: true };
    },
  };
  async function report() {
    const all = (await store.hvals(KEY)).filter((r) => !isTester(r.n, r.u)).sort((a, b) => !!a.re - !!b.re || b.at - a.at), by = [0, 0, 0, 0, 0], last = new Map(); // la nota cuenta una vez por persona: la última que ha puesto
    for (const r of all) { const o = last.get(owner(r)); if (!o || r.at > o.at) last.set(owner(r), r); } const marks = [...last.values()]; for (const r of marks) by[r.s - 1]++;
    return { total: all.length, people: marks.length, avg: marks.length ? marks.reduce((n, r) => n + r.s, 0) / marks.length : 0, by, list: all.slice(0, 200) };
  }
  return { routes, report };
}
module.exports = { createReviews };
