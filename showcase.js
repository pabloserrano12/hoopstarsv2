'use strict';
// Vitrina: lo que cada cuenta enseña a los demás (números, trofeos y récords). Los clips elegidos los guarda clips.js.
const Cars = require('./public/cars.js');
const STATS = ['matches', 'wins', 'threes', 'dunks', 'blocks'];
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));

// Nunca se guarda lo que llega tal cual: solo números con nombres conocidos.
function clean(v) {
  v = v && typeof v === 'object' ? v : {}; const out = { lv: int(v.lv, 999), st: {}, tr: {}, laps: {}, wall: int(v.wall, 99999) }, sub = (k) => (v[k] && typeof v[k] === 'object' ? v[k] : {});
  for (const k of STATS) out.st[k] = int(sub('st')[k], 1e7);
  for (const k of Object.keys(sub('tr')).slice(0, 20)) if (/^[a-z]{2,10}$/.test(k)) { const n = int(v.tr[k], 1e7); if (n) out.tr[k] = n; }
  for (const k of Cars.MAP_IDS) { const t = Number(sub('laps')[k]); if (t > 5 && t < 999) out.laps[k] = Math.round(t * 1000) / 1000; }
  return out;
}
function createShowcase({ store, allow, need, pins, wins, rating }) {
  const key = (u) => 'show:' + u;
  async function load(u) { const [show, clips, champ, rank] = await Promise.all([store.get(key(u)), pins(u), wins(u), rating ? rating(u) : 0]), out = clean(show); if (champ) out.tr.clip = champ; else delete out.tr.clip; return Object.assign(out, { clips, rank: int(rank, 9999) }); }
  const routes = {
    'POST show-save': async ({ user, body }) => { need(user, 401, 'Entra con tu cuenta.'); need(allow('show:' + user.username, 60, 3600), 429, 'Demasiadas peticiones. Espera un poco.'); await store.set(key(user.username), clean(body)); return { ok: true }; },
    'POST show-mine': async ({ user }) => { need(user, 401, 'Entra con tu cuenta.'); return load(user.username); },
  };
  return { routes, load };
}
module.exports = { createShowcase, clean };
