'use strict';
// Reseñas del juego: de 1 a 5 estrellas y un comentario. Cada persona tiene una; el dueño puede contestar y la respuesta le sale al entrar.
const { isTester } = require('./visits.js');
const KEY = 'reviews:all', MAX_ALL = 3000;
const clean = (v, max) => String(v == null ? '' : v).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max);

function createReviews({ store, allow, need, identify, isOwner }) {
  // La suya, también si la dejó en este aparato antes de iniciar sesión.
  async function mine(ctx) { const who = identify(ctx); let key = who.id, r = await store.hread(KEY, key); if (!r && who.dev && who.dev !== key) { key = who.dev; r = await store.hread(KEY, key); } return { who, key, r }; }
  const routes = {
    'POST review': async (ctx) => {
      const s = Math.round(Number(ctx.body.s)), t = clean(ctx.body.text, 400); need(s >= 1 && s <= 5, 400, 'Pulsa una estrella.'); const { who, key, r } = await mine(ctx);
      need(allow('review:' + who.id, 6, 3600) && allow('reviewip:' + ctx.ip, 20, 3600), 429, 'Has enviado muchas reseñas seguidas. Prueba más tarde.');
      if (!r) need((await store.hvals(KEY)).length < MAX_ALL, 409, 'Ahora mismo no caben más reseñas. Prueba otro día.');
      const same = r && r.t === t && r.s === s, next = { id: who.id, n: clean(ctx.body.name, 14) || 'Jugador', u: ctx.user ? ctx.user.username : '', s, t, at: same ? r.at : Date.now() };
      if (r && r.re) { if (same) Object.assign(next, { re: r.re, rat: r.rat, seen: r.seen }); else next.was = r.re; } else if (r && r.was) next.was = r.was;
      await store.hset(KEY, who.id, next); if (key !== who.id) await store.hdel(KEY, key); return { ok: true };
    },
    'POST review-mine': async (ctx) => { const { r } = await mine(ctx); return { review: r ? { s: r.s, t: r.t, re: r.re || '', rat: r.rat || 0, seen: r.seen ? 1 : 0 } : null }; },
    'POST review-seen': async (ctx) => { const { key, r } = await mine(ctx); if (r && r.re && r.rat === ctx.body.rat) { r.seen = 1; await store.hset(KEY, key, r); } return { ok: true }; },
    'POST review-reply': async (ctx) => {
      need(ctx.user && await isOwner(ctx.user), 403, 'Solo puede contestar el dueño del juego.'); const text = clean(ctx.body.text, 500), id = String(ctx.body.id || '').slice(0, 80); need(text, 400, 'Escribe tu respuesta.');
      const r = await store.hread(KEY, id); need(r, 404, 'Esa reseña ya no está. Actualiza la lista.'); await store.hset(KEY, id, Object.assign(r, { re: text, rat: Date.now(), seen: 0 })); return { ok: true };
    },
  };
  async function report() {
    const all = (await store.hvals(KEY)).filter((r) => !isTester(r.n, r.u)).sort((a, b) => !!a.re - !!b.re || b.at - a.at), by = [0, 0, 0, 0, 0]; for (const r of all) by[r.s - 1]++;
    return { total: all.length, avg: all.length ? all.reduce((n, r) => n + r.s, 0) / all.length : 0, by, list: all.slice(0, 200) };
  }
  return { routes, report };
}
module.exports = { createReviews };
