/* HoopStars V2 - vóley playa (simulación compartida cliente/servidor y dibujo).
   Se ve de lado, como el baloncesto. Si estás debajo del balón se recibe solo; con los botones se coloca, se remata y se bloquea.
   Tres toques por campo como mucho: el tercero siempre cruza la red. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.VolleySim = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Base) {
  'use strict';
  const W = 960, H = 540, DT = 1 / 60, FLOOR = 470, NET = 480, LEFT = 70, RIGHT = 890;
  const PG = 1500, POINT_T = 1.25, MAX_PLAYERS = 12; // hasta 6 contra 6
  const { abs, max, min, sqrt, random: rnd } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), sideX = (side, d) => (side ? NET + d : NET - d), sideOf = (x) => (x < NET ? 0 : 1);

  // Lo que puede cambiar el modo de hoy: gravedad del balón, altura de la red, tamaño del balón y salto. Cada función pública lo fija al entrar.
  let G = 820, TOP = 336, BR = 13, JUMP = 625, MOD = {};
  function use(mode) { const m = Base.MODES[mode]; MOD = m && m.sport === 'volley' ? m : {}; G = 820 * (MOD.gravity || 1); TOP = 336 - (MOD.net || 0); BR = 13 * (MOD.ball || 1); JUMP = 625 * (MOD.jump || 1); }

  function playerStats(info) {
    const preset = Base.CHARS[info.char | 0] || {}, b = info.customBuild && info.build ? info.build : null, of = (k) => clamp(b ? 0.84 + (Number(b[k]) || 5) * 0.035 : preset[k] || 1, 0.84, 1.16);
    return { speed: of('speed'), shoot: of('shoot'), steal: of('steal') };
  }
  // Sitio de cada uno en su campo: uno solo, en el centro; dos, uno delante y otro detrás; más, en filas de tres.
  function home(count, i) {
    const n = count / 2, side = i < n ? 0 : 1, k = i % n; if (n === 1) return { side, x: sideX(side, 215), z: 0 }; if (n === 2) return { side, x: sideX(side, k ? 300 : 130), z: k ? 1 : -1 };
    const rows = Math.ceil(n / 3), row = Math.floor(k / 3); return { side, x: sideX(side, 100 + (row + (k % 3) * 0.33) * (290 / rows)), z: (k % 3) - 1 };
  }

  function createGame(o) {
    o = o || {}; use(o.mode); const list = Array.isArray(o.players) && o.players.length >= 2 && o.players.length <= MAX_PLAYERS && o.players.length % 2 === 0 ? o.players : [{ name: 'Jugador', team: 0 }, { name: 'CPU', team: 1 }];
    const players = list.map((raw, i) => { const h = home(list.length, i); return { i, name: String(raw.name || 'Jugador ' + (i + 1)), side: h.side, x: h.x, y: FLOOR, z: h.z, vx: 0, vy: 0, gr: true, f: h.side ? -1 : 1, m: 0, inp: {}, prev: {}, stats: playerStats(raw), buf: null, cd: 0, dive: 0, diveCd: 0, an: 0, at: 9, charged: 0 }; });
    const countdown = o.countdown == null ? 3 : max(0, Number(o.countdown) || 0), secs = o.training ? Infinity : max(10, Number(o.duration) || 60);
    const g = { sport: 'volley', players, scores: [0, 0], ball: { x: NET, y: 200, vx: 0, vy: 0, last: -1, hot: 0, sp: 0 }, phase: countdown > 0 ? 'countdown' : 'play', phaseT: countdown, remaining: secs, duration: secs, training: !!o.training, intro: max(0, Number(o.introSeconds) || 0),
      t: 0, overT: 0, winner: null, overtime: false, ev: [], flash: 0, serve: null, turn: [0, 0], touch: { side: 0, n: 0 }, rally: 0, hits: 0, sup: null, last: null, mode: MOD.name ? o.mode : '' };
    g.wall = o.training ? { n: 0, best: max(0, Number(o.best) || 0), y: 250, kind: '', pts: 0, at: 9, hy: 250, rec: 0 } : null; // entrenar es jugar contra una pared
    setServe(g, g.wall || rnd() < 0.5 ? 0 : 1); return g;
  }
  function setInput(to, s) { if (!to) return; s = s || {}; for (const k of ['l', 'r', 'u', 'd', 'x', 'z', 'c', 'pass']) to[k] = !!s[k]; to.dash = Number(s.dash) || 0; }
  const event = (g, e) => g.ev.push(Object.assign({ sport: 'volley' }, e));

  function setServe(g, side) {
    const n = g.players.length / 2, i = side * n + (g.turn[side]++ % n);
    g.players.forEach((p) => { const h = home(g.players.length, p.i); Object.assign(p, { x: h.x, y: FLOOR, z: h.z, vx: 0, vy: 0, gr: true, f: p.side ? -1 : 1, buf: null, cd: 0, dive: 0, charged: 0, an: 0, at: 9 }); });
    const p = g.players[i]; p.x = side ? RIGHT - 4 : LEFT + 4; g.serve = { i, t: 0 }; g.rally = 0; g.hits = 0; g.touch = { side, n: 0 }; Object.assign(g.ball, { x: p.x + p.f * 15, y: p.y - 52, vx: 0, vy: 0, last: i, hot: 0, sp: 0, free: 0 });
  }

  // ---------------------------------------------------------------- golpes
  // Globo desde donde está el balón hasta `tx`, pasando por una altura máxima. Si cruza la red, sube lo que haga falta.
  function lob(b, tx, apex) {
    const end = FLOOR - 30; apex = min(apex, b.y - 24);
    for (let k = 0; k < 14; k++) {
      const up = sqrt(2 * (b.y - apex) / G), t = up + sqrt(2 * (end - apex) / G), vx = (tx - b.x) / t; b.vx = vx; b.vy = -G * up;
      if (sideOf(b.x) === sideOf(tx)) return; const tn = (NET - b.x) / vx; if (b.y + b.vy * tn + G * tn * tn / 2 < TOP - BR - 12) return; apex -= 22;
    }
  }
  // Remate: recto y rápido hacia el suelo contrario. Si desde ahí no pasa por encima de la red, más largo o un poco más lento.
  function smash(b, tx, side, speed, far) { // `far`: lo más lejos de la red que puede caer
    for (let k = 0; k < 24; k++) {
      const T = abs(tx - b.x) / speed, vx = (tx - b.x) / T, vy = (FLOOR - BR - b.y - G * T * T / 2) / T, tn = (NET - b.x) / vx;
      if (tn <= 0 || b.y + vy * tn + G * tn * tn / 2 < TOP - BR - 3) { b.vx = vx; b.vy = vy; return true; }
      if (abs(tx - NET) < (far ? far - 34 : 380)) tx = sideX(1 - side, abs(tx - NET) + 34); else speed *= 0.93;
    }
    return false;
  }
  const share = (g) => sqrt(g.players.length / 2); // con más gente se toca menos: cada toque llena más
  const aim = (p) => { const fwd = p.side ? p.inp.l : p.inp.r, back = p.side ? p.inp.r : p.inp.l; return fwd ? 1 : back ? -1 : 0; }; // 1: al fondo, -1: corto
  function hit(g, p, kind) {
    const b = g.ball, hard = Math.hypot(b.vx, b.vy) > 520 && b.last >= 0 && g.players[b.last].side !== p.side, foe = 1 - p.side, mates = g.players.length > 2;
    if (g.touch.side !== p.side) g.touch = { side: p.side, n: 0 }; g.touch.n++; g.hits++; const third = g.touch.n >= 3, where = aim(p), was = b.last; b.last = p.i; b.free = 0.1; b.hot = 0; p.cd = 0.3; p.buf = null; p.at = 0; p.m = min(100, p.m + 3.2 * share(g));
    if (p.charged && kind !== 'serve') { p.charged = 0; p.m = 0; p.an = 3; g.sup = { i: p.i, t: 0, dur: 1.35, y0: p.y }; event(g, { e: 'skill', p: p.i, cine: 1 }); return; }
    if (kind === 'serve') { p.an = 6; b.x = p.x + p.f * 12; b.y = p.y - 116; lob(b, sideX(foe, where > 0 ? 360 : where < 0 ? 120 : 170 + rnd() * 170), 176); event(g, { e: 'serve', p: p.i }); return; }
    if (kind === 'hit' && b.y < TOP - 8 && !p.gr) {
      const tx = sideX(foe, where > 0 ? 372 : where < 0 ? 130 : 200 + rnd() * 130);
      if (smash(b, tx, p.side, (820 + min(260, g.rally * 16)) * p.stats.shoot)) { p.an = 3; b.hot = 1; p.m = min(100, p.m + 3 * share(g)); event(g, { e: 'spike', p: p.i }); return; }
    }
    if (kind === 'hit' || third) { p.an = kind === 'hit' ? 2 : 1; lob(b, sideX(foe, where > 0 ? 365 : where < 0 ? 95 : 150 + rnd() * 190), min(230, b.y - 70)); event(g, { e: 'over', p: p.i }); return; }
    // Se queda en casa: la colocación va alta y junto a la red; la recepción sale peor cuanto más fuerte venía el balón.
    const good = kind === 'set', wild = (good ? 14 : hard ? 95 : 34) * (1 + max(0, g.rally - 14) * 0.12) / p.stats.steal, tx = sideX(p.side, mates ? 105 : 112) + (rnd() * 2 - 1) * wild + (hard && !good ? (p.side ? 1 : -1) * rnd() * wild * 0.7 : 0);
    p.an = good ? 2 : 1; lob(b, tx, good ? 150 : hard ? 190 : 205); event(g, { e: good ? 'vset' : 'bump', p: p.i, hard: hard ? 1 : 0, from: was });
  }

  function award(g, side, why, who) {
    if (g.phase !== 'play') return; g.scores[side]++; const mine = who >= 0 && g.players[who].side === side, i = mine ? who : g.players.find((p) => p.side === side).i, ace = why === 'in' && g.hits <= 1;
    const kind = why === 'out' ? 'out' : why === 'net' ? 'net' : g.ball.sp ? 'super' : ace ? 'ace' : g.ball.wall ? 'wall' : g.ball.hot ? 'spike' : 'point'; g.last = { side, i, kind, own: mine ? 0 : 1, x: g.ball.x };
    for (const p of g.players) p.m = min(100, p.m + (p.side === side ? 8 : 6)); event(g, { e: 'score', volley: true, side, scorer: i, own: mine ? 0 : 1, ace: ace && mine ? 1 : 0, hot: kind === 'spike' || kind === 'ace' || kind === 'wall' ? 1 : 0, special: kind === 'super' });
    g.flash = 1; const last = g.overtime || (g.remaining <= 0 && g.scores[0] !== g.scores[1]); g.phase = 'scored'; g.phaseT = POINT_T; if (last) { g.winner = g.scores[0] > g.scores[1] ? 0 : 1; g.done = true; } else if (g.remaining <= 0) { g.overtime = true; event(g, { e: 'overtime' }); }
  }

  // ---------------------------------------------------------------- la pared del entrenamiento
  // Está donde iría la red y lleva su línea pintada: por encima, punto y el balón vuelve; por debajo, solo rebota.
  const DIANA = 27;
  function wallHit(g) {
    const b = g.ball, w = g.wall; b.x = NET - BR; if (b.y > TOP) { b.vx = -abs(b.vx) * 0.3; b.hot = 0; b.sp = 0; return; }
    const p = g.players[0], sup = b.sp, bull = !sup && abs(b.y - w.y) < DIANA + 4, fast = b.hot && !sup; w.kind = sup ? 'super' : bull ? 'diana' : 'wall'; w.pts = sup ? 5 : bull ? 3 : 1; w.at = 0; w.hy = b.y;
    w.n += w.pts; if (w.n > w.best) { w.best = w.n; w.rec = 1; } p.m = min(100, p.m + (bull ? 12 : 3)); b.sp = 0; b.wall = 0; b.free = 0.05; g.touch = { side: 0, n: 0 };
    // Vuelve cerca de ti al principio; cuanto más aguantas, más lejos y más rápido.
    const far = min(330, 90 + g.rally * 7), tx = clamp(p.x + (rnd() * 2 - 1) * far, LEFT + 34, NET - 70); lob(b, tx, sup ? 120 : fast ? b.y - 26 : 165 + min(75, g.rally * 1.6)); b.hot = fast ? 1 : 0;
    if (bull) { const y = w.y; do w.y = 212 + rnd() * 96; while (abs(w.y - y) < 24); }
    event(g, { e: 'wallhit', kind: w.kind, pts: w.pts, n: w.n, best: w.best, x: NET - BR, y: w.hy });
  }
  function wallEnd(g) { const w = g.wall; g.last = { side: 0, i: 0, kind: 'miss', own: 1, x: g.ball.x }; g.phase = 'scored'; g.phaseT = POINT_T + 0.35; g.ball.sp = 0; event(g, { e: 'wallend', n: w.n, rec: w.rec }); }

  // Cuándo y dónde llega el balón a una altura (bajando). null si ya no llega.
  function reach(b, y) { const d = b.vy * b.vy + 2 * G * (y - b.y); if (d < 0) return null; const t = (-b.vy + sqrt(d)) / G; return t < 0 ? null : { t, x: b.x + b.vx * t }; }

  function movePlayer(g, p, dt) {
    const q = p.inp, a = (q.r ? 1 : 0) - (q.l ? 1 : 0), top = 262 * p.stats.speed * (MOD.speed || 1); if (MOD.charge && g.phase === 'play' && !g.serve) p.m = min(100, p.m + MOD.charge * dt); p.cd = max(0, p.cd - dt); p.diveCd = max(0, p.diveCd - dt); p.at += dt; p.charged = max(0, p.charged - dt); if (p.buf && (p.buf.t -= dt) <= 0) p.buf = null;
    if (g.serve && g.serve.i === p.i) { p.vx = 0; return; }
    if (q.dash && !p.dashed && p.gr && p.diveCd <= 0) { p.dive = 0.4; p.diveCd = 1; p.vx = Math.sign(q.dash) * 540; p.f = Math.sign(q.dash); p.an = 5; p.at = 0; event(g, { e: 'dive', p: p.i }); } p.dashed = q.dash ? 1 : 0; q.dash = 0;
    if (p.dive > 0) { p.dive -= dt; p.vx *= Math.pow(0.12, dt); } else { const goal = a * top * (p.gr ? 1 : 0.8), k = (p.gr ? 1900 : 900) * dt; p.vx += clamp(goal - p.vx, -k, k); p.f = p.side ? -1 : 1; }
    p.x = clamp(p.x + p.vx * dt, p.side ? NET + 22 : 12, p.side ? W - 12 : NET - 22);
    if (!p.gr) { p.vy += PG * dt; p.y += p.vy * dt; if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.gr = true; } }
  }
  const jump = (g, p) => { if (!p.gr || p.dive > 0) return false; p.gr = false; p.vy = -JUMP; event(g, { e: 'jump', p: p.i }); return true; };
  function buttons(g, p) {
    const q = p.inp, was = p.prev, on = (k) => q[k] && !was[k], b = g.ball;
    if (g.serve && g.serve.i === p.i) { if (g.serve.t > 0.25 && (on('c') || on('x') || on('u') || on('z') || on('pass'))) { g.serve = null; hit(g, p, 'serve'); } }
    else {
      if (on('z') && p.m >= 100) { p.charged = 4; event(g, { e: 'charge', p: p.i }); }
      if (on('u')) jump(g, p);
      if (on('x') || on('pass')) p.buf = { k: 'set', t: 0.24 };
      if (on('c')) { // si el balón va a pasar por encima, salta solo a por él
        const s = 0.24, bx = b.x + b.vx * s, by = b.y + b.vy * s + G * s * s / 2; p.buf = { k: 'hit', t: 0.24 };
        if (p.gr && by < TOP + 6 && by > 175 && abs(bx - p.x - p.vx * s) < 74 && jump(g, p)) p.buf.t = 0.6;
      }
    }
    p.prev = Object.assign({}, q);
  }

  // ¿Quién toca el balón en este instante? Primero quien ha pulsado; si no, quien esté debajo lo recibe solo.
  function touches(g) {
    const b = g.ball; if (b.sp || b.free > 0) return; const here = sideOf(b.x); if (g.touch.side === here && g.touch.n >= 3) return; let auto = null; // ya han dado los tres toques: si no cruza, es punto
    for (const p of g.players) {
      if (p.side !== here || p.cd > 0) continue; const dx = b.x - p.x, up = p.y - b.y, wide = p.dive > 0 ? 66 : 38;
      if (p.buf && abs(dx) < 54 && up > 26 && up < 158) { if (p.buf.k === 'hit' && !p.gr && b.y > TOP - 8 && p.vy < -120) continue; return hit(g, p, p.buf.k); }
      if (abs(dx) < wide && up < 74 && up > -14 && b.vy > -60) { const d = abs(dx); if (!auto || d < auto.d) auto = { p, d }; }
    }
    if (auto) hit(g, auto.p, 'bump');
  }
  function blocks(g) {
    const b = g.ball; if (b.sp || !b.hot || b.last < 0) return; const from = g.players[b.last].side;
    for (const p of g.players) if (p.side !== from && !p.gr && abs(p.x - NET) < 74 && abs(b.x - p.x) < 24 && p.y - b.y > 58 && p.y - b.y < 146) {
      b.vx *= -0.5; b.vy = -40 - rnd() * 120; b.x = sideX(p.side, 14); b.last = p.i; b.hot = 0; b.wall = 1; b.free = 0.12; p.an = 4; p.at = 0; p.cd = 0.3; g.touch = { side: 1 - p.side, n: 0 }; p.m = min(100, p.m + 8); g.hits++; event(g, { e: 'vblock', p: p.i, target: from }); return;
    }
  }

  function step(g, dt) {
    use(g.mode); dt = clamp(Number(dt) || DT, 0, 0.05); g.t += dt; g.flash = max(0, g.flash - dt * 1.4); g.ev = g.ev.slice(-24); const b = g.ball;
    if (g.phase === 'over') { g.overT += dt; return; }
    if (g.phase === 'countdown') { g.phaseT -= dt; for (const p of g.players) p.prev = Object.assign({}, p.inp); if (g.phaseT <= 0) { g.phase = 'play'; g.phaseT = 0; event(g, { e: 'kickoff' }); } return; }
    if (g.sup) { // el súper: todo se para, el jugador sube y remata un balón que nadie puede tocar
      const s = g.sup, p = g.players[s.i]; s.t += dt; const u = min(1, s.t / 0.5); p.gr = false; p.vy = 0; p.vx = 0; p.y = s.y0 + (FLOOR - 150 - s.y0) * u * (2 - u); b.x += (p.x + p.f * 14 - b.x) * min(1, dt * 12); b.y += (p.y - 128 - b.y) * min(1, dt * 12); b.vx = b.vy = 0; for (const q of g.players) q.prev = Object.assign({}, q.inp);
      if (s.t >= s.dur) { g.sup = null; p.an = 3; p.at = 0; b.last = p.i; smash(b, sideX(1 - p.side, 150 + rnd() * 200), p.side, 1050, RIGHT - NET - 20); // el súper nunca se va fuera
        b.sp = 1; b.hot = 1; event(g, { e: 'spike', p: p.i, special: 1 }); } return;
    }
    const live = g.phase === 'play'; for (const p of g.players) { movePlayer(g, p, dt); if (live) buttons(g, p); }
    if (g.serve) { const p = g.players[g.serve.i]; g.serve.t += dt; b.x = p.x + p.f * 15; b.y = p.y - 52 - abs(Math.sin(g.serve.t * 5)) * 9; if (g.serve.t > 3) { g.serve = null; hit(g, p, 'serve'); } return; } // mientras se saca, el reloj espera
    if (live) { g.rally += dt; if (!g.training && !g.overtime) g.remaining = max(0, g.remaining - dt); b.free = max(0, (b.free || 0) - dt); }
    const x0 = b.x; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (g.wall) { g.wall.at += dt; if (live && b.x >= NET - BR && b.vx > 0) wallHit(g); else if (b.x > NET - BR) b.x = NET - BR; }
    if ((x0 - NET) * (b.x - NET) <= 0 && x0 !== b.x) { if (b.y > TOP - 4 + (b.sp ? 30 : 0)) { b.x = x0 < NET ? NET - BR : NET + BR; b.vx *= -0.22; b.hot = 0; } else if (b.y > TOP - BR && !b.sp) { // (el súper no se frena por rozar la cinta)
        b.vy = -abs(b.vy) * 0.4; b.hot = 0; } if (sideOf(b.x) !== sideOf(x0)) { g.touch = { side: sideOf(b.x), n: 0 }; b.wall = 0; } }
    if (live) { blocks(g); touches(g); }
    if (b.y >= FLOOR - BR) {
      b.y = FLOOR - BR; if (live) { const s = sideOf(b.x), by = b.last >= 0 ? g.players[b.last].side : 0; event(g, { e: 'land', x: b.x, hard: b.hot }); if (g.wall) wallEnd(g); else if (b.x < LEFT - 8 || b.x > RIGHT + 8) award(g, 1 - by, 'out', b.last); else award(g, 1 - s, by === s && g.touch.side === s && g.touch.n ? 'net' : 'in', b.last); b.sp = 0; }
      b.vy *= -0.45; b.vx *= 0.6; b.hot = 0; if (abs(b.vy) < 40) b.vy = 0;
    }
    if (g.phase === 'scored') { g.phaseT -= dt; if (g.phaseT <= 0) { if (g.done) { g.phase = 'over'; g.overT = 0; } else { g.phase = 'play'; if (g.wall) { g.wall.n = g.wall.rec = 0; g.wall.at = 9; } setServe(g, g.last.side); } } }
  }

  // ---------------------------------------------------------------- máquina
  const LEVEL = [null, { err: 58, wait: 0.36, set: 0.35, wall: 0, dive: 0, slow: 0.8 }, { err: 30, wait: 0.2, set: 0.65, wall: 0.4, dive: 0.4, slow: 1 }, { err: 11, wait: 0.07, set: 0.85, wall: 0.75, dive: 0.9, slow: 1 }];
  function newAI(v, style) {
    const n = Number(v), ai = { difficulty: Number.isFinite(n) ? clamp(Math.round(n), 0, 3) : 2, seen: '', wait: 0, off: 0 }, q = style && style.sharp;
    if (q) { const u = 1 - q; ai.sharp = q; ai.L = { err: 26 * u, wait: 0.16 * u, set: 1 - 0.3 * u, wall: 1 - 0.6 * u, dive: 1 - 0.4 * u, slow: 1 }; } // rival listo (Supervivencia)
    return ai;
  }
  function aiStep(g, i, ai) {
    use(g.mode); const p = g.players[i]; if (!p || !ai) return; const L = ai.L || LEVEL[ai.difficulty], q = {}; if (!L || (g.phase !== 'play' && g.phase !== 'scored')) { setInput(p.inp, {}); return; } const b = g.ball, h = home(g.players.length, i), go = (x, slack) => { if (abs(x - p.x) > (slack || 9)) { if (x < p.x) q.l = 1; else q.r = 1; } };
    if (g.serve) { if (g.serve.i === i) { if (ai.wait <= 0) ai.wait = 0.7 + rnd() * 0.7; if (g.serve.t > ai.wait) { q.c = !p.prev.c; if (rnd() < 0.5) q[rnd() < 0.5 ? 'l' : 'r'] = 1; } } else go(h.x); setInput(p.inp, q); return; }
    const key = b.last + ':' + g.hits; if (ai.seen !== key) { ai.seen = key; ai.wait = b.last === i ? 0.05 : (L.wait + max(0, g.rally - 8) * 0.012) * (0.7 + rnd() * 0.6); ai.off = (rnd() * 2 - 1) * L.err * (b.hot ? 1.9 : 1) * (1 + max(0, g.rally - 6) * 0.07); ai.set = rnd() < L.set; ai.wall = rnd() < L.wall; ai.dive = rnd() < L.dive; ai.aim = rnd(); }
    ai.wait -= DT; if (ai.wait > 0 || b.sp) { if (!b.sp) go(h.x, 60); setInput(p.inp, q); return; }
    const low = reach(b, FLOOR - 58), mine = low && sideOf(low.x) === p.side && low.x > LEFT - 30 && low.x < RIGHT + 30, n = g.touch.side === p.side ? g.touch.n : 0, mates = g.players.filter((o) => o.side === p.side), last = b.last;
    // Va a por ella quien la tenga más cerca; si hay compañeros, no la misma persona que la acaba de tocar.
    const chaser = mine && mates.filter((o) => mates.length === 1 || o.i !== last || !n).reduce((a, o) => (!a || abs(o.x - low.x) < abs(a.x - low.x) ? o : a), null);
    if (chaser === p) {
      const high = reach(b, 238), strike = n >= 1 && high && abs(high.x - NET) < 250 && sideOf(high.x) === p.side && (n >= 2 || !ai.set || abs(high.x - NET) < 80);
      if (strike) { const x = high.x - p.f * 12 + ai.off * 0.5; go(x, 7); if (p.gr && high.t < 0.27 && high.t > 0.05) { q.c = !p.prev.c; if (p.m >= 100 && !p.charged) q.z = !p.prev.z; } else if (!p.gr) { q.l = q.r = 0; if (ai.sharp && ai.aim < ai.sharp) { const foe = g.players.find((o) => o.side !== p.side); q[(abs(foe.x - NET) > 240) === !p.side ? 'l' : 'r'] = 1; } else if (ai.aim < 0.35) q[p.side ? 'l' : 'r'] = 1; else if (ai.aim < 0.6) q[p.side ? 'r' : 'l'] = 1; } }
      else {
        go(low.x + ai.off * 0.55, 8); const near = abs(low.x - p.x), run = 250 * p.stats.speed * low.t;
        if (ai.dive && p.gr && low.t < 0.45 && near > run + 24 && near < run + 170) { q.dash = low.x > p.x ? 1 : -1; ai.dive = false; }
        if (low.t < 0.2 && near < 46 && n < 2 && ai.set && !b.hot) q.x = !p.prev.x; else if (n >= 2 && low.t < 0.2) q.c = !p.prev.c;
      }
    } else {
      const foe = g.players.find((o) => o.side !== p.side && !o.gr && abs(o.x - NET) < 170 && abs(o.x - b.x) < 80), front = mates.reduce((a, o) => (abs(o.x - NET) < abs(a.x - NET) ? o : a)) === p, danger = !mine && g.touch.side !== p.side && g.touch.n >= 1;
      if (front && ai.wall && danger) { go(sideX(p.side, 34)); if (foe && p.gr && abs(p.x - NET) < 70 && b.y < TOP) { q.u = !p.prev.u; } } else go(mine ? sideX(p.side, p.z < 0 ? 95 : 180) : h.x + ai.off * 0.3, 14);
    }
    if (L.slow < 1 && Math.floor(g.t * 8 + i) % 5 === 0) q.l = q.r = 0; setInput(p.inp, q);
  }

  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  function snapshot(g) {
    use(g.mode); const b = g.ball, fall = !g.serve && !g.sup && g.phase === 'play' ? reach(b, FLOOR - BR) : null;
    const s = { sport: 'volley', t: r2(g.t), ph: g.phase, pt: r2(g.phaseT), ot: g.overT, sc: g.scores.slice(), w: g.winner, tm: g.remaining, md: g.mode, intro: g.phase === 'countdown' && g.intro && g.phaseT > 3 ? 1 : 0, tp: g.phase === 'countdown' ? 1 : 0, overtime: g.overtime ? 1 : 0, flash: r2(g.flash),
      p: g.players.map((p) => ({ x: r1(p.x), y: r1(p.y), z: p.z, vx: Math.round(p.vx), vy: Math.round(p.vy), f: p.f, side: p.side, m: Math.round(p.m), an: p.an, at: r2(min(9, p.at)), gr: p.gr ? 1 : 0, dv: p.dive > 0 ? 1 : 0, ch: p.charged > 0 ? 1 : 0 })),
      b: { x: r1(b.x), y: r1(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), o: b.last, hot: b.hot ? 1 : 0, sp: b.sp ? 1 : 0 }, land: fall ? Math.round(fall.x) : null, sv: g.serve ? g.serve.i : -1, tc: [g.touch.side, g.touch.n], lp: g.last, su: g.sup ? { i: g.sup.i, t: r2(g.sup.t), d: g.sup.dur } : null, ev: g.ev.slice() };
    if (g.wall) s.wl = Object.assign({}, g.wall, { at: r2(g.wall.at) }); g.ev = []; return s;
  }
  function skipIntro(g) { if (g.phase === 'countdown' && g.phaseT > 3) g.phaseT = 3; }

  // ================================================================ dibujo
  const TAU = Math.PI * 2, HF = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', trail = []; let smoothX = NET;
  const oval = (x, a, b, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, TAU); x.fill(); };
  const poly = (x, pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); };
  const grad = (x, y0, y1, cs) => { const g = x.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; };
  function palm(x, a, b, k, t, flip) {
    x.save(); x.translate(a, b); x.scale(flip ? -k : k, k); const sw = Math.sin(t * 0.9 + a) * 4; x.lineCap = 'round'; x.strokeStyle = '#8a5a30'; x.lineWidth = 15; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(8, -90, 38 + sw, -168); x.stroke(); x.strokeStyle = 'rgba(60,30,10,.35)'; x.lineWidth = 2; for (let i = 1; i < 11; i++) { const u = i / 11, c = 2 * u * (1 - u) * 8 + u * u * 38, d = -2 * u * (1 - u) * 90 - u * u * 168; x.beginPath(); x.moveTo(c - 7, d); x.lineTo(c + 7, d + 3); x.stroke(); }
    x.translate(38 + sw, -170); for (let i = 0; i < 7; i++) { const an = -2.95 + i * 0.47 + Math.sin(t * 1.3 + i) * 0.04, l = 86 - abs(i - 3) * 4, ex = Math.cos(an) * l, ey = Math.sin(an) * l * 0.7 + 28; x.fillStyle = i % 2 ? '#1f8a4c' : '#2bab5e'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(ex * 0.5, ey - 46, ex, ey); x.quadraticCurveTo(ex * 0.45, ey - 22, 0, 0); x.fill(); } for (const [c, d] of [[-5, 4], [6, 5], [0, 9]]) oval(x, c, d, 6, 6, '#6b4020'); x.restore();
  }
  function parasol(x, a, b, c, k) { x.save(); x.translate(a, b); x.scale(k, k); x.strokeStyle = '#f5ead2'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -62); x.stroke(); for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#fff' : c; x.beginPath(); x.moveTo(0, -84); x.quadraticCurveTo(-46 + i * 15.4, -78, -46 + i * 15.4, -54); x.lineTo(-46 + (i + 1) * 15.4, -54); x.quadraticCurveTo(-46 + (i + 1) * 15.4, -78, 0, -84); x.fill(); } oval(x, 6, 1, 30, 5, 'rgba(120,70,20,.25)'); x.restore(); }
  function beach(x, t, cheer, c0, c1, v, solo) {
    const END = solo ? NET : RIGHT, X0 = v.X0, X1 = v.X1, Y0 = v.Y0, Y1 = v.Y1, w = X1 - X0; x.fillStyle = grad(x, Math.min(-60, Y0), 268, ['#1467cf', '#4bb4f7', '#ffe9c0']); x.fillRect(X0, Y0, w, 270 - Y0);
    const sx = 742, sy = 96, g = x.createRadialGradient(sx, sy, 10, sx, sy, 190); g.addColorStop(0, 'rgba(255,248,200,.95)'); g.addColorStop(0.25, 'rgba(255,236,150,.45)'); g.addColorStop(1, 'rgba(255,236,150,0)'); x.fillStyle = g; x.fillRect(sx - 190, sy - 190, 380, 360); oval(x, sx, sy, 34, 34, '#fff3b0');
    for (let i = 0; i < 6; i++) { const span = w + 300, a = X0 - 150 + ((i * 263 + t * (5 + i % 3 * 2)) % span + span) % span, b = 46 + (i * 47) % 120, k = 0.7 + (i % 3) * 0.25; for (const [p, q, r] of [[0, 0, 22], [24, 5, 17], [-24, 6, 16], [8, -11, 17]]) oval(x, a + p * k, b + q * k, r * 1.5 * k, r * 0.72 * k, 'rgba(255,255,255,.82)'); }
    poly(x, [[X0, 268], [X0, 236], [X0 + 90, 214], [X0 + 190, 238], [X0 + 260, 228], [X0 + 380, 268]], '#5aa8b8'); poly(x, [[X1 - 330, 268], [X1 - 210, 232], [X1 - 120, 246], [X1, 216], [X1, 268]], '#6fb7bf');
    x.fillStyle = grad(x, 266, 336, ['#0d5cb8', '#18a0d8', '#7ff0e2']); x.fillRect(X0, 266, w, 72); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; for (let r = 0; r < 4; r++) { x.beginPath(); for (let a = X0 - 40 + ((t * (9 + r * 4)) % 60); a < X1; a += 60) { const b = 276 + r * 13; x.moveTo(a, b); x.quadraticCurveTo(a + 10, b - 4, a + 22, b); } x.stroke(); }
    const bo = 260 + Math.sin(t * 0.12) * 90; poly(x, [[bo - 26, 274], [bo + 28, 274], [bo + 18, 285], [bo - 18, 285]], '#fff'); poly(x, [[bo, 270], [bo, 224], [bo + 25, 268]], '#ff6b57'); poly(x, [[bo - 3, 270], [bo - 3, 232], [bo - 20, 268]], '#fff');
    x.fillStyle = grad(x, 326, Y1, ['#ffe9b4', '#f6cf82', '#dda04e']); x.beginPath(); x.moveTo(X0, Y1); x.lineTo(X0, 332); for (let a = X0; a <= X1 + 20; a += 20) x.lineTo(a, 330 + Math.sin(a * 0.03 + t * 0.8) * 3); x.lineTo(X1, Y1); x.fill(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 4; x.beginPath(); for (let a = X0; a <= X1 + 20; a += 20) { const y = 329 + Math.sin(a * 0.03 + t * 0.8) * 3; a === X0 ? x.moveTo(a, y) : x.lineTo(a, y); } x.stroke();
    if (window.Light && Light.level) { // camino del sol en el agua, espuma, ondas de la arena y sombra de las palmeras
      x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const q = (i * 7919 % 1000) / 1000, y = 270 + (i * 104729 % 997) / 997 * 56, sp = 24 + (y - 270) * 1.9, a = sx + (q - 0.5) * 2 * sp; x.globalAlpha = 0.25 + 0.6 * abs(Math.sin(t * 2.2 + i * 1.9)); x.fillStyle = '#fff3c4'; x.fillRect(a - 7, y, 6 + q * 16, 1.7); }
      for (const [u, l] of [[-0.5, 420], [-0.2, 500], [0.12, 470], [0.42, 420]]) { const r = x.createRadialGradient(sx, sy, 30, sx, sy, l); r.addColorStop(0, 'rgba(255,240,180,.22)'); r.addColorStop(1, 'rgba(255,240,180,0)'); x.globalAlpha = 1; x.fillStyle = r; const an = Math.PI / 2 + u + Math.sin(t * 0.2 + u * 9) * 0.04; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(an - 0.09) * l, sy + Math.sin(an - 0.09) * l); x.lineTo(sx + Math.cos(an + 0.09) * l, sy + Math.sin(an + 0.09) * l); x.fill(); } x.restore();
      x.lineWidth = 2; for (let r = 0; r < 9; r++) { const y = 420 + r * r * 1.7 + r * 7; if (y > Y1) break; x.strokeStyle = r % 2 ? 'rgba(150,88,24,.17)' : 'rgba(255,248,214,.4)'; x.beginPath(); for (let a = X0; a <= X1; a += 26) x.lineTo(a, y + Math.sin(a * 0.022 + r * 2.1) * (2 + r * 0.6)); x.stroke(); }
      for (const a of [X0 + 70, X1 - 70]) { x.save(); x.translate(a, 440); x.transform(1, 0, a < NET ? 1.6 : -1.6, 0.3, 0, 0); x.fillStyle = 'rgba(96,44,16,.2)'; x.fillRect(-7, -150, 13, 150); for (let i = 0; i < 7; i++) { x.save(); x.translate(0, -150); x.rotate(-2.9 + i * 0.47); x.beginPath(); x.ellipse(42, 0, 44, 11, 0, 0, TAU); x.fill(); x.restore(); } x.restore(); }
    }
    for (const [a, c, k] of [[X0 + 46, '#ff5a6b', 1], [X1 - 58, '#2f8bff', 1], [NET - 8, '#ffb52e', 0.9]]) parasol(x, a, 372, c, k);
    // Gradas de madera con la afición de cada equipo
    for (const s of solo ? [0] : [0, 1]) for (let r = 0; r < 3; r++) {
      const y = 356 + r * 17, a0 = s ? NET + 62 : 84, a1 = s ? 876 : NET - 78; x.fillStyle = r % 2 ? '#b87a44' : '#c98c54'; x.fillRect(a0 - r * 8, y, a1 - a0 + r * 16, 14); x.fillStyle = 'rgba(70,35,10,.28)'; x.fillRect(a0 - r * 8, y + 11, a1 - a0 + r * 16, 3);
      for (let i = 0, a = a0 + 8; a < a1 - 4; a += 21, i++) { const h = Math.sin(i * 12.9898 + r * 78.2 + s * 5) * 43758.5, q = h - Math.floor(h), up = abs(Math.sin(t * (5 + q * 2) + i * 1.7 + r)) * (2 + cheer * 13), yy = y - up, team = s ? c1 : c0, col = q < 0.6 ? team.c1 : q < 0.8 ? team.c2 : ['#ffffff', '#ffd34d', '#ff8fb3'][i % 3], skin = ['#f2c79a', '#c98a5a', '#8a5636', '#e7b083'][Math.floor(q * 40) % 4]; if (cheer > 0.25 || q > 0.86) { x.strokeStyle = skin; x.lineWidth = 3.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(a - 6, yy - 8); x.lineTo(a - 9, yy - 23); x.moveTo(a + 6, yy - 8); x.lineTo(a + 9, yy - 23); x.stroke(); } x.fillStyle = col; x.beginPath(); x.roundRect(a - 7, yy - 13, 14, 16, 5); x.fill(); oval(x, a, yy - 19, 6, 6.6, skin); x.fillStyle = q < 0.3 ? '#2c1b12' : q < 0.55 ? '#7a4a22' : col; x.beginPath(); x.arc(a, yy - 20.5, 6.2, Math.PI, TAU); x.fill(); }
    }
    palm(x, X0 + 30, 432, 1.18, t, false); palm(x, X1 - 26, 430, 1.1, t + 2, true);
    if (typeof window !== 'undefined' && window.Xmas && window.Xmas.active()) window.Xmas.garland(x, t, X0, X1, 34, 18);
    // Pista: cinta azul sobre la arena, con algo de fondo
    const far = FLOOR - 42, near = FLOOR + 30; poly(x, [[LEFT + 26, far], [END - (solo ? -30 : 26), far], [END + (solo ? -30 : 16), near], [LEFT - 16, near]], 'rgba(255,244,206,.55)'); for (let i = 0; i < 90; i++) { const a = X0 + (i * 7919 % 1000) / 1000 * w, b = 412 + (i * 104729 % 997) / 997 * (Y1 - 412); oval(x, a, b, 5 + i % 5, 1.8, i % 2 ? 'rgba(180,120,50,.2)' : 'rgba(255,255,255,.35)'); }
    x.strokeStyle = '#1b6fe0'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath(); x.moveTo(LEFT + 26, far); x.lineTo(END - (solo ? -30 : 26), far); x.lineTo(END + (solo ? -30 : 16), near); x.lineTo(LEFT - 16, near); x.closePath(); x.stroke();
  }
  function net(x, front, shake) {
    const HI = FLOOR - TOP, a = [NET + 13, FLOOR - 42], b = [NET - 13, FLOOR + 30], post = (p, h) => { x.lineCap = 'round'; x.strokeStyle = '#8f1d2e'; x.lineWidth = 9; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0], p[1] - h); x.stroke(); x.strokeStyle = '#ff5a6b'; x.lineWidth = 4; x.beginPath(); x.moveTo(p[0] - 1.5, p[1]); x.lineTo(p[0] - 1.5, p[1] - h); x.stroke(); };
    if (!front) { oval(x, a[0], a[1], 13, 4, 'rgba(110,60,10,.35)'); post(a, HI + 4); return; }
    const s = Math.sin(shake * 40) * shake * 5, ta = a[1] - HI, tb = b[1] - HI, low = 62; x.save(); poly(x, [[a[0] + s, ta], [b[0] + s, tb], [b[0], b[1] - low], [a[0], a[1] - low]], 'rgba(20,40,90,.22)'); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.1; x.beginPath(); for (let i = 0; i <= 6; i++) { const u = i / 6, px = a[0] + (b[0] - a[0]) * u, y0 = ta + (tb - ta) * u, y1 = a[1] - low + (b[1] - a[1]) * u; x.moveTo(px + s, y0); x.lineTo(px, y1); } for (let i = 1; i < 7; i++) { const u = i / 7; x.moveTo(a[0] + s * (1 - u), ta + (a[1] - low - ta) * u); x.lineTo(b[0] + s * (1 - u), tb + (b[1] - low - tb) * u); } x.stroke();
    x.strokeStyle = '#ffd34d'; x.lineWidth = 7; x.lineCap = 'butt'; x.beginPath(); x.moveTo(a[0] + s, ta); x.lineTo(b[0] + s, tb); x.stroke(); x.restore(); oval(x, b[0], b[1], 13, 4, 'rgba(110,60,10,.35)'); post(b, HI + 4);
  }
  // El muro: se ve su cara un poco de lado, con la línea de la red y la diana pintadas.
  function drawWall(x, w, t) {
    const h = 372, a = [NET + 30, FLOOR - 42], b = [NET - 30, FLOOR + 30], thick = 64, hit = clamp(1 - w.at / 0.35, 0, 1), at = (u, y) => [a[0] + (b[0] - a[0]) * u, y + (u - 7 / 12) * 72];
    oval(x, b[0] + 48, b[1] + 1, 76, 9, 'rgba(110,60,10,.35)');
    poly(x, [[b[0], b[1] - h], [a[0], a[1] - h], [a[0] + thick, a[1] - h], [b[0] + thick, b[1] - h]], '#ffe3a3');
    x.fillStyle = grad(x, b[1] - h, b[1], ['#d9662f', '#b04a22']); x.fillRect(b[0], b[1] - h, thick, h); x.strokeStyle = 'rgba(90,30,10,.35)'; x.lineWidth = 2; x.beginPath(); for (let r = 1; r < 15; r++) { const y = b[1] - h + r * 25; x.moveTo(b[0], y); x.lineTo(b[0] + thick, y); for (let k = r % 2 ? 16 : 40; k < thick; k += 48) { x.moveTo(b[0] + k, y); x.lineTo(b[0] + k, y - 25); } } x.stroke();
    poly(x, [[b[0], b[1] - h], [a[0], a[1] - h], a, b], grad(x, a[1] - h, b[1], ['#2f8bff', '#1b5fd0'])); const p0 = at(0, TOP), p1 = at(1, TOP); poly(x, [p0, p1, b, a], 'rgba(8,24,70,.38)');
    x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'butt'; x.beginPath(); x.moveTo(p0[0], p0[1]); x.lineTo(p1[0], p1[1]); x.stroke();
    x.save(); x.beginPath(); [[b[0], b[1] - h], [a[0], a[1] - h], a, b].forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.clip();
    const disc = (y, r, c) => { x.save(); x.transform(-0.68, 0.82, 0, 1, NET, y); x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.restore(); }, k = 1 + Math.sin(t * 5) * 0.05;
    disc(w.y, DIANA * k, '#fff'); disc(w.y, DIANA * 0.72 * k, '#ff3b52'); disc(w.y, DIANA * 0.42 * k, '#fff'); disc(w.y, DIANA * 0.2 * k, '#ff3b52');
    if (hit > 0) { x.globalAlpha = hit * 0.8; disc(w.hy, 14 + (1 - hit) * (w.kind === 'wall' ? 34 : 90), w.kind === 'wall' ? '#ffffff' : '#ffd34d'); } x.restore();
  }
  // Marcador del entrenamiento: puntos de esta tanda, récord y la barra de la súper.
  function wallHud(x, w, m, mid, top) {
    x.save(); x.fillStyle = 'rgba(8,24,60,.82)'; x.beginPath(); x.roundRect(mid - 118, top, 236, 66, 16); x.fill(); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const put = (a, label, n, c) => { x.font = '700 13px ' + HF; x.fillStyle = '#b9cdf5'; x.fillText(label, a, top + 19); x.font = 'italic 800 32px ' + HF; x.fillStyle = c; x.fillText(String(n), a, top + 48); }; put(mid - 58, 'PUNTOS', w.n, '#fff'); put(mid + 58, 'RÉCORD', w.best, '#ffd34d');
    x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(mid - 104, top + 54, 208, 6, 3); x.fill(); if (m > 2) { x.fillStyle = m >= 100 ? '#ffd34d' : '#4db4ff'; x.beginPath(); x.roundRect(mid - 104, top + 54, 2.08 * m, 6, 3); x.fill(); } x.restore();
  }
  function drawBall(x, b, look, t) {
    const v = Math.hypot(b.vx, b.vy), C = typeof window !== 'undefined' && window.Cosmetics; trail.push({ x: b.x, y: b.y }); if (trail.length > (b.hot ? 16 : 9)) trail.splice(0, trail.length - (b.hot ? 16 : 9));
    if (trail.length > 1 && abs(trail[0].x - b.x) > 420) trail.length = 0; if (C && look.trail && v > 60 && !b.hot) C.trail(x, look.trail, trail, 1); else if (b.hot) for (let i = 1; i < trail.length; i++) { const u = i / trail.length; x.globalAlpha = u * 0.75; oval(x, trail[i].x, trail[i].y, 3 + u * (b.sp ? 19 : 11), 3 + u * (b.sp ? 19 : 11), b.sp ? (i % 2 ? '#ffe98a' : '#ff8a1a') : '#ffffff'); } x.globalAlpha = 1;
    x.save(); x.translate(b.x, b.y); if (C && look.ball && C.ball(x, look.ball, BR + 1, t)) { x.restore(); return; }
    x.rotate(b.x * 0.03); x.beginPath(); x.arc(0, 0, BR, 0, TAU); x.fillStyle = '#ffd83d'; x.fill(); x.save(); x.clip(); for (let i = 0; i < 3; i++) { x.rotate(TAU / 3); x.fillStyle = '#1f6fe0'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(9, -7, 16, -3); x.lineTo(15, 8); x.quadraticCurveTo(8, 1, 0, 0); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(8, 1, 15, 8); x.lineTo(11, 13); x.quadraticCurveTo(7, 5, 0, 0); x.fill(); } x.restore();
    x.strokeStyle = '#17305e'; x.lineWidth = 1.6; x.beginPath(); x.arc(0, 0, BR, 0, TAU); x.stroke(); x.restore(); oval(x, b.x - 4, b.y - 5, 4, 3, 'rgba(255,255,255,.6)');
  }
  // Brazos de cada gesto: [mano cercana, mano lejana]
  function hands(p, ph) {
    const u = min(1, p.at / 0.32), ease = Math.sin(u * Math.PI); if (p.at < 0.34) { if (p.an === 1) return [[30, -52 - ease * 16], [27, -50 - ease * 16]]; if (p.an === 2) return [[13, -112 - ease * 12], [3, -112 - ease * 12]]; if (p.an === 3 || p.an === 6) return [[-8 + u * 44, -126 + u * u * 62], [16 - u * 22, -98 + u * 46]]; if (p.an === 4) return [[19, -124], [7, -124]]; }
    if (p.dv) return [[44, -62], [40, -58]]; if (!p.gr) return p.vy < 0 || p.at > 0.34 ? [[-9, -120], [18, -104]] : null; return ph === 'play' && abs(p.vx) < 30 ? [[25, -56], [19, -54]] : null;
  }
  const WORD = { super: '¡SÚPER REMATE!', ace: '¡SAQUE DIRECTO!', wall: '¡BLOQUEO!', spike: '¡REMATE!', out: '¡FUERA!', net: '¡PUNTO!', point: '¡PUNTO!' };
  const title = (x, a, b, text, size, sub, k) => { x.save(); x.translate(a, b); x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.font = 'italic 800 ' + size + 'px ' + HF; x.lineWidth = size * 0.17; x.strokeStyle = '#0a1c4e'; x.strokeText(text, 0, 0); x.fillStyle = '#ffd34d'; x.fillText(text, 0, 0); if (sub) { x.font = '800 ' + size * 0.42 + 'px ' + HF; x.lineWidth = size * 0.1; x.strokeText(sub, 0, size * 0.48); x.fillStyle = '#fff'; x.fillText(sub, 0, size * 0.48); } x.restore(); };

  // `view.clean`: solo la jugada, sin marcador ni letreros (para el anuncio).
  function drawScene(x, view, dt) {
    use(view.s.md); const s = view.s, info = view.info || [], t = view.t || s.t || 0, RR = window.R, scr = RR.view, n = s.p.length; dt = dt || 0.016; if (window.Light) Light.use('volley'); RR.setHype(s); RR.updateFx(dt); if (s.ph === 'play') RR.endCelebrations();
    if (s.ph === 'countdown' && s.intro && info.length) { RR.drawIntro(x, { s, info, t, h2h: view.h2h, venue: view.venue, skipHint: view.skipHint }, 3); return; }
    const b = s.b, me = view.you >= 0 && s.p[view.you], wl = s.wl, z0 = wl ? min(1.15, scr.VW / (scr.portrait ? 596 : 530)) : scr.portrait ? 0.8 : 1, half = scr.VW / 2 / z0, want = clamp(me && n > 2 ? b.x * 0.6 + me.x * 0.4 : b.x * 0.75 + (me ? me.x * 0.25 : NET * 0.25), half - 60, W + 60 - half); if (abs(want - smoothX) > 500) smoothX = want; smoothX += (want - smoothX) * (1 - Math.exp(-dt * 4)); scr.fx = scr.portrait && !wl ? smoothX : NET; const C = wl ? (scr.portrait ? 250 : 290) : scr.fx; // contra la pared, la cámara mira solo tu lado
    RR.worldIn(x); x.save(); const su = s.su, sp = su && s.p[su.i], v = { X0: C - half - 40, X1: C + half + 40, Y0: FLOOR - (FLOOR + scr.yo) / z0 - 40, Y1: FLOOR + (scr.VH - scr.yo - FLOOR) / z0 + 40 }; if (z0 !== 1 || wl) { x.translate(scr.fx, FLOOR); x.scale(z0, z0); x.translate(-C, -FLOOR); } // en vertical se aleja un poco: hay que ver los dos campos
    if (sp || (view.replay && !scr.portrait)) { const u = sp ? clamp(min(su.t / 0.35, (su.d - su.t) / 0.2), 0, 1) : 1, z = 1 + 0.5 * u, cx = sp ? sp.x : clamp(b.x, 330, 630), cy = sp ? sp.y - 60 : 330; x.translate(C, 300); x.scale(z, z); x.translate(-(C + (cx - C) * u), -(300 + (cy - 300) * u)); }
    if (RR.fx.shake > 0 && RR.opts.shake) x.translate((rnd() - 0.5) * RR.fx.shake, (rnd() - 0.5) * RR.fx.shake);
    const col = (i) => RR.teamColors(info[i] || {}); beach(x, t, s.flash || 0, col(0), col(n / 2), v, !!wl); const floorOf = (z) => FLOOR + (n > 2 ? z * 17 : 0);
    if (s.land != null && !b.sp) { const out = s.land < LEFT - 8 || s.land > RIGHT + 8, pulse = 1 + Math.sin(t * 9) * 0.12; x.strokeStyle = out ? '#e8203f' : '#1b6fe0'; x.lineWidth = 3.5; x.beginPath(); x.ellipse(s.land, FLOOR + 2, 24 * pulse, 7 * pulse, 0, 0, TAU); x.stroke(); oval(x, s.land, FLOOR + 2, 7, 2.4, out ? '#e8203f' : '#1b6fe0'); }
    if (wl) drawWall(x, wl, t); else net(x, false, 0); const sh = clamp(1 - (FLOOR - b.y) / 420, 0.35, 1); oval(x, b.x, FLOOR + 3, BR * sh, 4 * sh, 'rgba(90,50,10,.4)'); const size = n > 4 ? 0.84 : 1;
    s.p.map((p, i) => i).filter((i) => !wl || !s.p[i].side).sort((a, c) => s.p[a].z - s.p[c].z).forEach((i) => {
      const p = s.p[i], fy = floorOf(p.z), mood = s.ph === 'over' && s.w != null ? (s.w === p.side ? 'joy' : 'sad') : s.ph === 'scored' && s.lp ? (s.lp.side === p.side ? 'joy' : 'sad') : ''; oval(x, p.x, fy + 1.5, 25 * size, 5, 'rgba(90,50,10,.38)');
      if (n > 2 || view.you === i || view.two === i) { x.strokeStyle = view.you === i ? '#ffd34d' : view.two === i ? '#5dc8ff' : col(p.side ? n / 2 : 0).c1; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, fy + 1.5, 30 * size, 7.5, 0, 0, TAU); x.stroke(); }
      if (p.ch) { const g = x.createRadialGradient(p.x, p.y - 55, 8, p.x, p.y - 55, 80); g.addColorStop(0, 'rgba(255,220,80,.7)'); g.addColorStop(1, 'rgba(255,160,20,0)'); x.fillStyle = g; x.fillRect(p.x - 80, p.y - 135, 160, 160); }
      x.save(); x.translate(p.x, p.y + fy - FLOOR); x.scale(size, size); if (p.dv) { x.translate(0, -10); x.rotate(p.f * 0.75); } x.translate(-p.x, -FLOOR); const sprite = { x: p.x, y: FLOOR, vx: p.gr ? p.vx : 0, vy: p.vy, f: p.f, gr: true };
      RR.drawPlayer(x, sprite, info[i] || {}, t, { noShadow: true, noTag: !!sp || !!view.replay || !!view.clean || (n > 8 && view.you !== i), you: view.replay ? 0 : view.you === i ? 1 : view.two === i ? 2 : 0, pose: RR.poseOf('v' + i), mood: mood && p.gr ? mood : '', hands: mood && p.gr ? null : sp && su.i === i ? [[-16, -130], [20, -112]] : hands(p, s.ph), legs: p.gr ? null : [0.5, -0.85] }); x.restore();
      if (sp && su.i === i) { x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = '#ffd34d'; x.lineWidth = 3; for (let k = 0; k < 22; k++) { const an = k / 22 * TAU + su.t * 1.4, r = 78 + (k % 3) * 12; x.globalAlpha = 0.5; x.beginPath(); x.moveTo(p.x + Math.cos(an) * r, p.y - 60 + Math.sin(an) * r); x.lineTo(p.x + Math.cos(an) * (r + 46), p.y - 60 + Math.sin(an) * (r + 46)); x.stroke(); } x.restore(); }
    });
    const look = (info[b.o] && info[b.o].customization) || {}; if (wl) drawBall(x, b, look, t); else if (abs(b.x - NET) < 40 && b.y > TOP - 60) { drawBall(x, b, look, t); net(x, true, s.flash || 0); } else { net(x, true, 0); drawBall(x, b, look, t); }
    if (wl && wl.at < 0.8 && wl.kind) { const u = wl.at / 0.8; x.globalAlpha = min(1, (1 - u) * 2); title(x, NET - 74, wl.hy - 18 - u * 34, wl.kind === 'super' ? '¡PAREDÓN!' : wl.kind === 'diana' ? '¡DIANA!' : '+1', wl.kind === 'wall' ? 26 : 34, wl.kind === 'wall' ? '' : '+' + wl.pts, 1 + max(0, 0.15 - wl.at) * 3); x.globalAlpha = 1; }
    s.p.forEach((p, i) => (!wl || !p.side) && RR.drawEmote(x, i, p.x, max(90, p.y - 170), 1)); RR.drawFx(x); x.restore(); if (window.Light) Light.finish(x);
    RR.viewIn(x); const VW = scr.VW, VH = scr.VH, ui = min(1, VW / 700); if (view.clean) return;
    const nm = (i) => String((info[i] || {}).name || '').replace(/\s*\(CPU\)/, '').toUpperCase();
    if (view.replay) { RR.replayTag(x, t); return; }
    const hud = { p: s.p, sc: s.sc, t: Number.isFinite(s.tm) ? s.tm : 0, tr: !Number.isFinite(s.tm), ot: s.overtime, ph: s.ph }; if (wl) wallHud(x, wl, s.p[0].m, scr.VW / 2, scr.portrait ? 58 : 10); else { RR.drawTension(x, hud); RR.drawHUD(x, hud, info, { sport: MOD.name ? MOD.name.toUpperCase() : 'VOLEIBOL', gold: 'PUNTO DE ORO · QUIEN LO GANE, GANA', t, you: view.you }); } RR.viewIn(x); const mid = VW / 2, ty = scr.portrait ? max(190, scr.yo - 10) : VH * 0.29;
    // Toques que lleva cada campo: tres puntos, para saber cuándo hay que pasarla
    if (s.ph === 'play' && s.sv < 0 && !su) { const y = scr.portrait ? 146 : s.overtime ? 112 : 84, on = s.tc[1]; for (let i = 0; i < 3; i++) { oval(x, mid - 22 + i * 22, y, 7.5, 7.5, 'rgba(8,24,60,.75)'); if (i < on) oval(x, mid - 22 + i * 22, y, 5.4, 5.4, on === 3 ? '#ff5a6b' : '#ffd34d'); } }
    if (su) title(x, mid, ty, '¡SÚPER REMATE!', 56 * ui, nm(su.i), 1); else if (wl && s.ph === 'scored') title(x, mid, ty, wl.rec ? '¡NUEVO RÉCORD!' : '¡AL SUELO!', 54 * ui, wl.n === 1 ? '1 punto' : wl.n + ' puntos', 1);
    else if (s.ph === 'scored' && s.lp) { const a = (POINT_T - s.pt) / 0.18; title(x, mid, ty, WORD[s.lp.kind], 62 * ui, s.lp.own ? '' : nm(s.lp.i), 1 + max(0, 1 - a) * 0.7); }
    else if (s.ph === 'play' && view.two && s.sv <= 1) title(x, mid, ty, 'SACA ' + nm(s.sv), 40 * ui, '', 1);
    else if (s.ph === 'play' && s.sv === view.you && view.you >= 0) title(x, mid, ty, '¡TE TOCA SACAR!', 40 * ui, 'Pulsa REMATAR', 1);
    if (s.ph === 'countdown') { x.fillStyle = 'rgba(0,0,0,.34)'; x.fillRect(0, 0, VW, VH); title(x, mid, VH / 2 + 20, String(max(1, Math.ceil(s.pt))), 92, wl ? 'Que no toque el suelo · La diana vale 3' : MOD.name ? MOD.text : n > 4 ? n / 2 + ' CONTRA ' + n / 2 : '', wl || MOD.name ? min(1, VW / 780) : 1); }
    if (s.ph === 'over') { x.fillStyle = 'rgba(0,0,0,.36)'; x.fillRect(0, 0, VW, VH); title(x, mid, VH / 2, '¡FINAL!', 72 * ui, '', 1); }
  }

  const SPAN = (side) => [side ? NET + 22 : 12, side ? W - 12 : NET - 22]; // por dónde puede ir cada equipo
  return { SPAN, W, H, DT, FLOOR, NET, TOP: 336, LEFT, RIGHT, createGame, step, snapshot, setInput, newAI, aiStep, skipIntro, drawScene, reach, MAX_PLAYERS };
});
