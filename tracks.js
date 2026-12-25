'use strict';
// Pistas creadas por los jugadores: publicarlas, buscarlas, darles «me gusta» y denunciarlas.
const crypto = require('crypto');
const Maker = require('./public/maker.js');

const KEY = 'courts:all', MAX_EACH = 8, MAX_ALL = 3000, HIDE_AT = 3, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createTracks({ store, allow, need, identify }) {
  let cache = null;
  async function all() {
    if (!cache || cache.exp < Date.now()) cache = { exp: Date.now() + 15000, map: new Map((await store.hvals(KEY)).map((c) => [c.id, c])) };
    return cache.map;
  }
  const save = async (c) => { await store.hset(KEY, c.id, c); (await all()).set(c.id, c); };
  const find = async (id) => { const c = Maker.isCode(id) ? await store.hread(KEY, id) : null; need(c, 404, 'Esta pista ya no existe.'); return c; };
  const owns = (c, who) => c.own === who.id || c.own === who.dev;
  const card = (c, who, liked) => ({ id: c.id, name: c.name, by: c.by, venue: c.venue, params: c.params, items: c.items, likes: c.likes || 0, plays: c.plays || 0, at: c.at, mine: !!who && owns(c, who), hidden: !!c.hidden, liked: !!liked });
  const code = (map) => { for (;;) { const b = crypto.randomBytes(6), id = [...b].map((n) => ABC[n % ABC.length]).join(''); if (!map.has(id)) return id; } };

  const routes = {
    // Tres listas a la vez: así cambiar de pestaña es instantáneo.
    'POST courts': async (ctx) => {
      const who = identify(ctx), list = [...(await all()).values()], open = list.filter((c) => !c.hidden && !c.test);
      const hot = (c) => ((c.likes || 0) * 3 + Math.sqrt(c.plays || 0)) / Math.pow((Date.now() - c.at) / 86400000 + 2, 0.45);
      return { total: open.length, top: open.slice().sort((a, b) => hot(b) - hot(a)).slice(0, 24).map((c) => card(c, who)), fresh: open.slice().sort((a, b) => b.at - a.at).slice(0, 24).map((c) => card(c, who)), mine: list.filter((c) => owns(c, who)).sort((a, b) => b.at - a.at).map((c) => card(c, who)) };
    },
    'POST court-get': async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); need(!c.hidden || owns(c, who), 404, 'Esta pista está en revisión.'); return card(c, who, !!(await store.hgetall('courts:like:' + c.id))[who.id]); },
    'POST court-publish': async (ctx) => {
      const who = identify(ctx), clean = Maker.normalize(ctx.body.court), by = Maker.cleanName(ctx.body.by).slice(0, 14) || 'Jugador', map = await all();
      need(clean.name.length >= 3, 400, 'Ponle un nombre de al menos 3 letras.'); need(!Maker.rude(clean.name), 400, 'Ese nombre no se puede usar. Prueba con otro.');
      need(clean.items.length || Object.keys(Maker.rules(clean)).length, 400, 'La pista está vacía. Añade algo.');
      need([...map.values()].filter((c) => owns(c, who)).length < MAX_EACH, 409, 'Ya tienes ' + MAX_EACH + ' pistas publicadas. Borra una para subir otra.');
      need(map.size < MAX_ALL, 409, 'No caben más pistas ahora mismo.'); need(allow('court:' + who.id, 6, 3600) && allow('courtip:' + ctx.ip, 12, 3600), 429, 'Has publicado muchas seguidas. Espera un rato.');
      const c = Object.assign(clean, { id: code(map), own: who.id, by: Maker.rude(by) ? 'Jugador' : by, likes: 0, plays: 0, at: Date.now() });
      if (!ctx.user && /^claude$/i.test(by)) c.test = true; // las pruebas no salen en las listas
      await save(c); return card(c, who);
    },
    'POST court-like': async (ctx) => {
      const who = identify(ctx), c = await find(ctx.body.id); need(!owns(c, who), 400, 'No puedes votar tu propia pista.'); need(allow('like:' + ctx.ip, 60, 3600), 429, 'Demasiados votos seguidos.');
      const key = 'courts:like:' + c.id, had = (await store.hgetall(key))[who.id];
      if (had) await store.hdel(key, who.id); else await store.hincr(key, who.id, 1);
      c.likes = Object.keys(await store.hgetall(key)).length; await save(c); return { likes: c.likes, liked: !had };
    },
    'POST court-play': async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); if (!owns(c, who) && allow('play:' + who.id + c.id, 1, 60)) { c.plays = (c.plays || 0) + 1; await save(c); } return { plays: c.plays || 0 }; },
    'POST court-report': async (ctx) => {
      const who = identify(ctx), c = await find(ctx.body.id); need(allow('report:' + ctx.ip, 10, 3600), 429, 'Demasiadas denuncias seguidas.');
      await store.hincr('courts:bad:' + c.id, crypto.createHash('sha256').update(ctx.ip).digest('hex').slice(0, 16), 1);
      if (!owns(c, who) && Object.keys(await store.hgetall('courts:bad:' + c.id)).length >= HIDE_AT) { c.hidden = true; await save(c); }
      return { ok: true };
    },
    'POST court-delete': async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); need(owns(c, who), 403, 'Esta pista no es tuya.'); await store.hdel(KEY, c.id); (await all()).delete(c.id); await store.del('courts:like:' + c.id); await store.del('courts:bad:' + c.id); return { ok: true }; },
  };
  // Para los partidos con amigos: la pista limpia o null.
  const load = async (id) => { const own = Maker.HOUSE.find((c) => c.id === id); if (own) return own; if (!Maker.isCode(id)) return null; const c = await store.hread(KEY, id); return c && !c.hidden ? Object.assign(Maker.normalize(c), { id: c.id }) : null; };
  return { routes, load };
}
module.exports = { createTracks };
