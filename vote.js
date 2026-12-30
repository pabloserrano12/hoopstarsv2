'use strict';
// Votación del deporte en un grupo. Primero el deporte; si sale mixto, cuántos y luego cuáles (cada uno vota tantos como se vayan a jugar).
const Sports = require('./public/sports.js');
const MS = { sport: 20000, count: 12000, which: 20000 }, GRACE = 700, SHOW = 2600;

// Ordena las opciones por votos. Los empates se deciden al azar.
function rank(opts, picks, rnd) {
  const n = new Map(opts.map((o) => [o, 0])); for (const list of picks) for (const o of list) n.set(o, n.get(o) + 1);
  return opts.map((o) => ({ o, n: n.get(o), r: rnd() })).sort((a, b) => b.n - a.n || a.r - b.r);
}
// p: grupo · who: ids de los que votan · max: deportes que caben en un mixto · done(lista, mixto)
function createVotes({ free, changed, ms = 0, rnd = Math.random }) {
  const need = (v) => (v.step === 'which' ? v.n : 1), voters = (p, v) => v.who.map((id) => p.members.get(id)).filter((c) => c && free(c));
  function enter(p, step, opts, n) {
    const v = p.vote, t = ms || MS[step]; clearTimeout(v.timer); Object.assign(v, { step, opts, n: n || 1, picks: new Map(), ends: Date.now() + t, closing: false });
    v.timer = setTimeout(() => close(p, v), t); changed(p);
  }
  function start(p, o) {
    if (p.vote) return false;
    p.vote = { who: o.who, max: o.max, kind: o.kind, by: o.by, done: o.done, timer: null }; enter(p, 'sport', o.max > 1 ? [...Sports.IDS, 'mix'] : Sports.IDS.slice()); return true;
  }
  function stop(p) { if (!p.vote) return; clearTimeout(p.vote.timer); p.vote = null; }
  function cast(p, c, step, list) {
    const v = p && p.vote; if (!v || v.step !== step || v.step === 'done' || !v.who.includes(c.id) || !Array.isArray(list)) return;
    const mine = [...new Set(list)].filter((o) => v.opts.includes(o)).slice(0, need(v)); if (mine.length) v.picks.set(c.id, mine); else v.picks.delete(c.id);
    check(p); changed(p);
  }
  // Cuando ya han votado todos no hace falta esperar al reloj. También se mira si alguien se va.
  function check(p) {
    const v = p.vote; if (!v || v.step === 'done' || v.closing) return; const all = voters(p, v); if (!all.length || !all.every((c) => (v.picks.get(c.id) || []).length === need(v))) return;
    v.closing = true; clearTimeout(v.timer); v.timer = setTimeout(() => close(p, v), GRACE);
  }
  function close(p, v) {
    if (p.vote !== v) return; const list = [...v.picks].filter(([id]) => p.members.has(id)).map((x) => x[1]), top = rank(v.opts, list, rnd), none = !list.length;
    const tie = (n) => !none && top[n] && top[n - 1].n === top[n].n;
    if (v.step === 'sport') {
      const win = none ? Sports.any(Sports.IDS) : top[0].o; if (win !== 'mix') return finish(p, [win], tie(1), none);
      return v.max > 2 ? enter(p, 'count', Array.from({ length: v.max - 1 }, (_, i) => i + 2)) : enter(p, 'which', Sports.IDS.slice(), 2);
    }
    if (v.step === 'count') { const n = none ? 2 : top[0].o; return n >= Sports.IDS.length ? finish(p, Sports.IDS.slice(), tie(1), none) : enter(p, 'which', Sports.IDS.slice(), n); }
    finish(p, top.slice(0, v.n).map((x) => x.o), tie(v.n), none);
  }
  function finish(p, out, tie, none) {
    const v = p.vote; Object.assign(v, { step: 'done', out, tie: tie ? 1 : 0, none: none ? 1 : 0, ends: Date.now() + SHOW }); clearTimeout(v.timer);
    v.timer = setTimeout(() => { if (p.vote !== v) return; p.vote = null; try { v.done(out); } catch (e) { console.error('Votación:', e); } changed(p); }, ms ? Math.min(ms, SHOW) : SHOW); changed(p);
  }
  // Lo que ve todo el grupo.
  const state = (p) => { const v = p.vote; return v ? { step: v.step, kind: v.kind, by: v.by, who: v.who, opts: v.opts, n: v.n, left: Math.max(0, v.ends - Date.now()), picks: Object.fromEntries(v.picks), of: voters(p, v).length, out: v.out, tie: v.tie, none: v.none } : null; };
  return { start, stop, cast, check, state };
}
module.exports = { createVotes, rank };
