'use strict';
// Apuestas de monedas del juego entre quienes ya están eliminados de un torneo de grupo. Uno ofrece «300 monedas a que gana Benito»
// y el primero que acepta apuesta lo mismo a que no. Las monedas están en el aparato de cada uno: aquí se lleva la cuenta y se avisa.
const MIN = 10, MAX = 5000, OPEN = 3;

function createBets({ changed, matchOf }) {
  let next = 1;
  const members = (t, entry) => (t.mode === 2 ? t.teams[entry] || [] : [entry]);
  const winnersOf = (s) => (s.w == null ? null : s.race ? s.order.slice(0, s.q) : s.team ? s.through : [s.w]);
  // Los que siguen vivos y, de ellos, por quién se puede apostar ahora: [{ on, k, slot }]. k: 'win' gana su partido, 'pass' pasa la ronda, 'race' gana la carrera.
  function field(t) {
    const alive = new Set(), on = [], slots = t.rounds[t.rounds.length - 1] || [];
    for (const s of slots) {
      const done = winnersOf(s); if (done) { done.forEach((id) => alive.add(id)); continue; }
      let ids = s.ids || [s.a, s.b].filter((id) => id != null);
      if (s.race && s.mid) { const m = matchOf(s.mid); if (m && !m.ended && m.g.ko) ids = ids.filter((id) => members(t, id).some((q) => { const i = m.conns.findIndex((c) => c && c.id === q); return i >= 0 && !m.g.cars[i].gone; })); }
      ids.forEach((id) => alive.add(id)); if (!s.ids && s.b == null) continue; // descansa: no hay partido por el que apostar
      const k = s.race ? (s.q === 1 ? 'race' : 'pass') : s.team ? 'pass' : 'win'; if (ids.length > 1) for (const id of ids) on.push({ on: id, k, slot: s });
    }
    return { alive, on };
  }
  const running = (p) => p.t && p.t.status === 'running' && p.t.fmt === 'elim';
  function out(p, f) { const inside = new Set(); for (const id of f.alive) for (const q of members(p.t, id)) inside.add(q); return [...p.members.keys()].filter((id) => !inside.has(id)); }
  const tell = (p, id, msg) => { const c = p.members.get(id); if (c) c.send(msg); };
  // Cada uno que puso monedas recibe un solo final: gana el doble, pierde o se le devuelven.
  function close(p, b, r) { // r: 'by', 'to' o 'void'
    if (b.st === 'end') return; const was = b.st; b.st = 'end'; b.r = r;
    for (const [id, side] of was === 'on' ? [[b.by, 'by'], [b.to, 'to']] : [[b.by, 'by']]) tell(p, id, { t: 'bet_end', id: b.id, amt: b.amt, n: b.onN, r: r === 'void' ? 'void' : r === side ? 'won' : 'lost' });
    changed(p);
  }
  function settle(p) { // al acabar cada partido
    const t = p.t; if (!t || !t.bets) return; const all = new Set(t.rounds.flat());
    for (const b of t.bets) { if (b.st === 'end') continue; const done = winnersOf(b.slot); if (done) close(p, b, b.st === 'open' ? 'void' : done.includes(b.on) ? 'by' : 'to'); else if (!all.has(b.slot)) close(p, b, 'void'); }
  }
  const voidAll = (p) => { if (p.t && p.t.bets) for (const b of p.t.bets) close(p, b, 'void'); };
  function offer(p, c, on, amt) {
    if (!running(p)) return 'Ahora no se puede apostar.'; const f = field(p.t), x = f.on.find((q) => q.on === on); amt = Math.floor(Number(amt));
    if (!out(p, f).includes(c.id)) return 'Solo apuestan los que ya están eliminados.'; if (!x) return 'Ya no se puede apostar por esa persona.'; if (!(amt >= MIN && amt <= MAX)) return 'Apuesta entre ' + MIN + ' y ' + MAX + ' monedas.';
    const l = p.t.bets = p.t.bets || []; if (l.filter((b) => b.st !== 'end' && b.by === c.id).length >= OPEN) return 'Ya tienes ' + OPEN + ' apuestas en marcha.';
    const b = { id: next++, by: c.id, byN: c.name, to: 0, toN: '', on, onN: p.t.names[on], k: x.k, slot: x.slot, amt, st: 'open', r: '' }; l.push(b); c.send({ t: 'bet_on', id: b.id, amt, open: 1 });
    for (const id of out(p, f)) if (id !== c.id) tell(p, id, { t: 'bet_new', id: b.id, by: b.byN, amt, n: b.onN, k: b.k }); changed(p); return '';
  }
  function take(p, c, id) {
    const b = p.t && p.t.bets && p.t.bets.find((q) => q.id === id); if (!b || b.st !== 'open') return 'Esa apuesta ya no está.'; if (b.by === c.id) return 'Esa apuesta es tuya.';
    if (!running(p) || !out(p, field(p.t)).includes(c.id)) return 'Solo apuestan los que ya están eliminados.';
    b.st = 'on'; b.to = c.id; b.toN = c.name; c.send({ t: 'bet_on', id, amt: b.amt, n: b.byN }); tell(p, b.by, { t: 'bet_taken', id, n: c.name, amt: b.amt }); changed(p); return '';
  }
  function drop(p, c, id) { const b = p.t && p.t.bets && p.t.bets.find((q) => q.id === id && q.by === c.id && q.st === 'open'); if (b) close(p, b, 'void'); }
  // Quien se va retira lo que nadie había aceptado y pierde lo que sí: si no, bastaría con salirse al ir perdiendo.
  function leave(p, c) { if (p.t && p.t.bets) for (const b of p.t.bets) { if (b.st === 'open' && b.by === c.id) close(p, b, 'void'); else if (b.st === 'on' && (b.by === c.id || b.to === c.id)) close(p, b, b.by === c.id ? 'to' : 'by'); } }
  function state(p) {
    const t = p.t; if (!t || (!t.bets && !running(p))) return null; const f = running(p) ? field(t) : { alive: new Set(), on: [] }, can = running(p) ? out(p, f) : []; if (!can.length && !t.bets) return null;
    return { can, on: f.on.map((x) => ({ on: x.on, n: t.names[x.on], k: x.k })), l: (t.bets || []).slice(-12).map((b) => ({ id: b.id, by: b.by, byN: b.byN, to: b.to, toN: b.toN, n: b.onN, k: b.k, amt: b.amt, st: b.st, r: b.r })) };
  }
  return { offer, take, drop, leave, settle, voidAll, state };
}
module.exports = { createBets, MIN, MAX };
