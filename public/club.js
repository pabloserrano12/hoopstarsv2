/* Mi Club: plantilla, mercado, entrenamiento, estadio, liga por divisiones y copa. Solo lógica (sin DOM). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.Club = factory(root.Sim);
})(this, function (Sim) {
  const HEX = /^#[0-9a-f]{6}$/i, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), int = (v, a, b, d) => (Number.isFinite(Number(v)) && v != null ? clamp(Math.round(Number(v)), a, b) : d);
  const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  const STATS = { shoot: { name: 'Tiro', short: 'TIR' }, speed: { name: 'Velocidad', short: 'VEL' }, jump: { name: 'Salto', short: 'SAL' }, def: { name: 'Defensa', short: 'DEF' } }, KEYS = Object.keys(STATS);
  const DIVISIONS = [
    { name: 'Liga de Barrio', color: '#b9713a', ov: 50, cash: 500, prize: 3000 }, { name: 'Liga Regional', color: '#8d9ab0', ov: 61, cash: 800, prize: 6000 }, { name: 'Liga Nacional', color: '#e0a917', ov: 71, cash: 1300, prize: 12000 },
    { name: 'Liga Continental', color: '#22a7c9', ov: 80, cash: 2000, prize: 22000 }, { name: 'Liga Mundial', color: '#a03fe0', ov: 88, cash: 3000, prize: 45000 },
    // De aquí en adelante todos los rivales pasan de 100.
    { name: 'Liga Galáctica', color: '#e0457b', ov: 122, cash: 4500, prize: 80000 }, { name: 'Liga Universal', color: '#3b5bff', ov: 154, cash: 7000, prize: 140000 }, { name: 'Liga Multiuniversal', color: '#0fb39a', ov: 190, cash: 11000, prize: 250000 },
  ], TOP = DIVISIONS.length - 1, SPACE = 5, MAXED = 10, MAX_STAT = 300;
  const BUILD = {
    stands: { name: 'Gradas', text: 'Más público y más dinero en casa', cost: [1500, 4000, 9000, 20000, 60000, 150000, 380000, 950000, 2400000, 6000000], show: (l) => CAP[l].toLocaleString('es') + ' asientos' },
    gym: { name: 'Gimnasio', text: 'Más puntos de entrenamiento por jornada', cost: [1200, 3500, 8000, 17000, 50000, 130000, 330000, 830000, 2100000, 5200000], show: (l) => 2 + l + ' puntos por jornada' },
    clinic: { name: 'Fisioterapia', text: 'Los jugadores se cansan menos', cost: [1000, 2800, 6500, 14000, 40000, 100000, 260000, 650000, 1600000, 4000000], show: (l) => '+' + (16 + l * 6) + ' de energía por jornada' },
    scouts: { name: 'Ojeadores', text: 'Encuentran mejores fichajes', cost: [1000, 3000, 7000, 15000, 55000, 140000, 350000, 880000, 2200000, 5500000], show: (l) => ['Red de barrio', 'Red regional', 'Red nacional', 'Red continental', 'Red mundial', 'Red lunar', 'Red solar', 'Red galáctica', 'Red universal', 'Red multiuniversal', 'Red infinita'][l] },
  };
  const CAP = [400, 1500, 4000, 9000, 20000, 27000, 35000, 44000, 54000, 65000, 80000], SQUAD = 8, CRESTS = ['shield', 'round', 'hex', 'flag'], ICONS = ['ball', 'star', 'bolt', 'flame', 'crown', 'wolf', 'bull', 'eagle'], DAYS = 7;
  const SPONSORS = [
    { id: 'fijo', name: 'Panadería Lola', text: 'Paga siempre, ganes o pierdas', pay: (k) => ({ always: 0.6 * k }) },
    { id: 'win', name: 'Bebidas Rayo', text: 'Solo paga si ganas, pero mucho más', pay: (k) => ({ win: 1.25 * k }) },
    { id: 'show', name: 'Canal Canasta', text: 'Paga por cada punto que metáis', pay: (k) => ({ point: 0.03 * k }) },
  ];
  const FIRST = 'Leo Mara Iker Noa Hugo Vera Dario Luna Bruno Alma Marco Zoe Kai Nerea Teo Aitana Izan Lola Omar Sira Nil Carla Yago Inés Rayan Gala Biel Uma Axel Nora Saúl Cloe Eric Paula Jon Lía'.split(' ');
  const LAST = 'Vega Roca Luján Soler Prado Ibarra Montes Rey Navas Duarte Cano Flores Ortega Bravo Salas Peña Mora Rivas Castro Gil Lara Pardo Serra Leal Cruz Rojo Vidal Marín Olmo Baena'.split(' ');
  const TEAM_A = 'Atlético,Real,Racing,Deportivo,Club,Unión,Inter,Sporting,Basket,Olímpico'.split(','), TEAM_B = 'Marea,Cumbres,Trueno,Norte,Puerto Azul,Las Lomas,Cobre,Halcón,Costa Brava,Valverde,Piedra Roja,Lince,Bahía,Volcán,Aurora,Cierzo,Faro,Tormenta,Nogales,Río Seco'.split(',');
  const COLORS = ['#e8552b', '#1f77d0', '#2e9e5b', '#8b3fd1', '#111827', '#d92b45', '#0fa3a3', '#e0a917', '#d9488f', '#5b6b82'];
  const TEAM_C = 'Nebulosa,Andrómeda,Orión,Quásar,Supernova,Vía Láctea,Eclipse,Saturno,Cometa,Big Bang,Antimateria,Púlsar,Gravedad Cero,Meteoro,Infinito,Plutón,Aurora X,Titán,Vórtice,Galaxia 9'.split(',');
  const VENUES = ['street', 'arena', 'beach', 'rooftop', 'volcano', 'space'];
  // Azar repetible: guardar la semilla evita recargar la página para cambiar el mercado.
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, l) => l[Math.floor(r() * l.length)];
  const next = (c) => rng((c.seed = (Math.imul(c.seed, 1664525) + 1013904223) >>> 0));

  function makeLook(r, far) { return { skin: far && r() < 0.45 ? pick(r, ['#7be06a', '#6fc7ff', '#b48bff', '#ff9ec7', '#cfd8ff', '#ffd34d']) : pick(r, ['#f1c27d', '#c68642', '#8d5524', '#ffdbac', '#e0ac69', '#a0522d', '#f5cba7', '#6f4e37']), hair: pick(r, ['#2b1b0e', '#111111', '#d9a441', '#5a3a1a', '#a33a2a', '#e8e8e8', '#4b7bd1', '#d9488f']), hairStyle: pick(r, ['fade', 'afro', 'mohawk', 'curls', 'braids', 'buzz', 'bun', 'long', 'spikes']), face: pick(r, ['clean', 'clean', 'clean', 'shades', 'paint', 'beard', 'bandana', 'freckles', 'scar']) }; }
  function makePlayer(r, ov, id, far) {
    const p = { id, name: pick(r, FIRST) + ' ' + pick(r, LAST), look: makeLook(r, far), n: Math.floor(r() * 100), en: 100, pts: 0, gm: 0 }, star = pick(r, KEYS), weak = pick(r, KEYS.filter((k) => k !== star));
    for (const k of KEYS) p[k] = clamp(Math.round(ov + (k === star ? 9 : k === weak ? -9 : 0) + (r() - 0.5) * 7), 30, MAX_STAT);
    p.pot = clamp(overall(p) + 4 + Math.floor(r() * r() * 26), 45, MAX_STAT); return p;
  }
  const overall = (p) => Math.round(KEYS.reduce((a, k) => a + p[k], 0) / 4);
  // Cada punto cuesta más que el anterior, y a partir de 90 se dispara.
  const price = (p) => { const o = overall(p); return Math.round((180 + Math.pow(Math.max(0, o - 38), PRICE.pow) * 5.2 + (p.pot - o) * 22) * Math.pow(PRICE.up, Math.max(0, o - 90)) / 10) * 10; };
  const PRICE = { pow: 2.25, up: 1.035 };
  const saleOf = (p) => Math.round(price(p) * 0.6 / 10) * 10;

  function makeTeams(c, r) {
    const base = DIVISIONS[c.div].ov + (c.div === TOP ? c.myth * 4 : 0), far = c.div >= SPACE, used = new Set([c.name]), out = [];
    for (let i = 0; i < DAYS; i++) { let name; do name = pick(r, TEAM_A) + ' ' + pick(r, far ? TEAM_C : TEAM_B); while (used.has(name)); used.add(name); const c1 = pick(r, COLORS); let c2 = pick(r, ['#ffffff', '#ffe14d', '#111827', '#9ee7ff']); if (c2 === c1) c2 = '#ffffff'; out.push({ name, c1, c2, crest: pick(r, CRESTS), icon: pick(r, ICONS), ov: Math.round(base - 6 + i * 2.1 + r() * 2), venue: far && r() < 0.7 ? 'space' : pick(r, VENUES) }); }
    return out;
  }
  // Calendario de ida para ocho equipos (el 0 eres tú). En las jornadas pares juegas en casa.
  const ROUNDS = (() => { const ids = [0, 1, 2, 3, 4, 5, 6, 7], out = []; for (let d = 0; d < DAYS; d++) { const m = []; for (let i = 0; i < 4; i++) m.push([ids[i], ids[7 - i]]); out.push(m); ids.splice(1, 0, ids.pop()); } return out; })();
  const market = (c, r) => { const ov = DIVISIONS[c.div].ov - 4 + c.build.scouts * 2.2; c.market = Array.from({ length: 5 }, (_, i) => makePlayer(r, clamp(ov + (i - 1.6) * 3.4 + r() * 5, 38, MAX_STAT - 15), c.ids++, c.div >= SPACE)); };

  function create(o, seed) {
    const c = { v: 1, seed: (seed == null ? Math.floor(Math.random() * 4294967296) : seed) >>> 0, ids: 1, name: text(o.name, 16) || 'Mi Club', c1: HEX.test(o.c1) ? o.c1 : COLORS[0], c2: HEX.test(o.c2) ? o.c2 : '#ffffff', crest: CRESTS.includes(o.crest) ? o.crest : 'shield', icon: ICONS.includes(o.icon) ? o.icon : 'ball', venue: VENUES.includes(o.venue) ? o.venue : 'arena',
      cash: 2500, fans: 120, div: 0, season: 1, build: { stands: 0, gym: 0, clinic: 0, scouts: 0 }, tp: 3, squad: [], mate: 0, sponsor: '', day: 0, res: [], cup: null, news: [], cups: 0, leagues: 0, myth: 0, best: 0, end: null };
    const r = next(c); c.squad = [54, 50, 46].map((ov) => makePlayer(r, ov, c.ids++)); c.mate = c.squad[0].id; c.teams = makeTeams(c, r); market(c, r); c.news = ['¡Nace el ' + c.name + '! El barrio entero quiere verlo jugar.']; return c;
  }
  // Lo guardado puede venir de cualquier sitio: se limpia entero.
  function normalize(v) {
    if (!v || typeof v !== 'object' || v.v !== 1 || !Array.isArray(v.squad) || !Array.isArray(v.teams) || v.teams.length !== DAYS) return null;
    const pl = (p) => { if (!p || typeof p !== 'object') return null; const o = { id: int(p.id, 1, 1e6, 1), name: text(p.name, 24) || 'Jugador', look: Object.assign({}, ...['skin', 'hair', 'hairStyle', 'face'].map((k) => ({ [k]: text(p.look && p.look[k], 12) }))), n: int(p.n, 0, 99, 7), en: int(p.en, 0, 100, 100), pts: int(p.pts, 0, 1e6, 0), gm: int(p.gm, 0, 1e6, 0), pot: int(p.pot, 40, MAX_STAT, 60) }; for (const k of KEYS) o[k] = int(p[k], 30, MAX_STAT, 45); return o; };
    const crest = (x, d) => ({ name: text(x.name, 24) || d, c1: HEX.test(x.c1) ? x.c1 : '#1f77d0', c2: HEX.test(x.c2) ? x.c2 : '#ffffff', crest: CRESTS.includes(x.crest) ? x.crest : 'shield', icon: ICONS.includes(x.icon) ? x.icon : 'ball', venue: VENUES.includes(x.venue) ? x.venue : 'arena' });
    const sc = (s) => (Array.isArray(s) && s.length === 2 ? [int(s[0], 0, 200, 0), int(s[1], 0, 200, 0)] : [0, 1]);
    const c = Object.assign({ v: 1, seed: int(v.seed, 0, 4294967295, 1), ids: int(v.ids, 1, 1e6, 100) }, crest(v, 'Mi Club'), { cash: int(v.cash, 0, 1e12, 0), fans: int(v.fans, 0, 1e7, 100), div: int(v.div, 0, TOP, 0), season: int(v.season, 1, 9999, 1), build: {}, tp: int(v.tp, 0, 999, 0), squad: v.squad.slice(0, SQUAD).map(pl).filter(Boolean), mate: int(v.mate, 0, 1e6, 0), sponsor: SPONSORS.some((s) => s.id === v.sponsor) ? v.sponsor : '', cups: int(v.cups, 0, 9999, 0), leagues: int(v.leagues, 0, 9999, 0), myth: int(v.myth, 0, 25, 0), best: int(v.best, 0, TOP, 0) });
    c.name = c.name.slice(0, 16); for (const k in BUILD) c.build[k] = int(v.build && v.build[k], 0, MAXED, 0);
    c.teams = v.teams.map((t) => Object.assign(crest(t || {}, 'Rival'), { ov: int(t && t.ov, 30, 400, 50) })); c.market = (Array.isArray(v.market) ? v.market : []).slice(0, 5).map(pl).filter(Boolean);
    c.res = (Array.isArray(v.res) ? v.res : []).slice(0, DAYS).map((d) => (Array.isArray(d) ? d.slice(0, 4).map((m) => ({ a: int(m && m.a, 0, 7, 0), b: int(m && m.b, 0, 7, 1), sc: sc(m && m.sc) })) : [])); c.day = c.res.length;
    c.cup = v.cup && Array.isArray(v.cup.teams) && v.cup.teams.length === 4 ? { teams: v.cup.teams.map((i) => int(i, 0, 7, 0)), semi: (Array.isArray(v.cup.semi) ? v.cup.semi : []).slice(0, 2).map(sc), final: v.cup.final ? sc(v.cup.final) : null } : null;
    c.news = (Array.isArray(v.news) ? v.news : []).slice(0, 8).map((n) => text(n, 160)); const e = v.end; c.end = e && typeof e === 'object' ? { pos: int(e.pos, 1, 8, 8), move: int(e.move, -1, 1, 0), prize: int(e.prize, 0, 1e7, 0), cup: e.cup ? 1 : 0 } : null;
    if (!c.squad.length) return null; if (!c.squad.some((p) => p.id === c.mate)) c.mate = c.squad[0].id; return c;
  }

  const team = (c, i) => (i === 0 ? Object.assign({ ov: power(c), me: true }, c) : c.teams[i - 1]);
  const mate = (c) => c.squad.find((p) => p.id === c.mate) || c.squad[0];
  const fit = (p) => overall(p) * (0.72 + 0.28 * p.en / 100);
  // Fuerza del equipo cuando se simula: tu compañero, el banquillo y algo de afición.
  function power(c) { const m = fit(mate(c)), bench = c.squad.filter((p) => p.id !== c.mate).map(fit).sort((a, b) => b - a).slice(0, 2), avg = bench.length ? bench.reduce((a, b) => a + b, 0) / bench.length : m - 12; return Math.round(m * 0.72 + avg * 0.28 + Math.min(3, Math.log10(1 + c.fans / 100))); }
  function phase(c) { if (c.end) return 'end'; if (!c.sponsor) return 'sponsor'; if (c.day < DAYS) return 'league'; if (c.cup && c.cup.teams.includes(0) && (!c.cup.semi.length || (cupWinner(c, 0) === 0 && !c.cup.final))) return 'cup'; return 'end'; }
  const cupPairs = (c) => [[c.cup.teams[0], c.cup.teams[3]], [c.cup.teams[1], c.cup.teams[2]]];
  function cupWinner(c, side) { const i = cupPairs(c).findIndex((p) => p.includes(0)), k = side === 0 ? i : 1 - i, sc = c.cup.semi[k], p = cupPairs(c)[k]; return sc ? p[sc[0] > sc[1] ? 0 : 1] : -1; }
  // Próximo partido: rival, si es en casa y qué se juega.
  function fixture(c) {
    const ph = phase(c); if (ph === 'league') { const m = ROUNDS[c.day].find((x) => x.includes(0)), id = m[0] === 0 ? m[1] : m[0]; return { id, rival: team(c, id), home: c.day % 2 === 0, title: 'Jornada ' + (c.day + 1) + ' de ' + DAYS }; }
    if (ph === 'cup') { const semi = !c.cup.semi.length, id = semi ? cupPairs(c).find((x) => x.includes(0)).find((x) => x) : cupWinner(c, 1); return { id, rival: team(c, id), home: false, final: !semi, title: semi ? 'Semifinal de Copa' : 'Final de Copa' }; }
    return null;
  }
  const chance = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 13));
  function fake(r, a, b) { const win = r() < chance(a, b), hi = 14 + Math.floor(r() * 16), lo = Math.max(4, hi - 1 - Math.floor(r() * 10)); return win ? [hi, lo] : [lo, hi]; }
  const simulate = (c) => { const f = fixture(c), r = next(c); return fake(r, power(c) + (f.home ? 2 : 0), f.rival.ov); };
  function table(c) {
    const t = Array.from({ length: 8 }, (_, i) => ({ id: i, name: team(c, i).name, w: 0, l: 0, pf: 0, pc: 0 }));
    for (const d of c.res) for (const m of d) { const A = t[m.a], B = t[m.b], win = m.sc[0] > m.sc[1]; A.pf += m.sc[0]; A.pc += m.sc[1]; B.pf += m.sc[1]; B.pc += m.sc[0]; (win ? A : B).w++; (win ? B : A).l++; }
    return t.sort((x, y) => y.w - x.w || (y.pf - y.pc) - (x.pf - x.pc) || y.pf - x.pf || x.id - y.id);
  }
  const say = (c, s) => { c.news.unshift(s); c.news = c.news.slice(0, 8); };
  // En las ligas del espacio cada partido cansa más: ahí hace falta una buena fisioterapia.
  const tired = (c) => 34 + Math.max(0, c.div - SPACE + 1) * 12;
  // Apunta el resultado y mueve todo lo demás. `m`: {sc:[tuyos, suyos], pts: puntos de tu compañero, played}
  function result(c, m) {
    const f = fixture(c); if (!f || m.sc[0] === m.sc[1]) return null; const r = next(c), win = m.sc[0] > m.sc[1], D = DIVISIONS[c.div], money = [], ph = phase(c), was = mate(c);
    if (f.home) { const crowd = Math.min(CAP[c.build.stands], Math.round(c.fans * (0.7 + r() * 0.3))); money.push(['Entradas (' + crowd.toLocaleString('es') + ' personas)', Math.round(crowd * 1.1 + 60)]); }
    money.push([win ? 'Premio por ganar' : 'Premio por jugar', Math.round(D.cash * (win ? 1 : 0.35) * (ph === 'cup' ? 2 : 1))]);
    const sp = SPONSORS.find((s) => s.id === c.sponsor); if (sp) { const p = sp.pay(D.cash), n = Math.round((p.always || 0) + (win ? p.win || 0 : 0) + (p.point || 0) * m.sc[0]); if (n) money.push([sp.name, n]); }
    if (m.played) money.push(['Por jugarlo tú', Math.round(D.cash * 0.25)]);
    const cash = money.reduce((a, x) => a + x[1], 0), fans = win ? Math.round((25 + c.fans * 0.09) * (ph === 'cup' ? 2 : 1)) : -Math.round(c.fans * 0.03); c.cash += cash; c.fans = Math.max(80, c.fans + fans); const tp = 2 + c.build.gym; c.tp = Math.min(999, c.tp + tp);
    was.gm++; was.pts += int(m.pts, 0, 200, Math.round(m.sc[0] * 0.45)); for (const p of c.squad) p.en = clamp(p.en + (p.id === c.mate ? -tired(c) : 0) + 16 + c.build.clinic * 6, 5, 100);
    if (ph === 'league') {
      c.res.push(ROUNDS[c.day].map(([a, b]) => (a === 0 || b === 0 ? { a: 0, b: f.id, sc: m.sc.slice() } : { a, b, sc: fake(r, team(c, a).ov, team(c, b).ov) }))); c.day = c.res.length; market(c, r);
      if (c.day === DAYS) { const t = table(c); c.cup = { teams: t.slice(0, 4).map((x) => x.id), semi: [], final: null }; say(c, c.cup.teams.includes(0) ? '🏆 ¡El ' + c.name + ' jugará la Copa!' : 'El ' + c.name + ' se queda sin Copa. El año que viene, más.'); }
    } else if (!c.cup.semi.length) c.cup.semi = cupPairs(c).map((p) => { if (!p.includes(0)) return fake(r, team(c, p[0]).ov, team(c, p[1]).ov); return p[0] === 0 ? m.sc.slice() : [m.sc[1], m.sc[0]]; });
    else c.cup.final = m.sc.slice();
    const mg = m.sc[0] - m.sc[1], S = m.sc[0] + '-' + m.sc[1], N = c.name, V = f.rival.name;
    say(c, pick(r, win ? (mg >= 8 ? ['Paliza del ' + N + ' al ' + V + ' (' + S + '). La grada no se lo cree.', '«Ha sido una fiesta», dice ' + was.name + ' tras el ' + S + '.'] : ['El ' + N + ' gana al ' + V + ' por ' + S + '.', was.name + ' lidera la victoria contra el ' + V + ' (' + S + ').']) : ['El ' + V + ' se lleva el partido por ' + m.sc[1] + '-' + m.sc[0] + '.', 'Toca entrenar: el ' + N + ' pierde ' + S + ' contra el ' + V + '.']));
    if (c.cup && c.cup.final && win) { c.cups++; say(c, '🏆 ¡CAMPEONES! El ' + N + ' levanta la Copa.'); }
    if (phase(c) === 'end' && !c.end) finish(c); return { win, money, cash, fans, tp, final: !!f.final, cup: ph === 'cup', end: c.end };
  }
  function finish(c) {
    const pos = table(c).findIndex((x) => x.id === 0) + 1, cup = !!(c.cup && c.cup.teams.includes(0) && c.cup.final && c.cup.final[0] > c.cup.final[1]), move = pos <= 2 && c.div < TOP ? 1 : pos >= 7 && c.div > 0 ? -1 : 0, P = DIVISIONS[c.div].prize;
    const prize = Math.round(P * ([1, 0.6, 0.4, 0.3][pos - 1] || 0.15) + (cup ? P * 0.6 : 0)); c.cash += prize; if (pos === 1) { c.leagues++; if (c.div === TOP) c.myth = Math.min(25, c.myth + 1); } c.end = { pos, move, prize, cup: cup ? 1 : 0 };
    // Si no llegas a la final, la Copa la terminan los demás. El resultado empieza por el lado de tu semifinal (o la segunda).
    if (c.cup && !c.cup.final) { const r = next(c), P = cupPairs(c), k = P[0].includes(0) ? 0 : 1; if (!c.cup.semi.length) c.cup.semi = P.map((p) => fake(r, team(c, p[0]).ov, team(c, p[1]).ov)); const w = [k, 1 - k].map((i) => P[i][c.cup.semi[i][0] > c.cup.semi[i][1] ? 0 : 1]); c.cup.final = fake(r, team(c, w[0]).ov, team(c, w[1]).ov); }
    say(c, pos === 1 ? '🏆 ¡El ' + c.name + ' gana la ' + DIVISIONS[c.div].name + '!' : 'El ' + c.name + ' acaba la liga en el puesto ' + pos + '.');
  }
  // Monedas del juego al acabar temporada, para que el club también sirva fuera.
  const coinsOf = (c) => Math.round((c.end.pos === 1 ? 500 : c.end.pos <= 3 ? 250 : 100) + (c.end.cup ? 400 : 0) + c.div * 100);
  function nextSeason(c) {
    if (!c.end) return false; const r = next(c); c.div = clamp(c.div + c.end.move, 0, TOP); if (c.end.move > 0) say(c, '⬆️ ¡Ascenso! El ' + c.name + ' jugará en la ' + DIVISIONS[c.div].name + '.'); if (c.end.move < 0) say(c, '⬇️ El ' + c.name + ' baja a la ' + DIVISIONS[c.div].name + '.');
    c.best = Math.max(c.best, c.div); c.season++; c.res = []; c.day = 0; c.cup = null; c.end = null; c.sponsor = ''; for (const p of c.squad) p.en = 100; c.teams = makeTeams(c, r); market(c, r); return true;
  }
  // Decisiones. Cada una devuelve '' si ha ido bien o el motivo si no.
  function sign(c, id) { const i = c.market.findIndex((p) => p.id === id), p = c.market[i]; if (!p) return 'Ese jugador ya no está.'; if (c.squad.length >= SQUAD) return 'La plantilla está llena. Vende a alguien.'; if (c.cash < price(p)) return 'Te faltan ' + (price(p) - c.cash).toLocaleString('es') + ' €.'; c.cash -= price(p); c.market.splice(i, 1); c.squad.push(p); say(c, '✍️ ' + p.name + ' firma con el ' + c.name + '.'); return ''; }
  function sell(c, id) { const i = c.squad.findIndex((p) => p.id === id); if (i < 0) return 'No está en tu plantilla.'; if (c.squad.length <= 2) return 'Necesitas al menos dos jugadores.'; const p = c.squad.splice(i, 1)[0]; c.cash += saleOf(p); if (c.mate === id) c.mate = c.squad[0].id; say(c, p.name + ' deja el club por ' + saleOf(p).toLocaleString('es') + ' €.'); return ''; }
  const trainCost = (p, k) => (p[k] < 60 ? 1 : p[k] < 75 ? 2 : p[k] < 88 ? 3 : p[k] < 100 ? 4 : 4 + Math.ceil((p[k] - 99) / 12));
  function train(c, id, k) { const p = c.squad.find((x) => x.id === id); if (!p || !STATS[k]) return 'No se puede.'; if (p[k] >= MAX_STAT || overall(p) >= p.pot) return p.name + ' ya ha llegado a su máximo.'; if (c.tp < trainCost(p, k)) return 'No te quedan puntos. Juega para conseguir más.'; c.tp -= trainCost(p, k); p[k] = Math.min(MAX_STAT, p[k] + 1); return ''; }
  // Gasta los puntos que haya en un jugador, siempre en lo que peor lleva.
  function trainAll(c, id) { let n = 0, e = ''; for (;;) { const p = c.squad.find((x) => x.id === id), k = p && KEYS.slice().sort((a, b) => p[a] - p[b])[0]; e = train(c, id, k); if (e) return n ? '' : e; n++; } }
  function upgrade(c, k) { const B = BUILD[k], l = c.build[k]; if (!B || l >= MAXED) return 'Ya está al máximo.'; if (c.cash < B.cost[l]) return 'Te faltan ' + (B.cost[l] - c.cash).toLocaleString('es') + ' €.'; c.cash -= B.cost[l]; c.build[k]++; say(c, '🏗️ Obras terminadas en el ' + c.name + ': ' + B.name.toLowerCase() + ' de nivel ' + (c.build[k] + 1) + '.'); return ''; }
  function sponsor(c, id) { if (!SPONSORS.some((s) => s.id === id) || c.sponsor) return 'Ya tienes patrocinador.'; c.sponsor = id; return ''; }
  // De los números del club a un jugador del partido.
  const infoOf = (p, t) => ({ name: p.name, char: 0, team: 0, customization: Sim.normalizeCustomization(Object.assign({}, p.look, { accent: t.c2, identity: { name: t.name.length > 14 && !t.me && t.name.includes(' ') ? t.name.split(' ').slice(1).join(' ').slice(0, 14) : t.name.slice(0, 14), number: p.n, c1: t.c1, c2: t.c2 } })) });
  // Por encima de 100 se nota menos en la pista: si no, serían imposibles de seguir.
  const eff = (n) => (n <= 100 ? n : 100 + (n - 100) * 0.2), mult = (n) => 0.86 + (eff(n) - 40) * 0.0055;
  const statsOf = (p) => { const e = 0.93 + 0.07 * p.en / 100; return { speed: mult(p.speed) * e, jump: 0.93 + (eff(p.jump) - 40) * 0.0028, shoot: mult(p.shoot), steal: mult(p.def), block: mult(p.def) }; };
  const levelOf = (ov) => (ov < 47 ? 1 : ov < 58 ? 2 : ov < 70 ? 3 : ov < 82 ? 4 : 5);
  function rivals(c, f) { const r = rng(c.seed ^ (f.id * 7919 + c.season * 31)); return [0, 1].map((i) => makePlayer(r, f.rival.ov + (i ? -3 : 3), 9000 + i, c.div >= SPACE)); }
  return { TOP, SPACE, MAXED, MAX_STAT, PRICE, trainAll, tired, STATS, KEYS, DIVISIONS, BUILD, CAP, SQUAD, CRESTS, ICONS, COLORS, VENUES, SPONSORS, DAYS, create, normalize, overall, price, saleOf, team, mate, fit, power, phase, fixture, cupPairs, simulate, table, result, nextSeason, coinsOf, sign, sell, trainCost, train, upgrade, sponsor, infoOf, statsOf, levelOf, rivals };
});
