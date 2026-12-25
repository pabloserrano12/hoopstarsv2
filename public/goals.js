/* Logros y modo carrera: solo lógica (sin DOM), para poder probarla en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Goals = factory();
})(this, function () {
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
  // boost multiplica los atributos del rival: los jefes corren, saltan y tiran mejor de lo que permite un jugador normal.
  const r = (name, team, char, diff, boost, coins, extra) => Object.assign({ name, team, char, diff, boost, coins }, extra);
  const CAREER = [
    r('Novato Nico', 1, 0, 1, 0.92, 80),
    r('Lola Bote', 2, 1, 1, 1, 100),
    r('El Vecino', 3, 2, 2, 0.95, 120),
    r('Triples Tomás', 4, 3, 2, 1, 150),
    r('LA TORRE', 5, 2, 3, 1.03, 600, { boss: true }),
    r('Rayo Vera', 6, 1, 3, 1.02, 250),
    r('Don Tapón', 7, 2, 3, 1.06, 300),
    r('La Pantera', 2, 3, 4, 1.05, 350),
    r('Capitán Hielo', 4, 0, 4, 1.09, 400),
    r('EL REY', 0, 3, 5, 1.12, 2000, { boss: true, title: 'career' }),
  ];

  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  function normalize(v, seed) {
    const fresh = !v || typeof v !== 'object';
    v = fresh ? {} : v;
    const stats = v.stats && typeof v.stats === 'object' ? v.stats : {};
    const out = { stats: {}, done: [], career: Math.min(CAREER.length, int(v.career)) };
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
      if (match.sport !== 'football' && !int(s.dunked)) t.clean++;
      if (match.hard) t.hard++;
      if (match.online) t.online++;
    }
    const fresh = ACHIEVEMENTS.filter((x) => !progress.done.includes(x.id) && t[x.stat] >= x.goal);
    for (const x of fresh) progress.done.push(x.id);
    return fresh;
  }
  // Solo avanza al ganar el rival que toca. Devuelve el rival superado o null.
  function beat(progress, stage) {
    if (stage !== progress.career || !CAREER[stage]) return null;
    progress.career++;
    return CAREER[stage];
  }

  return { ACHIEVEMENTS, CAREER, normalize, applyMatch, beat };
});
