'use strict';
// Pistas de baloncesto y circuitos de carreras creados por los jugadores: publicarlos, buscarlos, darles «me gusta» y denunciarlos.
const crypto = require('crypto');
const Maker = require('./public/maker.js');
const Circuit = require('./public/circuit.js');

// Lo que cambia entre una cosa y otra: dónde se guarda, cómo se limpia, qué se exige y qué se enseña.
const COURT = {
  key: 'courts', route: 'court', clean: Maker.normalize, show: (c) => ({ venue: c.venue, params: c.params, items: c.items, look: c.look }), house: Maker.HOUSE,
  check: (c) => (c.items.length || Object.keys(Maker.rules(c)).length ? '' : 'La pista está vacía. Añade algo.'),
  say: { gone: 'Esta pista ya no existe.', held: 'Esta pista está en revisión.', full: 'No caben más pistas ahora mismo.', own: 'No puedes votar tu propia pista.', other: 'Esta pista no es tuya.', each: (n) => 'Ya tienes ' + n + ' pistas publicadas. Borra una para subir otra.', fast: 'Has publicado muchas seguidas. Espera un rato.' },
};
const CIRCUIT = {
  key: 'circuits', route: 'circuit', clean: Circuit.normalize, show: (c) => ({ theme: c.theme, wide: c.wide, hills: c.hills, pts: c.pts, items: c.items, look: c.look }), house: [],
  check: (c) => Circuit.check(c).why,
  say: { gone: 'Este circuito ya no existe.', held: 'Este circuito está en revisión.', full: 'No caben más circuitos ahora mismo.', own: 'No puedes votar tu propio circuito.', other: 'Este circuito no es tuyo.', each: (n) => 'Ya tienes ' + n + ' circuitos publicados. Borra uno para subir otro.', fast: 'Has publicado muchos seguidos. Espera un rato.' },
};

