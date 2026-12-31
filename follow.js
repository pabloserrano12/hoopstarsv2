'use strict';
// Seguir a quien hace pistas y circuitos. De cada creador se enseña una clave que no dice quién es; el resto se queda aquí.
const crypto = require('crypto'), MAX = 200;
const keyOf = (own) => crypto.createHash('sha256').update('creador|' + own).digest('hex').slice(0, 14);

function createFollow({ store, allow, need, identify }) {
  const mineKey = (id) => 'follow:me:' + id, fansKey = (ck) => 'follow:of:' + ck, mine = (who) => [...new Set([who.id, who.dev].filter(Boolean))];
  // A quién sigue: lo de su cuenta y lo de este aparato.
  async function list(who) { const all = await Promise.all(mine(who).map((id) => store.hgetall(mineKey(id)))); return new Set(all.flatMap((o) => Object.keys(o))); }
  const fans = async (ck) => Object.keys(await store.hgetall(fansKey(ck))).length;
  const routes = {
    'POST follow': async (ctx) => {
      const who = identify(ctx), ck = String(ctx.body.ck || ''), on = !!ctx.body.on; need(/^[0-9a-f]{14}$/.test(ck), 400, 'Ese creador no existe.'); need(!mine(who).some((id) => keyOf(id) === ck), 400, 'No puedes seguirte.');
      need(allow('follow:' + who.id, 60, 3600), 429, 'Demasiados cambios seguidos. Espera un poco.');
      if (on) { const had = await list(who); need(had.has(ck) || had.size < MAX, 409, 'Ya sigues a ' + MAX + ' creadores.'); if (!had.has(ck)) { await store.hincr(mineKey(who.id), ck, 1); await store.hincr(fansKey(ck), who.id, 1); } }
      else for (const id of mine(who)) { await store.hdel(mineKey(id), ck); await store.hdel(fansKey(ck), id); }
      return { fol: on, fans: await fans(ck) };
    },
  };
  return { routes, list, fans, keyOf };
}
module.exports = { createFollow };
