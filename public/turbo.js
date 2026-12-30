/* Turbogol: buggies de juguete que juegan al fútbol dentro de un cuarto de juegos gigante (simulación compartida cliente/servidor y dibujo).
   Se ve de lado. Los coches ruedan por el suelo, las paredes y el techo, saltan, hacen piruetas y vuelan con el turbo.
   `moveCar` y `moveBall` no dependen del partido: la red las usa para adelantar tu coche y el balón sin esperar al servidor. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.TurboSim = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Base) {
  'use strict';
  const { abs, max, min, sqrt, sin, cos, atan2, hypot, sign, PI, random: rnd } = Math, TAU = PI * 2, DT = 1 / 60;
  const W = 1440, H = 700, R = 100, GT = H - 330, GB = H - 110; // campo, radio de las esquinas y hueco de la portería (en la pared, por encima de la curva)
  const G = 780, BG = 520, BR = 31, REST = 17, HL = 35, HH = 16, DRIVE = 440, TOP = 780, GOAL_T = 1.9, HOLD = 0.9, MAX_PLAYERS = 4;
  const clamp = (v, a, b) => max(a, min(b, v)), wrap = (a) => a - Math.floor((a + PI) / TAU) * TAU;
  let MOD = {}; const use = (mode) => { const m = Base.MODES[mode]; MOD = m && m.sport === 'turbo' ? m : {}; };

  // Distancia a la pared más cercana (en positivo, dentro) y hacia dónde empuja.
  function surf(x, y) {
    const cx = clamp(x, R, W - R), cy = clamp(y, R, H - R), dx = x - cx, dy = y - cy; if (dx && dy) { const l = hypot(dx, dy); return { d: R - l, nx: -dx / l, ny: -dy / l }; }
    const a = x, b = W - x, c = y, e = H - y, m = min(a, b, c, e); return m === e ? { d: e, nx: 0, ny: -1 } : m === a ? { d: a, nx: 1, ny: 0 } : m === b ? { d: b, nx: -1, ny: 0 } : { d: c, nx: 0, ny: 1 };
  }

  // ---------------------------------------------------------------- coche
  const newCar = () => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, f: 1, gr: 1, jumps: 1, jt: 9, air: 0, fl: 0, fs: 1, m: 100, bo: 0, pj: 0 });
  // q: l r u d (palanca), c (salto), x (turbo). Devuelve lo que ha pasado: 'jump', 'flip' o ''.
  function moveCar(c, q, dt) {
    let did = ''; const sx = (q.r ? 1 : 0) - (q.l ? 1 : 0), sy = (q.d ? 1 : 0) - (q.u ? 1 : 0), sl = hypot(sx, sy) || 1, ux = sx / sl, uy = sy / sl, stick = sx || sy, spd = MOD.speed || 1, g = G * (MOD.gravity || 1), press = q.c && !c.pj; c.pj = q.c ? 1 : 0; c.jt += dt; c.air = max(0, c.air - dt);
    c.bo = q.x && c.m > 0 ? 1 : 0; if (c.bo && !MOD.turbo) c.m = max(0, c.m - 36 * dt); else if (c.gr) c.m = min(100, c.m + 42 * dt);
    if (c.gr) {
      const s = surf(c.x, c.y), tx = -s.ny, ty = s.nx; let vt = c.vx * tx + c.vy * ty, go = ux * tx + uy * ty; const wall = s.ny > -0.7;
      if (abs(go) < 0.4) go = stick && wall && ux * s.nx + uy * s.ny < -0.3 ? (abs(vt) > 60 ? sign(vt) : ty > 0 ? -1 : 1) : 0; else go = sign(go); // contra la pared se sigue subiendo
      const top = DRIVE * spd; if (go) { if (vt * go < top) vt += go * 1500 * dt * (vt * go < 0 ? 1.7 : 1); } else vt -= clamp(vt, -900 * dt, 900 * dt); if (abs(vt) > top && !c.bo) vt -= sign(vt) * 420 * dt; vt += g * ty * dt * 0.8;
      let look = go || sign(cos(c.a) * tx + sin(c.a) * ty) || 1; if (c.bo) { if (!go) look = sign(cos(c.a) * tx + sin(c.a) * ty) || 1; vt = clamp(vt + look * 1150 * dt, -TOP * spd, TOP * spd); }
      const to = atan2(ty * look, tx * look), off = wrap(to - c.a); c.f = look; c.a = abs(off) > 1.9 ? to : wrap(c.a + off * min(1, dt * 20));
      c.vx = tx * vt; c.vy = ty * vt;
      if (press) { c.gr = 0; c.vx += s.nx * 365; c.vy += s.ny * 365; c.jumps = 1; c.jt = 0; c.air = 0.1; did = 'jump'; } else if (wall && !go && abs(vt) < (s.ny > 0.5 ? 260 : 110)) { c.gr = 0; c.vx += s.nx * 60; c.vy += s.ny * 60; c.air = 0.15; }
      c.x += c.vx * dt; c.y += c.vy * dt; if (c.gr) { const n = surf(c.x, c.y); c.x += n.nx * (REST - n.d); c.y += n.ny * (REST - n.d); const t2 = -n.ny * c.vx + n.nx * c.vy; c.vx = -n.ny * t2; c.vy = n.nx * t2; }
      return did;
    }
    c.vy += g * dt;
    if (press && c.jumps > 0) {
      c.jumps = 0; if (stick) { c.fl = 0.5; c.fs = sx ? sx : c.f; c.vx += ux * 350; c.vy = uy ? (uy < 0 ? min(c.vy, 0) : c.vy) + uy * 330 : c.vy * 0.3; did = 'flip'; } else { c.vy = min(c.vy, 0) * 0.5 - 350; did = 'jump'; }
    }
    if (c.fl > 0) { const k = min(dt, c.fl); c.a = wrap(c.a + c.fs * TAU * k / 0.5); c.fl -= k; } else if (stick) c.a = wrap(c.a + clamp(wrap(atan2(uy, ux) - c.a) * 14, -9.5, 9.5) * dt);
    if (c.fl <= 0 && abs(cos(c.a)) > 0.25) c.f = sign(cos(c.a)); // las ruedas vuelven solas hacia abajo
    if (c.bo) { c.vx += cos(c.a) * 1300 * dt; c.vy += sin(c.a) * 1300 * dt; } const v = hypot(c.vx, c.vy), lim = TOP * spd; if (v > lim) { c.vx *= lim / v; c.vy *= lim / v; }
    c.x += c.vx * dt; c.y += c.vy * dt; const s = surf(c.x, c.y), vn = c.vx * s.nx + c.vy * s.ny;
    if (s.d < REST) { c.x += s.nx * (REST - s.d); c.y += s.ny * (REST - s.d); if (vn < 0) { c.vx -= vn * s.nx; c.vy -= vn * s.ny; } if (c.air <= 0) { c.gr = 1; c.fl = 0; c.jumps = 1; const tx = -s.ny, ty = s.nx, k = cos(c.a) * tx + sin(c.a) * ty; c.f = sign(abs(k) > 0.2 ? k : c.vx * tx + c.vy * ty) || 1; const to = atan2(ty * c.f, tx * c.f); if (abs(wrap(to - c.a)) > 1.9) c.a = to; } }
    return did;
  }

  // ---------------------------------------------------------------- balón
  function peg(b, px, py) { const dx = b.x - px, dy = b.y - py, d = hypot(dx, dy); if (d >= BR || !d) return; const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = px + nx * BR; b.y = py + ny * BR; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; } }
  // Devuelve la fuerza del bote (0 si no toca nada).
  function moveBall(b, dt) {
    b.vy += BG * (MOD.gravity || 1) * (MOD.float || 1) * dt; const k = 1 - 0.09 * dt; b.vx *= k; b.vy *= k; const v = hypot(b.vx, b.vy); if (v > 1350) { b.vx *= 1350 / v; b.vy *= 1350 / v; } b.x += b.vx * dt; b.y += b.vy * dt; b.r = (b.r || 0) + b.vx * dt / BR;
    for (const x of [0, W]) { peg(b, x, GT); peg(b, x, GB); } const mouth = b.y > GT && b.y < GB && (b.x < BR || b.x > W - BR); if (mouth) { if (b.x < 0 || b.x > W) b.y = clamp(b.y, GT + BR, GB - BR); return 0; }
    const s = surf(b.x, b.y); if (s.d >= BR) return 0; b.x += s.nx * (BR - s.d); b.y += s.ny * (BR - s.d); const vn = b.vx * s.nx + b.vy * s.ny; if (vn >= 0) return 0; const e = -vn < 40 ? 1 : 1.68 + (MOD.bounce || 0); b.vx -= e * vn * s.nx; b.vy -= e * vn * s.ny; const t = 1 - 0.35 * dt; b.vx *= t; return -vn;
  }
  // Golpe del coche al balón: el morro es un rectángulo girado. Devuelve la fuerza (0 si no se tocan).
  function touch(c, b) {
    const dx = b.x - c.x, dy = b.y - c.y; if (dx * dx + dy * dy > 5200) return 0; const ca = cos(c.a), sa = sin(c.a), lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca, px = clamp(lx, -HL, HL), py = clamp(ly, -HH, HH); let ex = lx - px, ey = ly - py, d = hypot(ex, ey); if (d >= BR) return 0; if (d < 0.01) { ex = 0; ey = ly < 0 ? -1 : 1; d = 1; }
    ex /= d; ey /= d; const nx = ex * ca - ey * sa, ny = ex * sa + ey * ca, rn = (b.vx - c.vx) * nx + (b.vy - c.vy) * ny; b.x += nx * (BR - d); b.y += ny * (BR - d); if (rn >= 0) return 1;
    const pow = -rn * 1.45 + (c.fl > 0 ? 210 : 0) + hypot(c.vx, c.vy) * 0.12; b.vx += nx * pow; b.vy += ny * pow - min(120, pow * 0.14); c.vx += rn * nx * 0.18; if (!c.gr) c.vy += rn * ny * 0.18; return pow;
  }

  // ---------------------------------------------------------------- partido
  function createGame(o) {
    use(o.mode); const n = o.players.length / 2, players = o.players.map((info, i) => Object.assign(newCar(), { i, side: i < n ? 0 : 1, inp: {}, stats: {}, hitCd: 0 }));
    const g = { sport: 'turbo', training: !!o.training, players, ball: { x: W / 2, y: 300, vx: 0, vy: 0, r: 0, last: -1 }, scores: [0, 0], remaining: o.training ? Infinity : Math.max(1, o.duration || 60), phase: 'countdown', phaseT: o.countdown == null ? 3 : o.countdown, intro: !!o.intro, t: 0, overT: 0, winner: null, overtime: false, ev: [], hold: 0, late: 0, last: null, touches: [-1, -1], mode: MOD.name ? o.mode : '' };
    kickoff(g); g.hold = 0; return g;
  }
  function setInput(to, s) { if (!to) return; s = s || {}; for (const k of ['l', 'r', 'u', 'd', 'x', 'z', 'c', 'pass']) to[k] = !!s[k]; }
  const keys = (q) => ({ l: q.l, r: q.r, u: q.u, d: q.d, c: q.c || q.pass, x: q.x || q.z }); // C o V saltan, X o Z dan turbo
  const event = (g, e) => g.ev.push(Object.assign({ sport: 'turbo' }, e));
  function kickoff(g) {
    const n = g.players.length / 2; g.players.forEach((p) => { const k = p.i % n; Object.assign(p, newCar(), { x: p.side ? W - 250 - k * 150 : 250 + k * 150, y: H - REST, a: p.side ? PI : 0, f: p.side ? -1 : 1, hitCd: 0, m: g.training ? 100 : 60, pj: 1 }); });
    Object.assign(g.ball, { x: W / 2, y: 330, vx: 0, vy: -60, r: 0, last: -1 }); g.touches = [-1, -1]; g.hold = HOLD; g.late = 0;
  }
  function goal(g, side) {
    const by = g.ball.last, i = by >= 0 && g.players[by].side === side ? by : g.touches[side] >= 0 ? g.touches[side] : g.players.find((p) => p.side === side).i, mine = g.touches[side] >= 0, v = Math.round(hypot(g.ball.vx, g.ball.vy) / 7); // solo es en propia si el otro equipo no la ha tocado en toda la jugada
    g.scores[side]++; g.last = { side, i, own: mine ? 0 : 1, v, x: side ? 0 : W, y: g.ball.y };
    event(g, { e: 'score', goal: true, side, scorer: i, own: mine ? 0 : 1, x: g.last.x, y: g.ball.y, v }); g.phase = 'scored'; g.phaseT = GOAL_T; const boom = g.last.x; for (const p of g.players) { const d = hypot(p.x - boom, p.y - g.ball.y); if (d < 420) { p.gr = 0; p.air = 0.3; p.vx += (boom ? -1 : 1) * (420 - d) * 1.5; p.vy -= (420 - d) * 0.9; } }
    if (g.overtime || (g.remaining <= 0 && !g.training)) { g.winner = g.scores[0] === g.scores[1] ? null : g.scores[0] > g.scores[1] ? 0 : 1; g.done = g.winner != null; if (!g.done) startGold(g); }
  }
  function startGold(g) { g.overtime = true; event(g, { e: 'overtime' }); }
  function step(g, dt) {
    use(g.mode); dt = clamp(Number(dt) || DT, 0, 0.05); g.t += dt; g.ev = g.ev.slice(-24); const b = g.ball;
    if (g.phase === 'over') { g.overT += dt; return; }
    if (g.phase === 'countdown') { g.phaseT -= dt; if (g.phaseT <= 0) { g.phase = 'play'; g.phaseT = 0; event(g, { e: 'kickoff' }); } return; }
    const live = g.phase === 'play'; if (g.hold > 0) { g.hold -= dt; if (g.hold <= 0) event(g, { e: 'kickoff' }); return; }
    for (const p of g.players) { p.hitCd = max(0, p.hitCd - dt); const did = moveCar(p, keys(p.inp), dt); if (did) event(g, { e: did === 'flip' ? 'cflip' : 'cjump', p: p.i }); }
    for (let i = 0; i < g.players.length; i++) for (let j = i + 1; j < g.players.length; j++) { // choques entre coches
      const p = g.players[i], q = g.players[j], dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || 1; if (d > 50) continue; const nx = dx / d, ny = dy / d, rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny, m = (50 - d) / 2; p.x -= nx * m; p.y -= ny * m; q.x += nx * m; q.y += ny * m; for (const o of [p, q]) { const s = surf(o.x, o.y); if (s.d < REST) { o.x += s.nx * (REST - s.d); o.y += s.ny * (REST - s.d); } } if (rel <= 0) continue; const k = rel * 0.75; p.vx -= nx * k; p.vy -= ny * k; q.vx += nx * k; q.vy += ny * k;
      if (rel > 420) { const hit = hypot(p.vx, p.vy) < hypot(q.vx, q.vy) ? q : p; hit.gr = 0; hit.air = 0.2; hit.vy -= 170; event(g, { e: 'crash', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }); }
    }
    const hit = moveBall(b, dt); if (hit > 160) event(g, { e: 'bounce', x: b.x, y: b.y, v: Math.round(hit) });
    if (live) for (const p of g.players) { const way = p.side ? 1 : -1, danger = b.vx * way > 260 && (p.side ? b.x > W * 0.55 : b.x < W * 0.45), f = touch(p, b); if (!f) continue; if (f > 60 && p.hitCd <= 0) { p.hitCd = 0.16; b.last = p.i; g.touches[p.side] = p.i; event(g, { e: 'ctouch', p: p.i, x: b.x, y: b.y, v: Math.round(f), fl: p.fl > 0 ? 1 : 0 }); if (danger && b.vx * way < 0) event(g, { e: 'csave', p: p.i }); if (f > 520 && b.vx * way < 0) event(g, { e: 'shot', p: p.i }); } else if (b.last < 0) b.last = p.i; }
    if (live && (b.x < -BR * 0.5 || b.x > W + BR * 0.5)) goal(g, b.x < 0 ? 1 : 0);
    if (live && !g.training && !g.overtime && g.phase === 'play') { g.remaining = max(0, g.remaining - dt); if (g.remaining <= 0) { g.late += dt; if (hit || b.y > H - BR - 3 || g.late > 4) { if (g.scores[0] !== g.scores[1]) { g.winner = g.scores[0] > g.scores[1] ? 0 : 1; g.phase = 'over'; g.overT = 0; } else { startGold(g); kickoff(g); } } } } // con el tiempo a cero, el balón que va por el aire todavía vale
    if (g.phase === 'scored') { if (b.x < -90 || b.x > W + 90) { b.vx = 0; b.x = clamp(b.x, -90, W + 90); } g.phaseT -= dt; if (g.phaseT <= 0) { if (g.done) { g.phase = 'over'; g.overT = 0; } else { g.phase = 'play'; kickoff(g); } } }
  }

  // ---------------------------------------------------------------- máquina
  const LEVEL = [null, { err: 74, think: 0.5, fly: 0.12, flip: 0.15, boost: 0.25 }, { err: 38, think: 0.28, fly: 0.55, flip: 0.5, boost: 0.65 }, { err: 14, think: 0.13, fly: 0.95, flip: 0.85, boost: 1 }];
  function newAI(v, style) { const n = Number(v), ai = { difficulty: Number.isFinite(n) ? clamp(Math.round(n), 0, 3) : 2, wait: 0, ox: 0, oy: 0, dare: 0, path: [] }, q = style && style.sharp; if (q) { const u = 1 - q; ai.L = { err: 30 * u, think: 0.1 + 0.2 * u, fly: 1 - 0.3 * u, flip: 1 - 0.4 * u, boost: 1 }; } return ai; }
  function aiStep(g, i, ai) {
    use(g.mode); const p = g.players[i]; if (!p || !ai) return; const L = ai.L || LEVEL[ai.difficulty], q = {}; if (!L || g.phase !== 'play' || g.hold > 0) { setInput(p.inp, {}); return; } const b = g.ball, d = p.side ? -1 : 1, home = p.side ? W : 0;
    if ((ai.wait -= DT) <= 0) { ai.wait = L.think * (0.7 + rnd() * 0.6); ai.ox = (rnd() * 2 - 1) * L.err; ai.oy = (rnd() * 2 - 1) * L.err * 0.7; ai.dare = rnd(); const c = { x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: 0 }; ai.path = []; for (let k = 0; k < 24; k++) { ai.path.push([c.x, c.y]); for (let s = 0; s < 4; s++) moveBall(c, DT); } }
    // El primer sitio al que llega a tiempo, un poco por detrás del balón para mandarlo hacia la otra portería.
    let k = 0; const path = ai.path; while (k < path.length - 1 && hypot(path[k][0] - d * 40 - p.x, path[k][1] - p.y) > 90 + k * 0.067 * (p.m > 25 ? 620 : 430)) k++; const [bx, by] = path[k] || [b.x, b.y];
    const mates = g.players.filter((o) => o.side === p.side), near = mates.reduce((a, o) => (hypot(o.x - bx, o.y - by) + ((o.x - bx) * d > 20 ? 260 : 0) < hypot(a.x - bx, a.y - by) + ((a.x - bx) * d > 20 ? 260 : 0) ? o : a)) === p;
    const ahead = (p.x - b.x) * d > -8, away = abs(p.x - bx), go = (x, slack) => { if (abs(x - p.x) > (slack || 14)) q[x < p.x ? 'l' : 'r'] = true; }; let tx = bx - d * 34 + ai.ox, ty = by + ai.oy;
    if (!near) { tx = home + d * clamp(abs(bx - home) * 0.45, 130, 620); go(tx, 40); if (p.m > 60 && abs(tx - p.x) > 380) q.x = true; }
    else if (ahead && p.gr) { // se ha quedado por delante: vuelve por detrás del balón, saltándolo si estorba
      tx = clamp(min(b.x * d, (b.x + b.vx * 0.5) * d) * d - d * 210, 60, W - 60); go(tx, 20); const gap = (p.x - b.x) * d, low = b.y > H - 130; if (abs(tx - p.x) > 200 && L.boost > ai.dare && (!low || gap > 200)) q.x = true;
      if (low && gap < 150 && gap > 40) { if (L.fly > 0.3) q.c = !p.pj; else if (gap < 110) { q.l = q.r = false; } } // despacio y por encima, para no meterla en propia
    } else if (p.gr) {
      const high = H - ty, wall = p.y < H - 60; if (wall && high < 150) { q.d = true; go(tx); } else if (high < 105) { go(tx, 6); if ((L.boost > ai.dare && away > 120) || (away < 260 && L.boost > 0.6)) q.x = true; if (L.flip > ai.dare && (b.x - p.x) * d > 45 && abs(b.x - p.x) < 135 && b.y > H - 130 && p.vx * d > 160) q.c = !p.pj; }
      else { const lead = clamp((high - 70) * 0.55, 40, 200); go(bx - d * lead, 22); if (L.fly > ai.dare && abs(bx - d * lead - p.x) < 80 && k < 13 && p.m > 28) { q.c = !p.pj; q.u = true; } else if (away > 380 && L.boost > ai.dare) q.x = true; }
    } else {
      const ex = b.x + b.vx * 0.12 - d * 20 - p.x - p.vx * 0.1, ey = b.y + b.vy * 0.12 + 10 - p.y - p.vy * 0.12 - 46, al = hypot(ex, ey); if (abs(ex) > al * 0.38) q[ex < 0 ? 'l' : 'r'] = true; if (abs(ey) > al * 0.38) q[ey < 0 ? 'u' : 'd'] = true; const face = abs(wrap(atan2(ey, ex) - p.a)); if (face < 0.7 && p.m > 4 && (L.fly > 0.3 || p.y > H - 200) && !(ahead && b.y > p.y)) q.x = true;
      if (hypot(b.x - p.x, b.y - p.y) < 105 && !ahead && L.flip > ai.dare && p.jumps && p.jt > 0.16) { q.c = !p.pj; q[d > 0 ? 'r' : 'l'] = true; q[d > 0 ? 'l' : 'r'] = false; }
      if (ahead) { q.x = false; q.l = d > 0; q.r = d < 0; q.u = q.d = false; if (p.jumps && p.jt > 0.12 && p.jt < 1 && b.y > p.y - 20 && (p.x - b.x) * d < 130) { q.l = q.r = false; q.c = !p.pj; } } // segundo salto para pasarlo por encima
    }
    setInput(p.inp, q);
  }

  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  // Lo que va pulsando cada uno, en un número: así cada pantalla puede adelantar también a los demás.
  const pack = (i) => { const q = keys(i); return (q.l ? 1 : 0) | (q.r ? 2 : 0) | (q.u ? 4 : 0) | (q.d ? 8 : 0) | (q.c ? 16 : 0) | (q.x ? 32 : 0); }, unpack = (k) => ({ l: k & 1, r: k & 2, u: k & 4, d: k & 8, c: k & 16, x: k & 32 });
  function snapshot(g) {
    const b = g.ball, s = { sport: 'turbo', t: r2(g.t), ph: g.phase, pt: r2(g.phaseT), ot: g.overT, sc: g.scores.slice(), w: g.winner, tm: g.remaining, tr: g.training ? 1 : 0, md: g.mode, intro: g.phase === 'countdown' && g.intro && g.phaseT > 3 ? 1 : 0, tp: g.phase === 'countdown' ? 1 : 0, overtime: g.overtime ? 1 : 0, hold: g.hold > 0 ? r2(g.hold) : 0,
      p: g.players.map((p) => ({ x: r1(p.x), y: r1(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), a: r2(p.a), f: p.f, side: p.side, m: Math.round(p.m), gr: p.gr, bo: p.bo, fl: r2(p.fl), fs: p.fs, jp: p.jumps, jt: r2(min(9, p.jt)), ai: r2(p.air), pj: p.pj, k: pack(p.inp) })), b: { x: r1(b.x), y: r1(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), r: r2(b.r % TAU), o: b.last }, lp: g.last, ev: g.ev.slice() };
    g.ev = []; return s;
  }
  // El coche tal y como lo manda el servidor, listo para seguir moviéndolo aquí.
  const carOf = (p) => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, a: p.a, f: p.f, gr: p.gr, jumps: p.jp, jt: p.jt, air: p.ai, fl: p.fl, fs: p.fs, m: p.m, bo: p.bo, pj: p.pj });
  function skipIntro(g) { if (g.phase === 'countdown' && g.phaseT > 3) g.phaseT = 3; }

  const api = { W, H, DT, R, GT, GB, BR, REST, GOAL_T, FLOOR: H, MAX_PLAYERS, createGame, step, snapshot, setInput, keys, newAI, aiStep, skipIntro, moveCar, moveBall, touch, carOf, pack, unpack, surf, use, drawScene: (x, v, dt) => window.TurboArt.scene(x, v, dt) };
  return api;
});
