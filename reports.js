'use strict';
// Denuncias: alguien cuenta qué ha hecho mal otra persona y el motivo le llega al dueño, en su panel. No castiga a nadie por sí sola.
const crypto = require('crypto'), { isTester } = require('./visits.js');
const KEY = 'reports:all', MAX_ALL = 2000, KINDS = ['insultos', 'trampas', 'nombre', 'perder', 'otro'];
const clean = (v, max) => String(v == null ? '' : v).replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max);

function createReports({ store, allow, need, isOwner }) {
  // A quién se denuncia lo dice el servidor (nombre y cuenta), no el navegador. who: { id, user, name, ip }
  async function add(who, target, b) {
    const kind = KINDS.includes(b.kind) ? b.kind : '', text = clean(b.text, 300);
    need(target && target.name, 404, 'Esa persona ya no está.'); need(kind, 400, 'Elige un motivo.'); need(kind !== 'otro' || text.length > 3, 400, 'Cuenta qué ha pasado.'); need(!who.user || who.user !== target.user, 400, 'No puedes denunciarte.');
    need(allow('report:' + who.id, 6, 3600) && allow('reportip:' + (who.ip || who.id), 20, 3600), 429, 'Has enviado muchas denuncias seguidas. Prueba más tarde.');
    const all = await store.hvals(KEY); need(all.length < MAX_ALL, 409, 'Ahora mismo no caben más denuncias. Prueba otro día.');
    const at = Date.now(), id = at.toString(36) + crypto.randomBytes(3).toString('hex');
    await store.hset(KEY, id, { id, n: clean(target.name, 24), u: target.user || '', k: kind, t: text, by: clean(who.name, 14) || 'Jugador', bu: who.user || '', where: clean(b.where, 40), at }); return { ok: true };
  }
  const routes = {
    // El dueño las marca como vistas; siguen guardadas.
    'POST report-done': async (ctx) => {
      need(ctx.user && await isOwner(ctx.user), 403, 'Solo puede hacerlo el dueño del juego.'); const id = clean(ctx.body.id, 40), r = await store.hread(KEY, id); need(r, 404, 'Esa denuncia ya no está.');
      r.done = r.done ? 0 : 1; await store.hset(KEY, id, r); return { done: r.done };
    },
  };
  async function report() {
    const all = (await store.hvals(KEY)).filter((r) => !isTester(r.by, r.bu)).sort((a, b) => !!a.done - !!b.done || b.at - a.at), times = {}, key = (r) => r.u || r.n.toLowerCase();
    for (const r of all) times[key(r)] = (times[key(r)] || 0) + 1;
    return { total: all.length, open: all.filter((r) => !r.done).length, list: all.slice(0, 200).map((r) => Object.assign({ times: times[key(r)] }, r)) };
  }
  return { routes, report, add };
}
module.exports = { createReports };
