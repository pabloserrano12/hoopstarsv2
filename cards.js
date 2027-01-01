'use strict';
// Cromos en el servidor: el cromo de cada persona y el álbum de cada una. Se consiguen ganando a esa persona en línea o en un grupo; su copia de la liga no vale.
const crypto = require('crypto');
const Cards = require('./public/cards.js');
const Sim = require('./public/sim.js');
const Maker = require('./public/maker.js');

const KEY = 'cards:all', OWN = 'cards:own:', ROW = 'cards:row:', GONE = 'cards:gone:', DAY_CAP = 3, SHOW = 240;
// En los partidos en línea cada uno se identifica por la cuenta o por el código de su aparato; en el resto de la web, por un resumen de ese código.
const fromConn = (id) => (!id ? '' : id.startsWith('g:') ? 'd:' + crypto.createHash('sha256').update(id.slice(2)).digest('hex').slice(0, 24) : id);
const nameOf = (v) => { const n = Maker.cleanName(String(v || '')).slice(0, 14); return !n || Maker.rude(n) ? 'Jugador' : n; };

function createCards({ store, allow, need, identify, dayOf }) {
  let cache = null;
  async function all() { if (!cache || cache.exp < Date.now()) cache = { exp: Date.now() + 60000, map: new Map((await store.hvals(KEY)).map((c) => [c.id, c])) }; return cache.map; }
  const save = async (c) => { await store.hset(KEY, c.id, c); (await all()).set(c.id, c); };
  // Quien jugaba sin cuenta y luego se la hace sigue siendo la misma persona.
  const follow = (map, id) => { let c = map.get(id); for (let i = 0; c && c.to && i < 3; i++) c = map.get(c.to); return c || null; };
  function dress(c, look) {
    const p = Sim.normalizePlayer({ name: look.name, char: look.char, team: look.team, buildMode: look.buildMode || (look.customBuild ? 'custom' : 'preset'), build: look.build, animations: look.animations, customization: look.customization });
    return Object.assign(c, { n: nameOf(p.name), char: p.char, team: p.team, custom: p.buildMode === 'custom', build: p.build, look: p.customization });
  }
  const show = (c) => ({ id: c.id, n: c.n, char: c.char, team: c.team, custom: !!c.custom, build: c.build, look: c.look, st: Cards.clean(c.st) });

  // `win` ha ganado a `lose`. Devuelve el cromo si se lo lleva. `look` sirve si esa persona aún no tenía cromo.
  async function beat(win, lose, look) {
    if (String(lose).startsWith('h:')) { const w = win && (follow(await all(), win) || { id: win }).id; if (!w || await store.hincr('cardpair:' + dayOf(), w + '>' + lose, 1, 2 * 86400) > DAY_CAP) return null; return { id: lose, k: await store.hincr(OWN + w, lose, 1) }; } // copias de la casa: su cromo lo pone el navegador
    const map = await all(), w = (follow(map, win) || { id: win }).id; let c = follow(map, lose); if (!w || !lose || w === lose || (c && c.id === w)) return null;
    if (!c && look) { c = dress({ id: lose, st: {}, at: Date.now() }, look); if (/^claude$/i.test(c.n) && !lose.startsWith('u:')) c.hidden = true; await save(c); } if (!c) return null;
    const had = Number((await store.hgetall(GONE + w))[c.id]) || 0; // lo perdió por cinco derrotas seguidas: con una victoria vuelve igual, aunque hoy ya haya ganado muchas
    if (had) { await store.hdel(GONE + w, c.id); const k = await store.hincr(OWN + w, c.id, had); if (k === had) await store.hincr('cards:held:' + c.id, 'n', 1); return Object.assign(show(c), { k, back: 1 }); }
    if (await store.hincr('cardpair:' + dayOf(), w + '>' + c.id, 1, 2 * 86400) > DAY_CAP) return null;
    const k = await store.hincr(OWN + w, c.id, 1); if (k === 1) await store.hincr('cards:held:' + c.id, 'n', 1); return Object.assign(show(c), { k });
  }
  // Un partido en línea terminado. `order`: puesto de cada uno en las carreras; si no, gana todo un equipo.
  async function match(ids, info, winner, order) {
    const who = ids.map(fromConn), out = [], over = (a, b) => (order ? order.indexOf(a) < order.indexOf(b) : info[a].side === winner && info[b].side !== winner);
    for (let a = 0; a < who.length; a++) for (let b = 0; b < who.length; b++) if (a !== b && who[a] && who[b] && over(a, b)) { const card = await beat(who[a], who[b], info[b]); if (card) out.push({ slot: a, card }); }
    return out;
  }
  // Un 1 contra 1 terminado: cuántas veces seguidas ha ganado la misma persona. A la quinta, quien pierde se queda sin su cromo; ganarle lo devuelve igual.
  async function row(ids, info, winner, order) {
    if (ids.length !== 2 || (!order && winner == null)) return null; const map = await all(), who = ids.map(fromConn).map((id) => (follow(map, id) || { id }).id), a = order ? order[0] : info[0].side === winner ? 0 : 1, b = 1 - a, w = who[a], l = who[b]; if (!w || !l || w === l) return null;
    await store.hdel(ROW + w, l); const own = await store.hgetall(OWN + l), keys = Object.keys(own).filter((t) => t === w || (follow(map, t) || {}).id === w); if (!keys.length) return null; // puede tenerlo con su nombre de antes de la cuenta
    const k = keys.reduce((a, t) => a + Number(own[t]), 0); const n = await store.hincr(ROW + l, w, 1); if (n < Cards.LOSE - 2) return null; const out = { slot: b, id: w, name: (map.get(w) || {}).n || nameOf(info[a].name), n, of: Cards.LOSE };
    if (n >= Cards.LOSE) { out.lost = 1; await store.hincr(GONE + l, w, k); for (const t of keys) await store.hdel(OWN + l, t); await store.hdel(ROW + l, w); await store.hincr('cards:held:' + w, 'n', -1); } return out;
  }
  const routes = {
    // `dare` va vacío para las páginas abiertas con la versión anterior, que aún lo leen.
    // Abrir el álbum: actualiza tu cromo y devuelve los tuyos y los que te faltan.
    'POST cards': async (ctx) => {
      need(allow('cards:' + ctx.ip, 240, 3600), 429, 'Espera un poco.'); const { id, dev } = identify(ctx), map = await all(), body = ctx.body || {}; let me = map.get(id);
      if (id !== dev && dev && map.get(dev) && !map.get(dev).to) { // acaba de estrenar cuenta: se lleva el álbum
        const old = map.get(dev), had = await store.hgetall(OWN + dev); if (!me) me = Object.assign({}, old, { id }); for (const [t, n] of Object.entries(had)) if (t !== id) { const now = await store.hincr(OWN + id, t, n); await store.hdel(OWN + dev, t); if (now > n && !t.startsWith('h:')) await store.hincr('cards:held:' + t, 'n', -1); } for (const [t, n] of Object.entries(await store.hgetall(GONE + dev))) { await store.hincr(GONE + id, t, Number(n)); await store.hdel(GONE + dev, t); } const hd = await store.hgetall('cards:held:' + dev); if (hd.n) { await store.hincr('cards:held:' + id, 'n', Number(hd.n)); await store.hdel('cards:held:' + dev, 'n'); } await save(me); await save({ id: dev, to: id });
      }
      if (body.look) { const st = Cards.clean(body.st); if (me || st.m > 0) { me = dress(me || { id }, body.look); me.st = st; me.at = Date.now(); if (!ctx.user && /^claude$/i.test(me.n)) me.hidden = true; else delete me.hidden; await save(me); } }
      const [own, held] = await Promise.all([store.hgetall(OWN + id), store.hgetall('cards:held:' + id)]), mine = new Map(), house = {};
      for (const [t, n] of Object.entries(own)) { if (t.startsWith('h:')) { house[t] = Number(n); continue; } const c = follow(map, t); if (c && c.id !== id) mine.set(c.id, (mine.get(c.id) || 0) + Number(n)); }
      const got = [...mine].map(([t, k]) => Object.assign(show(map.get(t)), { k })), left = [...map.values()].filter((c) => !c.to && !c.hidden && c.id !== id && !mine.has(c.id) && c.look).sort((a, b) => (b.at || 0) - (a.at || 0));
      return { me: me ? show(me) : null, held: Math.max(0, Number(held.n) || 0), got, house, left: left.slice(0, SHOW).map(show), dare: [], of: got.length + left.length };
    },
  };
  return { routes, beat, match, row };
}
module.exports = { createCards, fromConn };
