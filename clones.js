'use strict';
// Liga de Copias en el servidor: guarda la copia de cada jugador, reparte rivales y apunta resultados.
// El partido se juega en el navegador, así que aquí se comprueba lo que se puede: que se pidió antes, que ha
// durado lo que tiene que durar y que el marcador es posible.
const crypto = require('crypto');
const League = require('./public/league.js');
const Sim = require('./public/sim.js');

const KEY = 'league:clones', TICKET_TTL = 86400, LOG_TTL = 30 * 86400, MATCH_MIN = 40000, FREE_CANCEL = 15000;

// Quién es: la cuenta o, sin ella, este dispositivo.
function createIdentity(need) {
  return ({ user, device }) => {
    const dev = /^[a-z0-9]{16,40}$/i.test(device || '') ? 'd:' + crypto.createHash('sha256').update(device).digest('hex').slice(0, 24) : '';
    need(user || dev, 401, 'No se puede identificar este dispositivo.');
    return { id: user ? 'u:' + user.username : dev, dev };
  };
}

function createLeague({ store, allow, need, weekOf, minMatch = MATCH_MIN, beat = async () => null }) {
  let cache = null;
  async function all() {
    if (!cache || cache.exp < Date.now()) cache = { exp: Date.now() + 15000, map: new Map((await store.hvals(KEY)).map((c) => [c.id, c])) };
    return cache.map;
  }
  const save = async (c) => { await store.hset(KEY, c.id, c); (await all()).set(c.id, c); };
  const get = async (id) => (id.startsWith('h:') ? League.HOUSE.find((x) => x.id === id) || null : store.hread(KEY, id));
  const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Jugador';

  // Pasa de semana: guarda en qué división acabó la anterior para el premio.
  function turnWeek(c) {
    const week = weekOf().id;
    if (c.wk && c.wk.id === week) return c;
    if (c.wk && c.wk.id === weekOf(new Date(), -1).id && c.wk.m >= 3) c.prize = { week: c.wk.id, div: League.divisionOf(c.r) };
    c.wk = { id: week, m: 0, w: 0 };
    return c;
  }
  // Lo que otro jugador puede ver de una copia.
  const card = (c) => ({ id: c.id, name: c.name, r: c.r, house: !!c.house, look: c.look, char: c.char, team: c.team, build: c.build, custom: !!c.custom, animations: c.animations, style: c.style, w: c.w || 0, l: c.l || 0 });
  const pushLog = (id, entry) => store.push('league:log:' + id, entry, 15, LOG_TTL);

  async function settle(me, ticket, sc, gaveUp) {
    const rival = await get(ticket.to), rr = rival ? rival.r : ticket.rr, win = sc[0] > sc[1], delta = League.change(me.r, rr, win, sc[0] - sc[1]);
    const before = me.r; me.r = League.bound(me.r + delta);
    turnWeek(me); me.wk.m++; if (win) me.wk.w++; me[win ? 'w' : 'l'] = (me[win ? 'w' : 'l'] || 0) + 1; me.top = Math.max(me.top || 0, me.r); me.at = Date.now();
    await save(me);
    if (rival && !rival.house && !gaveUp) { // la copia también gana o pierde, pero la mitad
      const d = Math.round(League.change(rr, before, !win, 0) / 2);
      turnWeek(rival); rival.r = League.bound(rival.r + d); rival[win ? 'dl' : 'dw'] = (rival[win ? 'dl' : 'dw'] || 0) + 1;
      await save(rival);
      await pushLog(rival.id, { n: me.name, id: me.id, sc: [sc[1], sc[0]], win: !win, d, at: Date.now() });
    }
    const prize = win && !gaveUp ? await beat(me.id, ticket.to, rival && !rival.house ? { name: rival.name, char: rival.char, team: rival.team, customBuild: rival.custom, build: rival.build, animations: rival.animations, customization: rival.look } : null) : null;
    return { card: prize || undefined, win, delta: me.r - before, r: me.r, up: League.divisionOf(me.r) - League.divisionOf(before) };
  }

  // Al crear cuenta se conserva lo jugado sin ella.
  const whoIs = createIdentity(need);
  async function mine(ctx, body) {
    const { id, dev } = whoIs(ctx);
    let me = await store.hread(KEY, id);
    if (!me && id !== dev && dev) {
      const old = await store.hread(KEY, dev);
      if (old) { me = Object.assign(old, { id }); await store.hdel(KEY, dev); (await all()).delete(dev); }
    }
    if (!me) {
      need(allow('clone:' + ctx.ip, 20, 3600), 429, 'Demasiados jugadores nuevos desde aquí. Prueba más tarde.');
      me = { id, r: League.START, w: 0, l: 0, dw: 0, dl: 0, top: League.START, wk: null };
    }
    turnWeek(me);
    if (body && body.look) {
      const p = Sim.normalizePlayer(body.look);
      Object.assign(me, { name: cleanName(p.name), char: p.char, team: p.team, custom: p.buildMode === 'custom', build: p.build, animations: p.animations, look: p.customization, style: League.normalizeStyle(body.style), at: Date.now() });
      if (!ctx.user && /^claude$/i.test(me.name)) me.hidden = true; else delete me.hidden; // las pruebas no salen en la tabla
    }
    need(me.look, 400, 'Falta tu jugador.');
    return me;
  }

  return {
    // Entrar en la liga: actualiza tu copia y devuelve todo lo que enseña la pantalla.
    'POST league': async (ctx) => {
      const me = await mine(ctx, ctx.body); await save(me);
      const people = [...(await all()).values()].filter((c) => c.look && !c.hidden), field = people.concat(League.HOUSE).sort((a, b) => b.r - a.r);
      const pos = field.findIndex((c) => c.id === me.id) + 1;
      return {
        me: Object.assign(card(me), { pos, of: field.length, dw: me.dw || 0, dl: me.dl || 0, top: me.top, wk: me.wk }), daysLeft: weekOf().daysLeft, people: people.length, prize: me.prize ? { div: me.prize.div, coins: League.DIVISIONS[me.prize.div].coins } : null,
        rivals: League.pickRivals(me, field).map(card), log: await store.list('league:log:' + me.id, 10),
        table: field.slice(0, 25).map((c, i) => ({ pos: i + 1, id: c.id, name: c.name, r: c.r, house: !!c.house })),
      };
    },
    'POST league-start': async (ctx) => {
      const me = await mine(ctx), to = String(ctx.body.to || '');
      need(to !== me.id, 400, 'No puedes retarte a ti.');
      const rival = await get(to); need(rival && rival.look, 404, 'Esa copia ya no está.');
      need(allow('league:' + me.id, 40, 3600), 429, 'Has jugado muchísimo. Descansa un poco y vuelve.');
      const old = await store.get('league:ticket:' + me.id);
      let lost = 0;
      // Dejar un partido a medias cuenta como derrota: si no, bastaría con salirse al ir perdiendo.
      if (old && Date.now() - old.at > FREE_CANCEL) lost = (await settle(me, old, [0, 1], true)).delta;
      const ticket = { id: crypto.randomBytes(8).toString('hex'), to, rr: rival.r, at: Date.now() };
      await store.set('league:ticket:' + me.id, ticket, { ttl: TICKET_TTL });
      return { ticket: ticket.id, rival: card(rival), win: League.change(me.r, rival.r, true, 0), lose: League.change(me.r, rival.r, false, 0), lost };
    },
    'POST league-end': async (ctx) => {
      const me = await mine(ctx), t = await store.get('league:ticket:' + me.id), sc = ctx.body.sc;
      need(t && t.id === ctx.body.ticket, 409, 'Este partido ya estaba apuntado.');
      need(Array.isArray(sc) && sc.length === 2 && sc.every((n) => Number.isInteger(n) && n >= 0 && n <= 120) && sc[0] !== sc[1], 400, 'Marcador imposible.');
      need(Date.now() - t.at >= minMatch, 400, 'El partido ha durado demasiado poco.');
      await store.del('league:ticket:' + me.id);
      return settle(me, t, sc, false);
    },
    'POST league-prize': async (ctx) => {
      const me = await mine(ctx); need(me.prize, 409, 'No tienes ningún premio pendiente.');
      const div = me.prize.div; delete me.prize; await save(me);
      return { div, coins: League.DIVISIONS[div].coins };
    },
  };
}
module.exports = { createLeague, createIdentity };
