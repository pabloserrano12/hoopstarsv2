/* Liga de Copias: aprender cómo juega alguien y convertirlo en un rival de la CPU.
   Solo lógica (sin DOM): la usan el navegador, el servidor y las pruebas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.League = factory(root.Sim);
})(this, function (Sim) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== null ? clamp(Number(v), a, b) : d);
  const START = 1000, FLOOR = 800, CEIL = 2600;
  const DIVISIONS = [
    { id: 'bronce', name: 'Bronce', min: 0, color: '#c98a55', coins: 150 },
    { id: 'plata', name: 'Plata', min: 1100, color: '#b9c6d6', coins: 300 },
    { id: 'oro', name: 'Oro', min: 1250, color: '#ffcf3f', coins: 500 },
    { id: 'platino', name: 'Platino', min: 1400, color: '#5fe0cf', coins: 800 },
    { id: 'diamante', name: 'Diamante', min: 1550, color: '#6fb8ff', coins: 1200 },
    { id: 'leyenda', name: 'Leyenda', min: 1700, color: '#c58bff', coins: 2000 },
  ];
  const divisionOf = (r) => { let d = 0; DIVISIONS.forEach((x, i) => { if (r >= x.min) d = i; }); return d; };

  // Cada división tiene tres escalones: se entra por el III y se sale por el I. Se sube y se baja partido a partido.
  const STEP = ['III', 'II', 'I'];
  const RANKS = DIVISIONS.flatMap((d, i) => { const lo = Math.max(d.min, FLOOR), hi = DIVISIONS[i + 1] ? DIVISIONS[i + 1].min : 2150; return STEP.map((s, k) => ({ div: i, step: k, name: d.name + ' ' + s, min: k || i ? Math.round(lo + (hi - lo) * k / 3) : 0 })); });
  const rankOf = (r) => { let k = 0; RANKS.forEach((x, i) => { if (r >= x.min) k = i; }); return Object.assign({ i: k, next: RANKS[k + 1] || null }, RANKS[k]); };

  // -------------------------------------------------------------- estilo
  // Todo son costumbres, no marcas: distancia de tiro, cuánto mata, roba, tapona, amaga, corre y acierta.
  // `t` y `m`: tiros y canastas de sus últimos partidos; `acc` es su porcentaje de verdad.
  const BASE = { n: 0, dist: 250, spread: 70, dunk: 0.15, steal: 0.3, block: 0.4, fake: 0.1, dash: 0.3, acc: 0.4 };
  function normalizeStyle(v) {
    v = v && typeof v === 'object' ? v : {};
    const n = Math.floor(num(v.n, 0, 9999, 0)), acc0 = num(v.acc, 0, 1, BASE.acc), t = num(v.t, 0, 400, Math.min(n, 6) * 8), m = num(v.m, 0, t, acc0 * t); // perfiles de antes: se parte de lo que ya se sabía
    return { n, t, m, dist: num(v.dist, 90, 520, BASE.dist), spread: num(v.spread, 15, 160, BASE.spread), dunk: num(v.dunk, 0, 1, BASE.dunk), steal: num(v.steal, 0, 1, BASE.steal),
      block: num(v.block, 0, 1, BASE.block), fake: num(v.fake, 0, 1, BASE.fake), dash: num(v.dash, 0, 1, BASE.dash), acc: t > 0 ? m / t : acc0 };
  }
  // Apunta lo que hace tu jugador durante un partido.
  function tracker(you) {
    const t = { shots: [], dunks: 0, made: 0, tries: 0, steals: 0, blocks: 0, fakes: 0, dashes: 0, jumps: 0, foeShots: 0, foeHas: 0, wasStealing: false };
    // e: evento · pos: posición horizontal de tu jugador · side: canasta que ataca
    t.event = (e, x, side, mine) => {
      if (e.e === 'shot') {
        if (e.p === you) { if (!e.special) { t.tries++; t.shots.push(Math.abs(Sim.HOOPS[side].cx - x)); } } else if (!mine(e.p)) t.foeShots++;
      } else if (e.e === 'score' && e.scorer === you && !e.special) { t.made++; if (e.dunk) { t.dunks++; t.tries++; } }
      else if ((e.e === 'dunk_miss' || e.e === 'dunk_block') && e.p === you) { t.dunks++; t.tries++; }
      else if ((e.e === 'block' && e.p === you) || (e.e === 'dunk_block' && e.blocker === you)) t.blocks++;
      else if (e.e === 'fake' && e.p === you) t.fakes++;
      else if (e.e === 'dash' && e.p === you) t.dashes++;
    };
    t.frame = (p, foeHasBall, dt) => { if (foeHasBall) t.foeHas += dt; if (p.sl && !t.wasStealing) t.steals++; t.wasStealing = !!p.sl; };
    return t;
  }
  // Mezcla lo de este partido con lo que ya se sabía: pesa más al principio y luego cambia despacio.
  function learn(style, t) {
    const s = normalizeStyle(style);
    if (!t || t.tries < 3) return s;
    const k = Math.max(0.18, 1 / (s.n + 1)), mix = (a, b) => a + (b - a) * k;
    if (t.shots.length) {
      const mean = t.shots.reduce((a, b) => a + b, 0) / t.shots.length, dev = Math.sqrt(t.shots.reduce((a, b) => a + (b - mean) * (b - mean), 0) / t.shots.length);
      s.dist = clamp(mix(s.dist, mean), 90, 520); s.spread = clamp(mix(s.spread, dev), 15, 160);
    }
    s.dunk = clamp(mix(s.dunk, t.dunks / t.tries), 0, 1);
    s.t += t.tries; s.m += Math.min(t.made, t.tries); if (s.t > 300) { s.m *= 300 / s.t; s.t = 300; } // cuentan sobre todo los últimos 300 tiros
    s.acc = s.m / s.t;
    s.steal = clamp(mix(s.steal, t.steals / Math.max(5, t.foeHas) * 1.6), 0, 1);
    s.block = clamp(mix(s.block, 0.25 + t.blocks / Math.max(2, t.foeShots) * 1.5), 0, 1);
    s.fake = clamp(mix(s.fake, t.fakes / t.tries * 0.6), 0, 1);
    s.dash = clamp(mix(s.dash, t.dashes / 14), 0, 1);
    s.n++;
    return s;
  }
  // Frases que describen una forma de jugar.
  function describe(style) {
    const s = normalizeStyle(style), out = [];
    out.push(s.dunk > 0.38 ? ['🔨', 'Va directo al mate'] : s.dist > 330 ? ['🎯', 'Tira desde muy lejos'] : s.dist > 225 ? ['🏹', 'Le gusta la media distancia'] : ['💪', 'Juega pegado al aro']);
    if (s.steal > 0.55) out.push(['🧤', 'Roba sin parar']);
    if (s.block > 0.6) out.push(['✋', 'Tapona todo']);
    if (s.fake > 0.3) out.push(['🎭', 'Amaga mucho']);
    if (s.dash > 0.6) out.push(['💨', 'No para de correr']);
    if (s.acc > 0.6) out.push(['❄️', 'Casi no falla']);
    return out.slice(0, 3);
  }
  // La copia juega con las costumbres de su dueño y con el nivel de su división. Con `exact` mete el mismo porcentaje que su dueño.
  const percent = (style) => { const s = normalizeStyle(style); return s.t >= 3 ? Math.round(s.acc * 100) : null; };
  function aiOf(style, rating, exact) {
    const s = normalizeStyle(style), k = clamp((rating - FLOOR) / 1000, 0, 1.15), lo = clamp(s.dist - s.spread, 95, 500), hi = clamp(s.dist + s.spread, lo + 20, 540);
    // Los tiros de dos valen menos: quien juega cerca del aro acierta más, para que la división diga lo que cuesta ganarle.
    const near = clamp((300 - lo) / (hi - lo), 0, 1);
    return {
      style: { react: Math.max(0.03, 0.15 - 0.11 * k), range: [lo, hi], dunk: s.dunk * 0.5, pS: 0.4 + s.steal * 1.6 + k * 0.7, pB: clamp(0.2 + s.block * 0.5 + k * 0.3, 0, 1), pF: s.fake * 0.45, dash: s.dash,
        ...(exact && percent(s) !== null ? { exact: true, acc: s.acc } : { acc: clamp((0.17 + s.acc * 0.08 + k * 0.34) * (0.82 + 0.95 * near), 0.1, 0.95) }) },
      boost: 0.95 + 0.13 * k + s.dunk * 0.06,
    };
  }

  // -------------------------------------------------------------- puntos
  const expected = (a, b) => 1 / (1 + Math.pow(10, (b - a) / 400));
  function change(mine, theirs, win, margin) {
    const d = 32 * ((win ? 1 : 0) - expected(mine, theirs)) + (win ? Math.min(4, Math.floor((margin || 0) / 4)) : 0);
    return win ? Math.max(4, Math.round(d)) : Math.min(-3, Math.round(d));
  }
  const bound = (r) => clamp(Math.round(r), FLOOR, CEIL);

  // ------------------------------------------------------ copias de la casa
  // Rivales inventados para que siempre haya alguien de tu nivel. En la tabla salen marcados como "de la casa".
  const st = (dist, spread, dunk, steal, block, fake, dash, acc) => ({ n: 50, dist, spread, dunk, steal, block, fake, dash, acc });
  const h = (name, r, char, team, style, look) => ({ name, r, char, team, style, look });
  const HOUSE = [
    h('Pipo', 860, 0, 1, st(170, 50, 0.1, 0.1, 0.2, 0, 0.1, 0.2), { skin: '#ffdbac', hair: '#c9781e', hairStyle: 'curls', face: 'freckles' }),
    h('Chispa', 930, 1, 2, st(300, 90, 0, 0.2, 0.2, 0.1, 0.8, 0.25), { skin: '#c68642', hair: '#f2c200', hairStyle: 'spikes' }),
    h('Tejón', 1000, 2, 3, st(150, 40, 0.3, 0.3, 0.7, 0, 0.1, 0.3), { skin: '#8d5524', hair: '#111111', face: 'beard' }),
    h('Lince', 1060, 4, 4, st(230, 60, 0.1, 0.9, 0.3, 0.1, 0.5, 0.35), { skin: '#e0ac69', hair: '#5a3a1a', face: 'eyeblack' }),
    h('Marea', 1130, 6, 1, st(280, 70, 0.1, 0.4, 0.4, 0.4, 0.4, 0.45), { skin: '#6f4e37', hair: '#35c4ff', hairStyle: 'braids' }),
    h('Bisonte', 1190, 2, 5, st(120, 25, 0.8, 0.3, 0.5, 0, 0.2, 0.4), { skin: '#a0522d', hair: '#2b1b0e', hairStyle: 'afro', face: 'beard' }),
    h('Faro', 1260, 3, 6, st(350, 110, 0, 0.2, 0.3, 0.1, 0.1, 0.55), { skin: '#f1c27d', hair: '#8a8f98', face: 'shades' }),
    h('Tormenta', 1330, 7, 7, st(210, 90, 0.3, 0.6, 0.4, 0.2, 1, 0.5), { skin: '#f5cba7', hair: '#8b5cf6', hairStyle: 'mohawk' }),
    h('Roble', 1400, 5, 2, st(260, 110, 0.1, 0.4, 1, 0.1, 0.3, 0.55), { skin: '#8d5524', hair: '#111111', hairStyle: 'buzz', face: 'scar' }),
    h('Kitsune', 1480, 4, 0, st(260, 80, 0.2, 0.7, 0.5, 0.9, 0.6, 0.6), { skin: '#ffdbac', hair: '#ff6a1a', hairStyle: 'long', face: 'paint' }),
    h('Titán', 1560, 2, 4, st(110, 20, 0.95, 0.5, 0.8, 0, 0.5, 0.6), { skin: '#6f4e37', hair: '#d9a441', hairStyle: 'mohawk', face: 'beard' }),
    h('Vega', 1640, 6, 3, st(330, 130, 0.1, 0.6, 0.6, 0.4, 0.5, 0.75), { skin: '#c68642', hair: '#ffffff', hairStyle: 'bun', face: 'shades' }),
    h('Eclipse', 1740, 7, 7, st(290, 130, 0.35, 0.8, 0.8, 0.5, 0.8, 0.8), { skin: '#3a2a22', hair: '#c58bff', hairStyle: 'spikes', face: 'eyeblack' }),
    h('Oráculo', 1860, 6, 6, st(330, 120, 0.3, 0.9, 0.9, 0.6, 0.7, 0.9), { skin: '#cfd8ff', hair: '#ffd34d', hairStyle: 'long', face: 'paint' }),
  ].map((x, i) => Object.assign(x, { id: 'h:' + i, house: true }));

  // Tres rivales: uno algo más flojo, uno parejo y uno más fuerte.
  function pickRivals(me, clones, rnd) {
    const pool = clones.filter((c) => c.id !== me.id), used = new Set(), r = rnd || Math.random;
    return [-90, 10, 130].map((off) => {
      const target = me.r + off;
      // Las personas de verdad tienen preferencia sobre las de la casa.
      const best = pool.filter((c) => !used.has(c.id)).map((c) => ({ c, d: Math.abs(c.r - target) + (c.house ? 70 : 0) + r() * 60 })).sort((a, b) => a.d - b.d)[0];
      if (!best) return null;
      used.add(best.c.id); return best.c;
    }).filter(Boolean).sort((a, b) => a.r - b.r);
  }
  return { START, DIVISIONS, divisionOf, RANKS, rankOf, normalizeStyle, tracker, learn, describe, percent, aiOf, change, expected, bound, HOUSE, pickRivals };
});
