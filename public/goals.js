/* Progreso del jugador: lo que lleva hecho (para los títulos) y sus aventuras. Solo lógica (sin DOM), para poder probarla en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./career.js'), require('./league.js'), require('./bosses.js'), require('./club.js'), require('./forge.js'));
  else root.Goals = factory(root.Career, root.League, root.Bosses, root.Club, root.Forge);
})(this, function (Career, League, Bosses, Club, Forge) {
  const STATS = ['wins', 'threes', 'dunks', 'blocks', 'goals', 'clean', 'hard', 'online'];
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  function normalize(v, seed) {
    const fresh = !v || typeof v !== 'object';
    v = fresh ? {} : v;
    const stats = v.stats && typeof v.stats === 'object' ? v.stats : {};
    const out = { stats: {}, done: [], career: Career.normalize(v.career), style: League.normalizeStyle(v.style), tuto: v.tuto ? 1 : 0, intro: v.intro ? 1 : 0, bosses: Bosses.normalize(v.bosses), club: Club.normalize(v.club), survival: {}, streak: Math.min(9999, int(v.streak)), topStreak: Math.min(9999, int(v.topStreak)) };
    out.forge = Forge.shelf(v.forge); // habilidades creadas
    const fm = v.form && typeof v.form === 'object' ? v.form : {}; out.form = { h: (Array.isArray(fm.h) ? fm.h : []).filter(Array.isArray).slice(-10).map((q) => [0, 1, 2].map((i) => Math.min(99, int(q[i])))), g: String(fm.g || '').replace(/[^01]/g, '').slice(-10) }; // últimos partidos, para la nota del cromo
    out.oop = v.oop ? 1 : 0; // ya se le puso el superpoder alley-oop a quien llevaba el de serie
    if (v.wrap && typeof v.wrap === 'object') { out.wrap = { y: int(v.wrap.y) }; for (const k of ['m', 'w', 't', 'd', 'b', 'lv', 'own', 'car', 'boss', 'sur', 'st', 'club']) out.wrap[k] = int(v.wrap[k]); } // foto del año para el Wrapped
    for (const k of ['basketball', 'football', 'volley']) out.survival[k] = Math.min(999, int(v.survival && v.survival[k]));
    for (const k of STATS) out.stats[k] = int(stats[k]);
    if (fresh && seed) out.stats.wins = int(seed.wins);
    if (Array.isArray(v.done)) out.done = v.done.filter((id, i, l) => /^[a-z]{2,12}\d{0,4}$/.test(id) && l.indexOf(id) === i).slice(0, 20); // medallas de los antiguos Retos: ya no se ven, pero no se pierden
    return out;
  }
  // match: {win, sport, stats (lo que hizo tu jugador), hard, online}
  function applyMatch(progress, match) {
    const s = match.stats || {}, t = progress.stats;
    for (const k of ['threes', 'dunks', 'blocks', 'goals']) t[k] += int(s[k]);
    if (match.win) {
      t.wins++;
      if ((match.sport || 'basketball') === 'basketball' && !int(s.dunked)) t.clean++;
      if (match.hard) t.hard++;
      if (match.online) t.online++;
    }
  }
  return { normalize, applyMatch };
});
