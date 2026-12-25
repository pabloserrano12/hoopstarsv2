/* Hoop Pass, recompensas diarias y misiones: solo lógica (sin DOM), para poder probarla en Node.
   Los objetos de aquí son exclusivos: no están en la tienda, no se compran y el código de desbloqueo no los da. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pass = factory();
})(this, function () {
  const SEASON = { id: 's1', name: 'Invierno', end: '2027-01-31' };
  const LEVELS = 30, LEVEL_XP = 400;
  const SLOTS = { ball: 'Balones', trail: 'Estelas', celebration: 'Celebraciones', pet: 'Mascotas', hat: 'Accesorios', title: 'Títulos', frame: 'Marcos', court: 'Pistas' };
  const item = (slot, id, name) => ({ slot, id, name, key: slot + ':' + id });
  const ITEMS = [
    item('ball', 'snow', 'Bola de nieve'), item('ball', 'lava', 'Balón de lava'), item('ball', 'galaxy', 'Balón galaxia'), item('ball', 'gold', 'Balón de oro'),
    item('trail', 'frost', 'Estela de escarcha'), item('trail', 'fire', 'Estela de fuego'), item('trail', 'rainbow', 'Estela arcoíris'),
    item('celebration', 'croquette', 'La croqueta'), item('celebration', 'angel', 'Ángel de nieve'), item('celebration', 'cash', 'Lluvia de billetes'),
    item('pet', 'penguin', 'Pingüino'), item('pet', 'reindeer', 'Reno'), item('pet', 'dragon', 'Dragón bebé'),
    item('hat', 'elf', 'Gorro de elfo'), item('hat', 'halo', 'Halo'), item('hat', 'crown', 'Corona'),
    item('title', 'triple', 'Rey del triple'), item('title', 'legend', 'Leyenda T1'),
    // Premios de logros, modo carrera y ranking semanal.
    item('title', 'unstoppable', 'Imparable'), item('title', 'sniper', 'Francotirador'), item('title', 'hammer', 'El Martillo'), item('title', 'wall', 'La Muralla'),
    item('title', 'fortress', 'Cerrojo'), item('title', 'career', 'Campeón'), item('title', 'weekly', 'Nº1 de la semana'),
    item('frame', 'ice', 'Marco de hielo'), item('frame', 'gold', 'Marco dorado'),
    item('court', 'aurora', 'Pista aurora boreal'),
    // Solo salen en el cofre del día 7.
    item('ball', 'eight', 'Bola 8'), item('hat', 'antlers', 'Cuernos de reno'), item('title', 'early', 'Madrugador'),
    item('trail', 'hearts', 'Estela de corazones'), item('pet', 'snowman', 'Muñeco de nieve'),
  ];
  const BY_KEY = Object.fromEntries(ITEMS.map((i) => [i.key, i]));
  const CHEST = ['ball:eight', 'hat:antlers', 'title:early', 'trail:hearts', 'pet:snowman'];
  const coins = (n) => ({ coins: n });
  // Nivel 1..30. Los intermedios dan monedas; el resto, algo exclusivo.
  const TRACK = [coins(100), 'ball:snow', coins(150), 'hat:elf', 'trail:frost', 'frame:ice', 'celebration:croquette', coins(200), 'title:triple', 'pet:penguin',
    coins(200), 'ball:lava', coins(250), 'hat:halo', 'trail:fire', coins(250), 'celebration:angel', coins(300), 'ball:galaxy', 'pet:reindeer',
    coins(300), 'frame:gold', 'trail:rainbow', 'hat:crown', 'celebration:cash', coins(500), 'ball:gold', 'title:legend', 'pet:dragon', 'court:aurora'];
  const CALENDAR = [{ coins: 100 }, { xp: 150 }, { coins: 150 }, { xp: 200 }, { coins: 250 }, { xp: 300 }, { chest: true }];
  const MISSIONS = [
    { id: 'play', stat: 'matches', goal: 3, text: 'Juega 3 partidos' },
    { id: 'win', stat: 'wins', goal: 2, text: 'Gana 2 partidos' },
    { id: 'baskets', stat: 'baskets', goal: 12, text: 'Mete 12 canastas' },
    { id: 'threes', stat: 'threes', goal: 5, text: 'Mete 5 triples' },
    { id: 'dunks', stat: 'dunks', goal: 3, text: 'Haz 3 mates' },
    { id: 'blocks', stat: 'blocks', goal: 3, text: 'Pon 3 tapones' },
    { id: 'football', stat: 'football', goal: 1, text: 'Juega un partido de fútbol' },
    { id: 'goals', stat: 'goals', goal: 3, text: 'Marca 3 goles' },
  ];
  const MISSION_XP = 150;
  const STATS = ['baskets', 'threes', 'dunks', 'blocks', 'goals'];
  const emptyStats = () => Object.fromEntries(STATS.map((k) => [k, 0]));

  const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const seasonOpen = (today) => today <= SEASON.end;
  const daysLeft = (today) => Math.max(0, Math.round((Date.parse(SEASON.end) - Date.parse(today)) / 86400000) + 1);

  // Tres misiones distintas por día, iguales para todo el mundo.
  function missionsFor(today) {
    let seed = 2166136261;
    for (const c of today) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
    const pool = MISSIONS.slice(), out = [];
    while (out.length < 3) { seed = Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0; out.push(pool.splice(seed % pool.length, 1)[0]); }
    return out;
  }

  const int = (v) => Math.max(0, Math.floor(Number(v) || 0));
  function normalize(v) {
    v = v && typeof v === 'object' ? v : {};
    const m = v.missions && typeof v.missions === 'object' ? v.missions : {};
    const progress = {};
    for (const def of MISSIONS) if (m.progress && m.progress[def.id]) progress[def.id] = int(m.progress[def.id]);
    const owned = Array.isArray(v.owned) ? v.owned.filter((k, i, a) => BY_KEY[k] && a.indexOf(k) === i) : [];
    const sameSeason = v.season === SEASON.id;
    return {
      season: SEASON.id, xp: sameSeason ? int(v.xp) : 0, owned,
      claimed: sameSeason && Array.isArray(v.claimed) ? v.claimed.filter((n, i, a) => Number.isInteger(n) && n >= 1 && n <= LEVELS && a.indexOf(n) === i) : [],
      streak: int(v.streak), lastClaim: String(v.lastClaim || ''), firstWin: String(v.firstWin || ''),
      missions: { date: String(m.date || ''), progress },
    };
  }

  const level = (pass) => Math.min(LEVELS, Math.floor(pass.xp / LEVEL_XP));
  const claimable = (pass) => { const out = []; for (let n = 1; n <= level(pass); n++) if (!pass.claimed.includes(n)) out.push(n); return out; };
  function addXp(pass, xp, today) { if (seasonOpen(today)) pass.xp += xp; return seasonOpen(today) ? xp : 0; }
  function give(pass, key) { if (!pass.owned.includes(key)) pass.owned.push(key); }

  function claimLevel(pass, n) {
    if (!claimable(pass).includes(n)) return null;
    pass.claimed.push(n);
    const reward = TRACK[n - 1];
    if (typeof reward === 'string') { give(pass, reward); return { item: BY_KEY[reward] }; }
    return { coins: reward.coins };
  }

  const canClaimDaily = (pass, today) => today > pass.lastClaim;
  // La racha no se pierde al fallar un día: el calendario avanza solo cuando se reclama.
  function claimDaily(pass, today) {
    if (!canClaimDaily(pass, today)) return null;
    const reward = CALENDAR[pass.streak % CALENDAR.length];
    pass.streak += 1; pass.lastClaim = today;
    if (reward.xp) return { xp: addXp(pass, reward.xp, today) };
    if (reward.coins) return { coins: reward.coins };
    const next = CHEST.find((key) => !pass.owned.includes(key));
    if (!next) return { coins: 500 };
    give(pass, next);
    return { item: BY_KEY[next] };
  }

  function missionState(pass, today) {
    if (pass.missions.date !== today) pass.missions = { date: today, progress: {} };
    return missionsFor(today).map((def) => ({ id: def.id, text: def.text, goal: def.goal, stat: def.stat, value: Math.min(def.goal, pass.missions.progress[def.id] || 0) }));
  }

  // Suma la XP de un partido terminado y avanza las misiones.
  function applyMatch(pass, match, today) {
    const s = Object.assign(emptyStats(), match.stats);
    let xp = 100 + (match.win ? 50 : 0) + Math.min(150, s.baskets * 5 + s.threes * 5 + s.dunks * 10 + s.blocks * 10 + s.goals * 10);
    const firstWin = !!match.win && pass.firstWin !== today;
    if (firstWin) { pass.firstWin = today; xp *= 2; }
    const gains = Object.assign({ matches: 1, wins: match.win ? 1 : 0, football: match.sport === 'football' ? 1 : 0 }, s);
    const done = [];
    for (const m of missionState(pass, today)) {
      if (m.value >= m.goal || !gains[m.stat]) continue;
      pass.missions.progress[m.id] = m.value + gains[m.stat];
      if (pass.missions.progress[m.id] >= m.goal) done.push(m.text);
    }
    return { xp: addXp(pass, xp + done.length * MISSION_XP, today), firstWin, done };
  }

  return { SEASON, LEVELS, LEVEL_XP, SLOTS, ITEMS, BY_KEY, CHEST, TRACK, CALENDAR, MISSION_XP, emptyStats, dayKey, seasonOpen, daysLeft, missionsFor, normalize, level, claimable, claimLevel, canClaimDaily, claimDaily, missionState, applyMatch };
});
