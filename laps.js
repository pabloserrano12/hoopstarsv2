'use strict';
// Mejores vueltas de cada circuito (entrenando). El navegador manda el recorrido y aquí se comprueba que sea posible.
const Cars = require('./public/cars.js');
const Maker = require('./public/maker.js');
const Shop = require('./public/shop.js');

const TOP = 50, MAX_EACH = 20000;

function createLaps({ store, allow, need, identify, friends }) {
  const cache = new Map(), keyOf = (map) => 'laps:' + map;
  async function all(map) {
    const hit = cache.get(map); if (hit && hit.exp > Date.now()) return hit.rows;
    const rows = new Map((await store.hvals(keyOf(map))).map((r) => [r.id, r])); cache.set(map, { rows, exp: Date.now() + 60000 }); return rows;
  }
  const save = async (map, r) => { await store.hset(keyOf(map), r.id, r); (await all(map)).set(r.id, r); };
  // Si jugaba sin cuenta y ahora ha entrado, sus tiempos pasan a la cuenta.
  async function mine(map, who) {
    const rows = await all(map), me = rows.get(who.id) || null, old = who.dev && who.dev !== who.id ? rows.get(who.dev) : null; if (!old) return me;
    const best = !me || old.t < me.t ? Object.assign({}, old, { id: who.id }) : me; if (best !== me) await save(map, best); await store.hdel(keyOf(map), who.dev); rows.delete(who.dev); return best;
  }
  const trace = (map) => 'lapg:' + map; // el recorrido de la mejor vuelta, para correr contra un amigo
  const sorted = (rows, me) => [...rows.values()].filter((r) => !r.test || r.id === me).sort((a, b) => a.t - b.t || a.at - b.at);
  const line = (list, me, mates) => (r) => Object.assign({ pos: list.indexOf(r) + 1, n: r.n, t: r.t, me: r.id === me }, r.id === me || mates ? { g: !!r.g } : null, mates && r.id !== me ? { u: r.id.slice(2) } : null);
  function view(list, me, mates) { const out = list.slice(0, TOP).map(line(list, me, mates)), own = list.find((r) => r.id === me); return { total: list.length, rows: out, me: own ? line(list, me)(own) : null }; }

  const routes = {
    'POST laps': async (ctx) => {
      const who = identify(ctx), mates = ctx.user ? new Set((await friends(ctx.user.username)).map((u) => 'u:' + u)) : null, out = { friends: !!mates, maps: {} };
      await Promise.all(Cars.MAP_IDS.map(async (map) => { await mine(map, who); const list = sorted(await all(map), who.id); out.maps[map] = { all: view(list, who.id), mates: mates ? view(list.filter((r) => r.id === who.id || mates.has(r.id)), who.id, true) : null }; }));
      return out;
    },
    'POST lap': async (ctx) => {
      const who = identify(ctx), { map, t, p } = ctx.body; need(Cars.MAP_IDS.includes(map), 400, 'Ese circuito no existe.'); need(allow('lap:' + who.id, 40, 600) && allow('lapip:' + ctx.ip, 200, 600), 429, 'Demasiadas vueltas seguidas. Espera un poco.');
      need(Cars.checkLap(map, t, p), 400, 'Esa vuelta no es válida.');
      const old = await mine(map, who), rows = await all(map), raw = Maker.cleanName(ctx.body.name).slice(0, 14), name = !raw || Maker.rude(raw) ? 'Jugador' : raw, time = Math.round(t * 1000) / 1000;
      need(old || rows.size < MAX_EACH, 409, 'No caben más tiempos ahora mismo.');
      const row = { id: who.id, n: name, t: old ? Math.min(old.t, time) : time, at: old && old.t <= time ? old.at : Date.now() }; if (!ctx.user && /^claude$/i.test(name)) row.test = true; // las pruebas no salen en la tabla
      const fresh = !!ctx.user && (!old || time < old.t || (time === old.t && !old.g)); if (fresh || (old && old.g && old.t <= time)) row.g = 1; if (fresh) await store.hset(trace(map), who.id, { p: p.map((v) => Math.round(v)) });
      if (fresh || !old || time < old.t || old.n !== name) await save(map, row);
      const list = sorted(await all(map), who.id); return { best: row.t, pos: list.findIndex((r) => r.id === who.id) + 1, total: list.length };
    },
    'POST ghost': async (ctx) => {
      const { map } = ctx.body, user = String(ctx.body.user || '').trim().toLowerCase(); need(ctx.user, 401, 'Entra con tu cuenta para correr contra un amigo.'); need(Cars.MAP_IDS.includes(map), 400, 'Ese circuito no existe.');
      need(allow('ghost:' + ctx.user.username, 60, 600), 429, 'Espera un poco.'); need((await friends(ctx.user.username)).includes(user), 403, 'Solo puedes correr contra tus amigos.');
      const id = 'u:' + user, r = (await all(map)).get(id), g = r && r.g ? await store.hread(trace(map), id) : null, p = g && g.p; need(Array.isArray(p), 404, 'Tu amigo todavía no ha corrido en ese circuito.');
      const prof = await store.get('profile:' + user); return { map, user, n: r.n, t: r.t, p, look: Shop.carLook((prof && prof.customization) || {}) };
    },
  };
  return { routes };
}
module.exports = { createLaps };
