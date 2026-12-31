'use strict';
// Al publicar una mejora el servidor se reinicia y corta los partidos online. A quien le pille jugando se le pide perdón y se le compensa una vez.
const crypto = require('crypto'), COINS = 1000, KEEP = 14 * 86400, WINDOW = 10 * 60000;
const MSG = 'Lo sentimos: tu juego se ha parado porque se acaba de implementar una mejora. Te hemos dado el partido por ganado y 1000 monedas para la tienda.';

function createSorry({ store, born = Date.now(), now = Date.now }) {
  const key = (gid) => 'sorry:' + gid;
  return {
    COINS, MSG,
    // Solo cuenta un corte justo después de arrancar: más tarde es cosa de la red de esa persona.
    fresh: () => now() - born < WINDOW,
    async owe(gid) { const id = crypto.randomBytes(6).toString('hex'); return await store.set(key(gid), { id, coins: COINS }, { nx: true, ttl: KEEP }) ? { id, coins: COINS } : null; },
    owed: (gid) => store.get(key(gid)),
    async done(gid, id) { const v = await store.get(key(gid)); if (v && v.id === id) await store.del(key(gid)); },
  };
}
module.exports = { createSorry };
