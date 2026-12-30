'use strict';
// Clanes: gente con cuenta que suma puntos junta cada semana. Con 4 clanes con gente hay guerra: se enfrentan por parejas hasta el domingo.
const crypto = require('crypto');
const Maker = require('./public/maker.js');

const MAX = 20, NEED = 4, CREW = 2, BEST = 5, TTL = 40 * 86400, DAY_MAX = 30, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PRIZE = { win: { box: 2 }, draw: { box: 1 }, lose: { coins: 150 } };
const int = (v, max) => { const n = Math.floor(Number(v)); return n >= 0 && n <= max ? n : 0; };
const crestOf = (c) => ({ s: int(c && c.s, 3), i: int(c && c.i, 9), a: int(c && c.a, 9), b: int(c && c.b, 9) });
const code = (n) => Array.from(crypto.randomBytes(n), (b) => LETTERS[b % LETTERS.length]).join('');

function createClans({ store, allow, need, weekOf }) {
  let cache = null, job = Promise.resolve(); const lastPlay = new Map(), wars = new Map(), points = new Map();
  const turn = (f) => { const r = job.then(f, f); job = r.catch(() => {}); return r; }; // los cambios, de uno en uno
  async function all() { if (cache && cache.exp > Date.now()) return cache.map; const map = new Map((await store.hvals('clans')).map((c) => [c.id, c])); cache = { map, exp: Date.now() + 300000 }; return map; }
  const save = async (c) => { await store.hset('clans', c.id, c); (await all()).set(c.id, c); };
  const ofUser = async (user) => { for (const c of (await all()).values()) if (c.members.some((m) => m.u === user)) return c; return null; };
  const nameOf = async (user) => { const p = await store.get('profile:' + user), n = Maker.cleanName((p && p.name) || user).slice(0, 14); return !n || Maker.rude(n) ? 'Jugador' : n; };
  const sheet = (week, id) => 'clanp:' + week + ':' + id;
  // Puntos de la semana de un clan, por persona. Se guardan en memoria un rato para no leerlos en cada visita.
  async function sums(week, id) { const k = sheet(week, id), hit = points.get(k); if (hit && hit.exp > Date.now()) return hit.by; const by = await store.hgetall(k); if (points.size > 400) points.clear(); points.set(k, { by, exp: Date.now() + 120000 }); return by; }
  const total = (by) => Object.values(by).reduce((s, n) => s + n, 0);
  const strength = (by) => Object.values(by).sort((a, b) => b - a).slice(0, BEST).reduce((s, n) => s + n, 0); // en la guerra cuentan las 5 mejores personas: así el tamaño no decide
  async function add(user, n) {
    const c = await ofUser(user); if (!c) return; const week = weekOf().id, now = await store.hincr(sheet(week, c.id), user, n, TTL), hit = points.get(sheet(week, c.id)); if (hit) hit.by[user] = now;
  }
  // Un punto por partido jugado, en cualquier modo; con freno para que no valga abrir y cerrar.
  async function played(user) { const now = Date.now(); if (now - (lastPlay.get(user) || 0) < 45000 || !allow('clanpt:' + user, DAY_MAX, 86400)) return; if (lastPlay.size > 5000) lastPlay.clear(); lastPlay.set(user, now); await add(user, 1); }
  const won = (user) => add(user, 2);

  const ready = (map) => [...map.values()].filter((c) => c.members.length >= CREW);
  // Las parejas de la semana se deciden la primera vez que hacen falta y ya no cambian. Si sobra uno, la última guerra es a tres.
  async function war(week, make) {
    const hit = wars.get(week); if (hit) return hit; let w = await store.get('clanwar:' + week);
    if (!w && make) {
      const map = await all(), list = ready(map); if (list.length < NEED) return null; const prev = weekOf(new Date(), -1).id;
      const rank = await Promise.all(list.map(async (c) => ({ id: c.id, n: strength(await sums(week, c.id)) + strength(await sums(prev, c.id)), m: c.members.length }))); rank.sort((a, b) => b.n - a.n || b.m - a.m || (a.id < b.id ? -1 : 1));
      const sets = []; for (let i = 0; i < rank.length; i += 2) sets.push(rank.slice(i, i + 2).map((r) => r.id)); if (sets.at(-1).length === 1) { const odd = sets.pop(); sets.at(-1).push(odd[0]); }
      w = { sets, at: Date.now(), who: Object.fromEntries(list.map((c) => [c.id, { n: c.n, c: c.c }])) }; if (!(await store.set('clanwar:' + week, w, { nx: true, ttl: TTL }))) w = await store.get('clanwar:' + week);
    }
    if (w) { if (wars.size > 8) wars.clear(); wars.set(week, w); } return w;
  }
  async function battle(week, id, make) {
    const w = await war(week, make), set = w && w.sets.find((s) => s.includes(id)); if (!set) return null; const map = await all();
    const sides = await Promise.all(set.map(async (x) => { const c = map.get(x) || w.who[x]; return { n: c.n, c: c.c, me: x === id, p: strength(await sums(week, x)) }; })); return sides.sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0));
  }
  const result = (sides) => { const me = sides.find((s) => s.me).p, top = Math.max(...sides.filter((s) => !s.me).map((s) => s.p)); return me > top ? 'win' : me === top ? 'draw' : 'lose'; };
  // Premio de la guerra anterior: para quien puso algún punto en su clan.
  async function prize(user) {
    const week = weekOf(new Date(), -1).id, w = await war(week); if (!w) return null; for (const s of w.sets) for (const id of s) { const mine = (await sums(week, id))[user]; if (!mine) continue; if (await store.hread('clanprize:' + week, user)) return null; const sides = await battle(week, id); return { week, sides, res: result(sides), mine }; } return null;
  }
  async function view(user) {
    const map = await all(), { id: week, daysLeft } = weekOf(), mine = user ? await ofUser(user) : null;
    const rows = (await Promise.all([...map.values()].map(async (c) => ({ id: c.id, n: c.n, c: c.c, m: c.members.length, open: c.open, p: total(await sums(week, c.id)) })))).sort((a, b) => b.p - a.p || b.m - a.m || a.n.localeCompare(b.n));
    const out = { max: MAX, list: rows.slice(0, 40), days: daysLeft, war: { need: NEED, crew: CREW, have: ready(map).length, best: BEST, sides: null } };
    await war(week, true); if (!mine) return out;
    if (user) { const me = mine.members.find((m) => m.u === user), n = await nameOf(user); if (me.n !== n) { me.n = n; await save(mine); } }
    const by = await sums(week, mine.id), boss = mine.boss === user; out.mine = { id: mine.id, n: mine.n, c: mine.c, key: mine.key, open: mine.open, boss, pos: rows.findIndex((r) => r.id === mine.id) + 1, p: total(by), members: mine.members.map((m) => ({ n: m.n, p: by[m.u] || 0, boss: m.u === mine.boss, me: m.u === user, u: boss ? m.u : undefined })).sort((a, b) => b.p - a.p) };
    out.war.sides = await battle(week, mine.id); out.war.wait = !out.war.sides && !!(await war(week)); out.prize = await prize(user); return out;
  }
  async function join(c, user) {
    need(c, 404, 'Ese clan no existe.'); need(!(await ofUser(user)), 409, 'Ya estás en un clan.'); need(c.members.length < MAX, 409, 'Ese clan está lleno.');
    c.members.push({ u: user, n: await nameOf(user), at: Date.now() }); await save(c); return view(user);
  }
  async function leave(user) {
    const c = await ofUser(user); need(c, 404, 'No estás en ningún clan.'); c.members = c.members.filter((m) => m.u !== user);
    if (!c.members.length) { await store.hdel('clans', c.id); (await all()).delete(c.id); return; } if (c.boss === user) c.boss = c.members[0].u; await save(c); // manda quien lleva más tiempo
  }
  const me = (ctx) => { need(ctx.user, 401, 'Para los clanes hace falta una cuenta.'); need(allow('clan:' + ctx.user.username, 60, 600), 429, 'Demasiados cambios seguidos. Espera un poco.'); return ctx.user.username; };
  const boss = async (user) => { const c = await ofUser(user); need(c && c.boss === user, 403, 'Eso solo lo puede hacer quien manda en el clan.'); return c; };
  const naming = (v, map, id) => { const n = Maker.cleanName(v).slice(0, 18); need(n.length >= 3, 400, 'Ponle un nombre de al menos 3 letras.'); need(!Maker.rude(n), 400, 'Ese nombre no se puede usar. Prueba con otro.'); need(![...map.values()].some((c) => c.id !== id && c.n.toLowerCase() === n.toLowerCase()), 409, 'Ya hay un clan con ese nombre.'); return n; };
  const routes = {
    'POST clans': async (ctx) => { need(allow('clans:' + ctx.ip, 200, 600), 429, 'Espera un poco.'); return view(ctx.user ? ctx.user.username : ''); },
    // Lo que ve quien abre un enlace de invitación, tenga cuenta o no.
    'POST clan-peek': async (ctx) => {
      need(allow('clanpeek:' + ctx.ip, 40, 600), 429, 'Espera un poco.'); const key = String(ctx.body.key || '').trim().toUpperCase(), c = [...(await all()).values()].find((x) => x.key === key); need(c, 404, 'Esa invitación ya no vale.');
      const mine = ctx.user && await ofUser(ctx.user.username); return { n: c.n, c: c.c, m: c.members.length, max: MAX, mine: mine ? (mine.id === c.id ? 'same' : 'other') : '' };
    },
    'POST clan-create': (ctx) => { const user = me(ctx); return turn(async () => {
      const map = await all(); need(!(await ofUser(user)), 409, 'Ya estás en un clan.'); need(map.size < 2000, 409, 'No caben más clanes ahora mismo.'); const n = naming(ctx.body.name, map);
      need(allow('clannew:' + user, 4, 86400), 429, 'Has creado demasiados clanes hoy.'); let id = code(6), key = code(6); while (map.has(id)) id = code(6); while ([...map.values()].some((c) => c.key === key)) key = code(6);
      await save({ id, key, n, c: crestOf(ctx.body.crest), open: ctx.body.open !== false, boss: user, at: Date.now(), members: [{ u: user, n: await nameOf(user), at: Date.now() }] }); return view(user);
    }); },
    'POST clan-join': (ctx) => { const user = me(ctx); return turn(async () => {
      const map = await all(), key = String(ctx.body.key || '').trim().toUpperCase(); if (key) return join([...map.values()].find((c) => c.key === key), user); const c = map.get(String(ctx.body.id || '')); need(!c || c.open, 403, 'En ese clan solo se entra con su código.'); return join(c, user);
    }); },
    'POST clan-leave': (ctx) => { const user = me(ctx); return turn(async () => { await leave(user); return view(user); }); },
    'POST clan-kick': (ctx) => { const user = me(ctx); return turn(async () => { const c = await boss(user), who = String(ctx.body.user || ''); need(who !== user && c.members.some((m) => m.u === who), 404, 'Esa persona no está en el clan.'); await leave(who); return view(user); }); },
    'POST clan-edit': (ctx) => { const user = me(ctx); return turn(async () => { const c = await boss(user), n = naming(ctx.body.name, await all(), c.id); Object.assign(c, { n, c: crestOf(ctx.body.crest), open: ctx.body.open !== false }); await save(c); return view(user); }); },
    'POST clan-prize': (ctx) => { const user = me(ctx); return turn(async () => { const p = await prize(user); need(p, 404, 'Ese premio ya está recogido.'); await store.hset('clanprize:' + p.week, user, 1); return Object.assign({ res: p.res }, PRIZE[p.res]); }); },
  };
  return { routes, played, won };
}
module.exports = { createClans };