const MAX_EACH = 8, MAX_ALL = 3000, HIDE_AT = 3, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function createTracks({ store, allow, need, identify, follow }, what) {
  const K = what || COURT, KEY = K.key + ':all', say = K.say, on = (name) => 'POST ' + K.route + '-' + name;
  let cache = null;
  async function all() {
    if (!cache || cache.exp < Date.now()) cache = { exp: Date.now() + 15000, map: new Map((await store.hvals(KEY)).map((c) => [c.id, c])) };
    return cache.map;
  }
  const save = async (c) => { await store.hset(KEY, c.id, c); (await all()).set(c.id, c); };
  const find = async (id) => { const c = Maker.isCode(id) ? await store.hread(KEY, id) : null; need(c, 404, say.gone); return c; };
  const owns = (c, who) => c.own === who.id || c.own === who.dev;
  const card = (c, who, liked) => ({ id: c.id, name: c.name, by: c.by, ...K.show(c), likes: c.likes || 0, plays: c.plays || 0, at: c.at, mine: !!who && owns(c, who), ck: follow && c.own ? follow.keyOf(c.own) : '', hidden: !!c.hidden, liked: !!liked });
  const code = (map) => { for (;;) { const b = crypto.randomBytes(6), id = [...b].map((n) => ABC[n % ABC.length]).join(''); if (!map.has(id)) return id; } };

  const routes = {
    // Tres listas a la vez: así cambiar de pestaña es instantáneo.
    ['POST ' + K.key]: async (ctx) => {
      const who = identify(ctx), list = [...(await all()).values()], open = list.filter((c) => !c.hidden && !c.test);
      const hot = (c) => ((c.likes || 0) * 3 + Math.sqrt(c.plays || 0)) / Math.pow((Date.now() - c.at) / 86400000 + 2, 0.45);
      const fol = follow ? await follow.list(who) : new Set();
      return { follow: open.filter((c) => fol.size && fol.has(follow.keyOf(c.own))).sort((a, b) => b.at - a.at).slice(0, 48).map((c) => card(c, who)), following: fol.size, total: open.length, top: open.slice().sort((a, b) => hot(b) - hot(a)).slice(0, 24).map((c) => card(c, who)), fresh: open.slice().sort((a, b) => b.at - a.at).slice(0, 24).map((c) => card(c, who)), mine: list.filter((c) => owns(c, who)).sort((a, b) => b.at - a.at).map((c) => card(c, who)) };
    },
    [on('get')]: async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); need(!c.hidden || owns(c, who), 404, say.held); const o = card(c, who, !!(await store.hgetall(K.key + ':like:' + c.id))[who.id]); if (follow) { o.fol = (await follow.list(who)).has(o.ck); o.fans = await follow.fans(o.ck); } return o; },
    [on('publish')]: async (ctx) => {
      const who = identify(ctx), clean = K.clean(ctx.body[K.route]), by = Maker.cleanName(ctx.body.by).slice(0, 14) || 'Jugador', map = await all();
      need(clean.name.length >= 3, 400, 'Ponle un nombre de al menos 3 letras.'); need(!Maker.rude(clean.name), 400, 'Ese nombre no se puede usar. Prueba con otro.');
      const wrong = K.check(clean); need(!wrong, 400, wrong);
      need([...map.values()].filter((c) => owns(c, who)).length < MAX_EACH, 409, say.each(MAX_EACH));
      need(map.size < MAX_ALL, 409, say.full); need(allow(K.route + ':' + who.id, 6, 3600) && allow(K.route + 'ip:' + ctx.ip, 12, 3600), 429, say.fast);
      const c = Object.assign(clean, { id: code(map), own: who.id, by: Maker.rude(by) ? 'Jugador' : by, likes: 0, plays: 0, at: Date.now() });
      if (!ctx.user && /^claude$/i.test(by)) c.test = true; // las pruebas no salen en las listas
      await save(c); return card(c, who);
    },
    [on('like')]: async (ctx) => {
      const who = identify(ctx), c = await find(ctx.body.id); need(!owns(c, who), 400, say.own); need(allow('like:' + ctx.ip, 60, 3600), 429, 'Demasiados votos seguidos.');
      const key = K.key + ':like:' + c.id, had = (await store.hgetall(key))[who.id];
      if (had) await store.hdel(key, who.id); else await store.hincr(key, who.id, 1);
      c.likes = Object.keys(await store.hgetall(key)).length; await save(c); return { likes: c.likes, liked: !had };
    },
    [on('play')]: async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); if (!owns(c, who) && allow('play:' + who.id + c.id, 1, 60)) { c.plays = (c.plays || 0) + 1; await save(c); } return { plays: c.plays || 0 }; },
    [on('report')]: async (ctx) => {
      const who = identify(ctx), c = await find(ctx.body.id); need(allow('report:' + ctx.ip, 10, 3600), 429, 'Demasiadas denuncias seguidas.');
      await store.hincr(K.key + ':bad:' + c.id, crypto.createHash('sha256').update(ctx.ip).digest('hex').slice(0, 16), 1);
      if (!owns(c, who) && Object.keys(await store.hgetall(K.key + ':bad:' + c.id)).length >= HIDE_AT) { c.hidden = true; await save(c); }
      return { ok: true };
    },
    [on('delete')]: async (ctx) => { const who = identify(ctx), c = await find(ctx.body.id); need(owns(c, who), 403, say.other); await store.hdel(KEY, c.id); (await all()).delete(c.id); await store.del(K.key + ':like:' + c.id); await store.del(K.key + ':bad:' + c.id); return { ok: true }; },
  };
  // Para los partidos con amigos: la pista limpia o null.
  const load = async (id) => { const own = K.house.find((c) => c.id === id); if (own) return own; if (!Maker.isCode(id)) return null; const c = await store.hread(KEY, id); return c && !c.hidden ? Object.assign(K.clean(c), { id: c.id }) : null; };
  return { routes, load };
}
module.exports = { createTracks, COURT, CIRCUIT };
