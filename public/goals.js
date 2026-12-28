/* Logros: solo lógica (sin DOM), para poder probarla en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./career.js'), require('./league.js'), require('./bosses.js'), require('./club.js'));
  else root.Goals = factory(root.Career, root.League, root.Bosses, root.Club);
})(this, function (Career, League, Bosses, Club) {
  const STATS = ['wins', 'threes', 'dunks', 'blocks', 'goals', 'clean', 'hard', 'online'];
  const a = (id, name, text, stat, goal, coins, title) => ({ id, name, text, stat, goal, coins, title: title || null });
  const ACHIEVEMENTS = [
    a('first', 'Primera victoria', 'Gana un partido', 'wins', 1, 100),
    a('wins10', 'En racha', 'Gana 10 partidos', 'wins', 10, 300),
    a('wins100', 'Imparable', 'Gana 100 partidos', 'wins', 100, 1500, 'unstoppable'),
    a('threes25', 'Buena muñeca', 'Mete 25 triples', 'threes', 25, 200),
    a('threes100', 'Francotirador', 'Mete 100 triples', 'threes', 100, 800, 'sniper'),
    a('dunks50', 'El Martillo', 'Haz 50 mates', 'dunks', 50, 600, 'hammer'),
    a('blocks50', 'La Muralla', 'Pon 50 tapones', 'blocks', 50, 600, 'wall'),
    a('clean1', 'Aro cerrado', 'Gana sin encajar ningún mate', 'clean', 1, 200),
    a('clean15', 'Cerrojo', 'Gana 15 partidos sin encajar mates', 'clean', 15, 700, 'fortress'),
    a('goals50', 'Pichichi', 'Marca 50 goles en fútbol', 'goals', 50, 500),
    a('hard10', 'Sin miedo', 'Gana 10 partidos en difícil', 'hard', 10, 600),
    a('online10', 'Competidor', 'Gana 10 partidos online', 'online', 10, 600),
  ];
  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  function normalize(v, seed) {
    const fresh = !v || typeof v !== 'object';
    v = fresh ? {} : v;
    const stats = v.stats && typeof v.stats === 'object' ? v.stats : {};
    const out = { stats: {}, done: [], career: Career.normalize(v.career), style: League.normalizeStyle(v.style), tuto: v.tuto ? 1 : 0, intro: v.intro ? 1 : 0, bosses: Bosses.normalize(v.bosses), club: Club.normalize(v.club) };
    for (const k of STATS) out.stats[k] = int(stats[k]);
    if (fresh && seed) out.stats.wins = int(seed.wins);
    if (Array.isArray(v.done)) out.done = v.done.filter((id, i, l) => ACHIEVEMENTS.some((x) => x.id === id) && l.indexOf(id) === i);
    return out;
  }
  // match: {win, sport, stats (lo que hizo tu jugador), hard, online}
  function applyMatch(progress, match) {
    const s = match.stats || {}, t = progress.stats;
    for (const k of ['threes', 'dunks', 'blocks', 'goals']) t[k] += int(s[k]);
    if (match.win) {
      t.wins++;
      if (match.sport !== 'football' && match.sport !== 'race' && !int(s.dunked)) t.clean++;
      if (match.hard) t.hard++;
      if (match.online) t.online++;
    }
    const fresh = ACHIEVEMENTS.filter((x) => !progress.done.includes(x.id) && t[x.stat] >= x.goal);
    for (const x of fresh) progress.done.push(x.id);
    return fresh;
  }
  return { ACHIEVEMENTS, normalize, applyMatch };
});
