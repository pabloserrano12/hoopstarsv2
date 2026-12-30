'use strict';
// Clips que se mandan los amigos: el buzón de cada cuenta guarda las fichas; la jugada va aparte y caduca al mes.
// Los tuyos: una copia en tu cuenta, sin caducidad, para tenerlos en cualquier aparato.
// El clip de la semana: uno por cuenta, un voto por cuenta y clip, y el lunes el más votado sale en la portada.
const crypto = require('crypto');
const Maker = require('./public/maker.js');
const SPORTS = ['basketball', 'football', 'volley', 'turbo', 'race'], TTL = 30 * 86400, BOX = 20, MAX_DATA = 260000, CLOUD = 30, WEEK_TTL = 21 * 86400, SHOWN = 60;

function createClips({ store, allow, need, friends, notify, weekOf, isOwner }) {
  const boxKey = (u) => 'clips:' + u, dataKey = (id) => 'clip:' + id, okId = (id) => typeof id === 'string' && /^[a-f0-9]{20}$/.test(id);
  const who = (user) => { need(user, 401, 'Entra con tu cuenta para compartir clips.'); return user.username; };
  // Lo que hay en el buzón, de nuevo a viejo. De paso se tira lo caducado.
  async function box(u) {
    const all = (await store.hvals(boxKey(u))).filter((c) => c && okId(c.id)).sort((a, b) => b.at - a.at), old = all.filter((c, i) => i >= BOX || Date.now() - c.at > TTL * 1000);
    for (const c of old) await drop(u, c.id); return all.filter((c) => !old.includes(c));
  }
  const drop = async (u, id) => { await store.hdel(boxKey(u), id); await store.del(dataKey(id)); };
  const mine = async (u, id) => { const c = okId(id) ? await store.hread(boxKey(u), id) : null; need(c, 404, 'Ese clip ya no existe.'); return c; };
  const text = (v, n) => String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n), num = (v, a, b, or) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : or; };
  function checkData(body) {
    const data = body.data; need(typeof data === 'string' && data.length > 40 && /^[A-Za-z0-9+/]+={0,2}$/.test(data) && SPORTS.includes(body.sport), 400, 'El clip está estropeado.');
    need(data.length <= MAX_DATA, 413, 'Este clip pesa demasiado. Recórtalo y prueba otra vez.'); return data;
  }
  function facts(body, me) {
    const name = text(body.name, 24), by = text(body.by, 14);
    return { name: !name || Maker.rude(name) ? 'Mi jugada' : name, sport: body.sport, dur: Math.max(1, Math.min(12, Math.round(Number(body.dur) * 10) / 10 || 1)), speed: ['n', 's', 'm'].includes(body.speed) ? body.speed : 'n', cam: body.cam === 'close' ? 'close' : 'wide', key: Math.max(0, Math.min(12, Number(body.key) || 0)), by: !by || Maker.rude(by) ? me : by };
  }

  // ---- los míos, en la cuenta
  const cloudKey = (u) => 'mycl:' + u, cloudData = (u, id) => 'myclip:' + u + ':' + id, okMine = (id) => typeof id === 'string' && /^[a-z0-9]{6,24}$/.test(id);

  // ---- el clip de la semana. Los cambios van de uno en uno para que dos votos a la vez no se pisen.
  const weekKey = (w) => 'cw:' + w, votesKey = (w) => 'cwm:' + w, weekData = (id) => 'cwd:' + id; let job = Promise.resolve(), cache = null, crowned = null;
  const turn = (f) => { const r = job.then(f, f); job = r.catch(() => {}); return r; };
  async function entries(w) { if (cache && cache.w === w && cache.exp > Date.now()) return cache.rows; const rows = new Map((await store.hvals(weekKey(w))).filter((c) => c && okId(c.id)).map((c) => [c.id, c])); cache = { w, rows, exp: Date.now() + 60000 }; return rows; }
  // El ganador de la semana pasada se decide una vez y se guarda para siempre, con su jugada.
  async function winner() {
    const w = weekOf(new Date(), -1).id; if (crowned && crowned.w === w) return crowned.c;
    let c = await store.hread('cw:winners', w);
    if (!c) {
      c = (await store.hvals(weekKey(w))).filter((q) => q && okId(q.id) && !q.test && q.votes > 0).sort((a, b) => b.votes - a.votes || a.at - b.at)[0] || null;
      if (c) { const data = await store.get(weekData(c.id)); if (data) { await store.set(weekData(c.id), data); await store.hset('cw:winners', w, c); } else c = null; }
      const old = weekOf(new Date(), -4).id; await store.del(weekKey(old)); await store.del(votesKey(old));
    }
    if (c && c.out) c = null; crowned = { w, c }; return c;
  }
  const seen = (c, me) => ({ id: c.id, name: c.name, by: c.by, sport: c.sport, dur: c.dur, speed: c.speed, cam: c.cam, key: c.key, at: c.at, votes: c.votes || 0, mine: c.from === me && me ? 1 : 0 });
  const ballots = async (w, me) => { const v = me ? await store.hread(votesKey(w), me) : null; return v && Array.isArray(v.ids) ? v.ids : []; };
  async function fromWeek(id) { const rows = await entries(weekOf().id); const c = okId(id) ? rows.get(id) : null; need(c, 404, 'Ese clip ya no existe.'); return c; }

  // ---- los elegidos para la vitrina (hasta 3): copias que puede ver cualquiera
  const PINS = 3, pinKey = (u) => 'pins:' + u, pinRows = async (u) => (await store.hvals(pinKey(u))).filter((c) => c && okId(c.id)).sort((a, b) => a.at - b.at), pins = async (u) => (await pinRows(u)).map((c) => ({ id: c.id, name: c.name, by: c.by, sport: c.sport, dur: c.dur, speed: c.speed, cam: c.cam, key: c.key }));
  const wins = async (u) => { await winner(); return (await store.hvals('cw:winners')).filter((c) => c && c.from === u && !c.out).length; };

  const routes = {
    'POST clip-pin': ({ user, body }) => turn(async () => {
      const me = who(user), data = checkData(body); need(allow('clippin:' + me, 20, 3600), 429, 'Has cambiado muchos clips seguidos. Espera un rato.'); need((await pinRows(me)).length < PINS, 409, 'En la vitrina caben ' + PINS + ' clips. Quita uno antes.');
      const c = Object.assign({ id: crypto.randomBytes(10).toString('hex') }, facts(body, 'Jugador'), { at: Date.now() }); await store.set(weekData(c.id), data); await store.hset(pinKey(me), c.id, c); return { clips: await pins(me) };
    }),
    'POST clip-unpin': ({ user, body }) => turn(async () => { const me = who(user); need(okId(body.id) && await store.hread(pinKey(me), body.id), 404, 'Ese clip ya no existe.'); await store.hdel(pinKey(me), body.id); await store.del(weekData(body.id)); return { clips: await pins(me) }; }),
    'POST clip-mine': async ({ user }) => ({ list: (await store.hvals(cloudKey(who(user)))).filter((c) => c && okMine(c.id)).sort((a, b) => b.at - a.at), max: CLOUD }),
    'POST clip-put': async ({ user, body }) => {
      const me = who(user); need(okMine(body.id), 400, 'El clip está estropeado.'); need(allow('clipput:' + me, 150, 3600), 429, 'Has guardado muchos clips seguidos. Espera un rato.');
      const old = await store.hread(cloudKey(me), body.id), data = body.data ? checkData(body) : null; need(old || data, 404, 'Ese clip ya no existe.');
      if (!old) need((await store.hvals(cloudKey(me))).length < CLOUD, 409, 'No caben más clips en tu cuenta. Borra alguno.');
      const f = facts(Object.assign({}, old, body), me), c = { id: body.id, at: old ? old.at : num(body.at, 1.6e12, Date.now(), Date.now()), sport: old ? old.sport : f.sport, dur: old ? old.dur : f.dur, name: f.name, in: num(body.in, 0, 12, 0), out: num(body.out, 0, 12, f.dur), key: f.key, speed: f.speed, cam: f.cam };
      if (data) await store.set(cloudData(me, c.id), data); await store.hset(cloudKey(me), c.id, c); return { ok: true };
    },
    'POST clip-load': async ({ user, body }) => { const me = who(user), data = okMine(body.id) ? await store.get(cloudData(me, body.id)) : null; need(data, 404, 'Ese clip ya no existe.'); return { data }; },
    'POST clip-rm': async ({ user, body }) => { const me = who(user); need(okMine(body.id), 404, 'Ese clip ya no existe.'); await store.hdel(cloudKey(me), body.id); await store.del(cloudData(me, body.id)); return { ok: true }; },

    'POST clip-week': async ({ user }) => {
      const me = user ? user.username : '', w = weekOf(), rows = [...(await entries(w.id)).values()].filter((c) => !c.test || c.from === me).sort((a, b) => (b.votes || 0) - (a.votes || 0) || b.at - a.at), top = rows.slice(0, SHOWN), own = rows.find((c) => c.from === me && me); if (own && !top.includes(own)) top.push(own);
      const best = await winner(); return { days: w.daysLeft, list: top.map((c) => seen(c, me)), total: rows.length, voted: await ballots(w.id, me), winner: best ? seen(best, me) : null, boss: me && (await isOwner(me)) ? 1 : 0 };
    },
    'POST clip-weekget': async ({ body }) => { const data = okId(body.id) ? await store.get(weekData(body.id)) : null; need(data, 404, 'Ese clip ya no existe.'); return { data }; },
    'POST clip-enter': ({ user, body, ip }) => turn(async () => {
      const me = who(user), data = checkData(body), w = weekOf().id; need(allow('clipin:' + me, 10, 3600) && allow('clipinip:' + ip, 20, 3600), 429, 'Has presentado muchos clips seguidos. Espera un rato.');
      const rows = await entries(w); need(![...rows.values()].some((c) => c.from === me), 409, 'Ya has presentado un clip esta semana. Retíralo si quieres cambiarlo.'); need(rows.size < 2000, 409, 'Esta semana ya no caben más clips.');
      const c = Object.assign(facts(body, 'Jugador'), { id: crypto.randomBytes(10).toString('hex'), from: me, at: Date.now(), votes: 0 }); if (/^claude$/i.test(c.by)) c.test = true; // las pruebas no salen a los demás ni ganan
      await store.set(weekData(c.id), data, { ttl: WEEK_TTL }); await store.hset(weekKey(w), c.id, c); rows.set(c.id, c); return { ok: true, id: c.id };
    }),
    'POST clip-vote': ({ user, body, ip }) => turn(async () => {
      need(user, 401, 'Entra con tu cuenta para votar.'); const me = user.username; need(allow('clipvote:' + me, 60, 600) && allow('clipvoteip:' + ip, 200, 3600), 429, 'Demasiados votos seguidos. Espera un poco.');
      const c = await fromWeek(body.id); need(c.from !== me, 403, 'No puedes votar tu propio clip.'); const w = weekOf().id, had = await ballots(w, me), on = !had.includes(c.id);
      await store.hset(votesKey(w), me, { ids: on ? had.concat(c.id) : had.filter((id) => id !== c.id) }); c.votes = Math.max(0, (c.votes || 0) + (on ? 1 : -1)); await store.hset(weekKey(w), c.id, c); return { on, votes: c.votes };
    }),
    // Retirar: el tuyo o, si eres el dueño del juego, cualquiera que no deba estar.
    'POST clip-leave': ({ user, body }) => turn(async () => {
      const me = who(user), w = weekOf().id, rows = await entries(w), c = okId(body.id) ? rows.get(body.id) : null, last = c ? null : await winner(), old = last && last.id === body.id ? last : null; need(c || old, 404, 'Ese clip ya no existe.'); const boss = await isOwner(me); need(boss || (c && c.from === me), 403, 'Ese clip no es tuyo.');
      if (c) { await store.hdel(weekKey(w), c.id); rows.delete(c.id); } else { await store.hset('cw:winners', weekOf(new Date(), -1).id, Object.assign({}, old, { out: 1 })); crowned = null; }
      await store.del(weekData(body.id)); return { ok: true };
    }),
    'POST clip-send': async ({ user, body }) => {
      const me = who(user), to = String(body.to || '').trim().toLowerCase();
      need((await friends(me)).includes(to), 403, 'Solo puedes mandar clips a tus amigos.');
      const data = checkData(body);
      need(allow('clip:' + me, 40, 3600), 429, 'Has mandado muchos clips seguidos. Espera un rato.');
      const c = Object.assign({ id: crypto.randomBytes(10).toString('hex') }, facts(body, me), { from: me, at: Date.now() });
      await store.set(dataKey(c.id), data, { ttl: TTL }); await store.hset(boxKey(to), c.id, c); await box(to);
      if (notify) notify(to, { t: 'clip_new', from: me, name: c.by });
      return { ok: true };
    },
    'POST clip-box': async ({ user }) => ({ list: await box(who(user)) }),
    'POST clip-get': async ({ user, body }) => { const me = who(user), c = await mine(me, body.id), data = await store.get(dataKey(c.id)); if (!data) await drop(me, c.id); need(data, 404, 'Ese clip ya no existe.'); return { clip: c, data }; },
    'POST clip-drop': async ({ user, body }) => { const me = who(user); await mine(me, body.id); await drop(me, body.id); return { ok: true }; },
  };
  return { routes, pins, wins };
}
module.exports = { createClips, MAX_DATA, BIG: new Set(['POST clip-send', 'POST clip-put', 'POST clip-enter', 'POST clip-pin']) };
