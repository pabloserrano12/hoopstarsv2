'use strict';
// Buzón de ideas del Hoop Pass Plus: cómo le gustaría a la gente conseguirlo. Cada persona tiene una idea y puede cambiarla.
const { isTester } = require('./visits.js');
const KEY = 'ideas:plus', MAX_ALL = 3000, TEXT_MAX = 300;
const WAYS = ['play', 'online', 'coins', 'code', 'friends', 'gems', 'pay'];

const clean = (v, max) => String(v == null ? '' : v).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max);

function createIdeas({ store, allow, need, identify }) {
  const routes = {
    'POST plus-idea': async (ctx) => {
      const who = identify(ctx), text = clean(ctx.body.text, TEXT_MAX), ways = Array.isArray(ctx.body.ways) ? WAYS.filter((w) => ctx.body.ways.includes(w)) : [];
      need(ways.length || text.length >= 3, 400, 'Marca una opción o escribe tu idea.');
      need(allow('idea:' + who.id, 6, 3600) && allow('ideaip:' + ctx.ip, 20, 3600), 429, 'Has enviado muchas ideas seguidas. Prueba más tarde.');
      const old = await store.hread(KEY, who.id);
      if (!old) need((await store.hvals(KEY)).length < MAX_ALL, 409, 'El buzón está lleno ahora mismo. Prueba otro día.');
      await store.hset(KEY, who.id, { n: clean(ctx.body.name, 14) || 'Jugador', u: ctx.user ? ctx.user.username : '', t: text, w: ways, at: Date.now() });
      if (who.dev && who.dev !== who.id) await store.hdel(KEY, who.dev); // la que dejó antes de iniciar sesión
      return { ok: true, changed: !!old };
    },
  };
  async function report() {
    const all = (await store.hvals(KEY)).filter((i) => !isTester(i.n, i.u)).sort((a, b) => b.at - a.at), votes = {};
    for (const i of all) for (const w of i.w) votes[w] = (votes[w] || 0) + 1;
    return { total: all.length, votes, list: all.slice(0, 200) };
  }
  return { routes, report };
}
module.exports = { createIdeas, WAYS };
