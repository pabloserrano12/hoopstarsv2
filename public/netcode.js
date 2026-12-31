/* Partidos online fluidos aunque la conexión no sea buena.
   - Los demás y el balón se pintan con un retraso muy pequeño, entre dos fotogramas ya recibidos: así no van a tirones.
   - Tu jugador responde al momento: se mueve aquí con las mismas cuentas que el servidor y, cuando llega la respuesta, se corrige poco a poco.
   - La barra del tiro cuenta desde que pulsas aquí: sueltas en lo verde y en el servidor también es lo verde.
   Quien manda sigue siendo el servidor. Los tiempos van en segundos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'), require('./football.js'), require('./volley.js'), require('./turbo.js'));
  else root.Netcode = factory(root.Sim, root.FootballSim, root.VolleySim, root.TurboSim);
})(typeof self !== 'undefined' ? self : this, function (Sim, Football, Volley, Turbo) {
  'use strict';
  const { min, max, abs, sign, exp } = Math, clamp = (v, a, b) => min(b, max(a, v)), W = Sim.W, FLOOR = Sim.FLOOR, SHOT_V = 620, JUMP_V = 640;

  /* Turbogol va demasiado rápido para enseñar el pasado: con cada respuesta se rehace aquí todo el partido hasta ahora mismo,
     con lo que has pulsado tú desde entonces y lo último que pulsaban los demás. Lo que falle se corrige poco a poco. */
  function turboAhead(you, mode) {
    let cars = null, ball = null, at = 0, seen = [], off = null; const log = [[0, {}]], EASE = 11;
    const run = (from, to, keys) => { for (let t = from; t < to - 1e-6;) { const dt = min(1 / 60, to - t); t += dt; for (let i = 0; i < cars.length; i++) Turbo.moveCar(cars[i], i === you ? mine(t) : keys[i], dt); Turbo.moveBall(ball, dt); if (ball.x < -90 || ball.x > Turbo.W + 90) { ball.x = clamp(ball.x, -90, Turbo.W + 90); ball.vx = 0; } for (const c of cars) Turbo.touch(c, ball); } };
    const mine = (t) => { let k = log.length - 1; while (k > 0 && log[k][0] > t) k--; return log[k][1]; }, still = (s) => s.hold || s.ph === 'countdown' || s.ph === 'over';
    function base(s, now, ahead) {
      Turbo.use(s.md || mode); const was = cars && cars.length === s.p.length ? { c: cars.map((c) => [c.x, c.y, c.a]), b: [ball.x, ball.y] } : null; cars = s.p.map(Turbo.carOf); ball = { x: s.b.x, y: s.b.y, vx: s.b.vx, vy: s.b.vy, r: s.b.r }; seen = s.p.map((p) => Turbo.unpack(p.k)); at = now;
      if (!still(s)) run(now - ahead, now, seen); if (!was) { off = { c: cars.map(() => [0, 0, 0]), b: [0, 0] }; return; }
      const jump = (o, dx, dy) => { o[0] += dx; o[1] += dy; if (Math.hypot(o[0], o[1]) > 170) o[0] = o[1] = 0; }; cars.forEach((c, i) => { jump(off.c[i], was.c[i][0] - c.x, was.c[i][1] - c.y); const d = off.c[i][2] + was.c[i][2] - c.a; off.c[i][2] = d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; }); jump(off.b, was.b[0] - ball.x, was.b[1] - ball.y);
    }
    function keys(q, now) { log.push([now, Turbo.keys(q)]); while (log.length > 2 && log[1][0] < now - 1) log.shift(); }
    function view(s, now) {
      Turbo.use(s.md || mode); const dt = clamp(now - at, 0, 0.25); if (!still(s)) run(at, at + dt, seen); at = now; const k = exp(-dt * EASE); for (const o of [...off.c, off.b]) for (let i = 0; i < o.length; i++) o[i] *= k;
      return Object.assign({}, s, { p: s.p.map((p, i) => { const c = cars[i], o = off.c[i]; return Object.assign({}, p, { x: c.x + o[0], y: c.y + o[1], a: c.a + o[2], f: c.f, vx: c.vx, vy: c.vy, bo: c.bo, gr: c.gr, m: c.m }); }), b: Object.assign({}, s.b, { x: ball.x + off.b[0], y: ball.y + off.b[1], vx: ball.vx, vy: ball.vy, r: ball.r }) });
    }
    return { base, keys, view };
  }

  function create({ players, you, sport, mode }) {
    const buf = [], late = [], hist = [], pings = [], none = { l: false, r: false, u: false, d: false };
    let last = null, offset = null, delay = 0.09, ballLag = 0.09, rtt = 0.08, heard = 0, gap = 1 / 30, inp = none, me = null, swipe = -9, held = 0;
    const fast = sport === 'turbo' ? turboAhead(you, mode) : null, solo = !fast && you >= 0 && players[you] && players.length <= 4 ? (sport === 'football' ? Football : sport === 'volley' ? Volley : Sim).createGame({ players: players.map((p) => Object.assign({}, p)), duration: 60, countdown: 3 }).players[you].stats : null;
    const predicts = !!solo, holds = (b) => !!b && you >= 0 && (sport === 'football' ? b.owner : b.h) === you; // en voleibol nadie lleva el balón

    // ---- lo que llega
    function snap(s, n, now) {
      const at = Number.isFinite(n) ? n / 60 : last ? last.at + gap : now; if (last && at <= last.at) { if (last.at - at > 5) { buf.length = 0; late.length = 0; } else return; }
      if (last) gap += (clamp(at - last.at, 1 / 60, 0.2) - gap) * 0.1; heard = now; last = { s, at }; buf.push(last); if (buf.length > 40) buf.shift();
      late.push([now, now - at]); while (late.length && now - late[0][0] > 3) late.shift();
      const l = late.map((q) => q[1]).sort((a, b) => a - b); offset = l[0]; const want = clamp(gap * 1.25 + (l[Math.floor(l.length * 0.92)] - l[0]), 0.035, 0.28); delay += (want - delay) * (want > delay ? 0.25 : 0.02);
      if (fast) fast.base(s, now, clamp((you >= 0 ? rtt : 0) + now - at - offset, 0, 0.3)); // lo que tarda en ir y volver, más lo que se haya retrasado
      if (me) correct(s, now);
    }
    function pong(ms) { pings.push(clamp(ms / 1000, 0, 2)); if (pings.length > 5) pings.shift(); rtt = pings.slice().sort((a, b) => a - b)[pings.length >> 1]; }

    // ---- mi jugador
    const mod = (s) => s.rl || Sim.MODES[s.md || mode] || {};
    // ¿Se puede mover por su cuenta ahora mismo? En las jugadas especiales, golpes y saques manda solo el servidor.
    const free = (s) => { const p = s.p[you]; return s.ph === 'play' && !s.hold && p && !s.sp && !s.su && !s.cn && !p.ss && !p.du && !p.ao && !p.sn && !p.kd && !p.dv && !(sport === 'volley' && s.sv === you); };
    function correct(s, now) {
      const p = s.p[you]; if (!p || !free(s) || !hist.length) return; const t = now - rtt - 0.012; let k = hist.length - 1; while (k > 0 && hist[k].t > t) k--; const a = hist[k], b = hist[k + 1], u = b ? clamp((t - a.t) / (b.t - a.t || 1), 0, 1) : 0, ex = p.x - (b ? a.x + (b.x - a.x) * u : a.x), ey = sport === 'football' ? p.y - (b ? a.y + (b.y - a.y) * u : a.y) : 0;
      const far = abs(ex) > 110 || abs(ey) > 110, f = far ? 1 : 0.22; if (far) { me.vx = p.vx || 0; me.vy = sport === 'football' ? p.vy || 0 : me.vy; }
      me.x += ex * f; if (sport === 'football') me.y += ey * f; for (const h of hist) { h.x += ex * f; h.y += ey * f; }
    }
    function input(s, dash, now) {
      held = 0; if (fast) return fast.keys(s, now); const was = inp; inp = s; if (!me || !last || !free(last.s)) return; const p = last.s.p[you];
      if (sport === 'basketball') {
        if (s.x && !was.x && !p.b && !p.sh && !p.sn && now - swipe > 0.85) swipe = now; // el gesto de robar sale al pulsar
        const M = mod(last.s), ground = me.y >= FLOOR - 0.5 && !me.jump && now - (me.landed || -9) > 0.02;
        if (dash && ground && now - (me.dashAt || -9) > 1.1 && !p.sh) { me.dash = 0.2; me.dashDir = p.iv ? -dash : dash; me.dashAt = now; }
        if (s.u && !was.u && ground && (p.gr || me.landed)) {
          if (!p.b) me.jump = { at: now, vy: -JUMP_V * solo.jump * (M.jump || 1) };
          else if (!p.sh && abs(Sim.HOOPS[sideOf()].cx - me.x) > 172 && !last.s.wd) { me.jump = { at: now, vy: -SHOT_V * solo.jump * (M.jump || 1), shot: true }; me.vx *= 0.4; me.dash = 0; }
        }
        if (!s.u && was.u && me.jump && me.jump.shot && !me.jump.off) { me.jump.off = max(now, me.jump.at + 0.06); held = me.jump.off - me.jump.at; }
      }
    }
    // Lo que acompaña a cada pulsación: qué instante del partido se estaba viendo y cuánto se mantuvo el tiro.
    function stamp(now) { const o = {}; if (last && !fast) o.a = Math.round((now - offset - delay) * 60); if (held) o.h = Math.round(held * 1000); return o; }
    const sideOf = () => (players.length === 4 ? you >> 1 : you);
    function walk(dt, now) {
      const s = last.s, p = s.p[you], ax = (inp.r ? 1 : 0) - (inp.l ? 1 : 0), ay = (inp.d ? 1 : 0) - (inp.u ? 1 : 0), M = mod(s);
      if (sport === 'football') {
        const m = Math.hypot(ax, ay) || 1, top = 205 * solo.speed * (M.speed || 1), acc = 1050 * solo.speed * (M.speed || 1) * (M.grip || 1);
        if (ax || ay) { me.vx += ax / m * acc * dt; me.vy += ay / m * acc * dt; } else { const k = Math.pow(M.grip ? 0.62 : 0.08, dt); me.vx *= k; me.vy *= k; }
        const v = Math.hypot(me.vx, me.vy); if (v > top) { me.vx *= top / v; me.vy *= top / v; } const B = Football.BOUNDS; me.x += me.vx * dt; me.y += me.vy * dt; if (B) { me.x = clamp(me.x, B[0], B[2]); me.y = clamp(me.y, B[1], B[3]); } if (ax) me.f = ax; else me.f = p.f; return;
      }
      if (sport === 'volley') {
        const air = !p.gr, goal = ax * 262 * solo.speed * (M.speed || 1) * (air ? 0.8 : 1), k = (air ? 900 : 1900) * dt; me.vx += clamp(goal - me.vx, -k, k); const B = Volley.SPAN(p.side); me.x = clamp(me.x + me.vx * dt, B[0], B[1]); me.y = p.y; me.f = p.f; return;
      }
      const dir = ax * (p.iv ? -1 : 1), J = me.jump, air = !!J || !p.gr && !me.landed, top = 235 * solo.speed * (p.b ? 0.93 : 1) * (p.fk ? 0.3 : 1) * (p.sl ? 0.5 : 1) * (p.sa ? 0.65 : 1) * (M.speed || 1);
      if (me.dash > 0) { me.dash -= dt; me.vx = me.dashDir * 560 * max(0.9, solo.speed); me.f = me.dashDir; }
      else { const goal = dir * top * (air ? (p.sh || (J && J.shot) ? 0.3 : 0.8) : 1), k = (air ? 1200 : 3400 * (M.grip || 1)) * dt; me.vx += clamp(goal - me.vx, -k, k); if (dir && !(p.sh || (J && J.shot))) me.f = dir; else me.f = p.f; }
      me.x = clamp(me.x + me.vx * dt, 26, W - 26);
      if (J) {
        J.vy += Sim.G * (M.gravity || 1) * dt; me.y += J.vy * dt; if (J.shot && !J.off && now - J.at > 1.35) J.off = now;
        const lost = now - J.at > rtt + 0.3 && !J.seen; if (p.gr === 0 || p.sh) J.seen = true;
        if (me.y >= FLOOR || lost) { me.y = lost ? p.y : FLOOR; me.jump = null; me.landed = lost ? 0 : now; }
      } else if (me.landed && now - me.landed < rtt + 0.1 && !p.gr) me.y = FLOOR; // aquí ya ha caído; al servidor le falta un poco
      else { me.landed = 0; me.y += (p.y - me.y) * (1 - exp(-dt * 26)); }
    }

    // ---- lo que se pinta
    const between = (t) => { let k = buf.length - 1; while (k > 0 && buf[k].at > t) k--; const a = buf[k], b = buf[k + 1]; return { a: a.s, b: b && b.s, u: b ? clamp((t - a.at) / (b.at - a.at || 1), 0, 1) : 0, over: b ? 0 : clamp(t - a.at, 0, 0.09) }; };
    const mix = (a, b, u, over, jump) => { const o = Object.assign({}, a); if (b) { if (abs(b.x - a.x) < jump && abs(b.y - a.y) < jump) { o.x = a.x + (b.x - a.x) * u; o.y = a.y + (b.y - a.y) * u; } else if (u > 0.5) { o.x = b.x; o.y = b.y; } } else if (over) { o.x = a.x + (a.vx || 0) * over; o.y = a.y + (a.gr === 1 || a.h >= 0 ? 0 : (a.vy || 0) * over); } return o; };
    function view(now, dt) {
      if (!last) return null; if (fast) return fast.view(last.s, now); const t = now - offset, q = between(t - delay), L = last.s, out = Object.assign({}, q.a, { ev: L.ev }), ok = predicts && free(L), mine = holds(L.b);
      out.p = q.a.p.map((p, i) => mix(p, q.b && q.b.p[i], q.u, q.over, 140));
      if (q.a.keepers) out.keepers = q.a.keepers.map((p, i) => mix(p, q.b && q.b.keepers && q.b.keepers[i], q.u, 0, 140));
      const want = mine ? gap : delay; ballLag += clamp(want - ballLag, -dt * 0.35, dt * 0.35); const w = between(t - ballLag); out.b = mix(w.a.b, w.b && w.b.b, w.u, w.a.b.h >= 0 ? 0 : w.over, 200); if (q.a.b.h !== w.a.b.h && w.a.b.h !== you) out.b.h = q.a.b.h;
      if (you >= 0 && L.p[you]) {
        const p = L.p[you]; if (!me) me = { x: p.x, y: p.y, vx: 0, vy: 0, f: p.f, dash: 0, jump: null, landed: 0 };
        if (ok) { for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) walk(min(left, 1 / 120), now); hist.push({ t: now, x: me.x, y: me.y }); while (hist.length > 2 && hist[1].t < now - 1.5) hist.shift(); }
        else { const k = 1 - exp(-dt * 26); hist.length = 0; me.jump = null; me.landed = 0; me.dash = 0; if (abs(p.x - me.x) > 140 || abs(p.y - me.y) > 160) { me.x = p.x; me.y = p.y; } else { me.x += (p.x - me.x) * k; me.y += (p.y - me.y) * k; } me.vx = p.vx || 0; me.vy = p.vy || 0; me.f = p.f; }
        const o = out.p[you] = Object.assign({}, p, { x: me.x, y: me.y, f: me.f });
        if (ok) {
          if (sport !== 'volley') o.vx = Math.round(me.vx); if (sport === 'football') o.vy = Math.round(me.vy); if (me.dash > 0) o.dh = 1; const J = me.jump;
          if (sport === 'basketball') { if (now - swipe < 0.25) o.sl = 1; if (J) { o.gr = 0; o.vy = Math.round(J.vy); if (J.shot) { const h = now - J.at; o.sh = p.sh || 1; o.st = h; o.sm = J.off ? -1 : clamp(0.5 + 0.5 * Math.sin(h * 2.6), 0, 1); if (!(p.sg > 0)) o.sg = greenSize(abs(Sim.HOOPS[sideOf()].cx - me.x)); } } else if (me.landed) { o.gr = 1; o.vy = 0; o.sh = 0; o.sm = -1; } }
        }
        if (mine) { const dx = me.x - p.x, dy = sport === 'football' ? me.y - p.y : 0; out.b = Object.assign({}, L.b, { x: L.b.x + dx, y: L.b.y + dy }); }
      }
      return out;
    }
    const greenSize = (d) => { const b = clamp(0.22 - d * 0.00025, 0.08, 0.22); return clamp(b * (d > W * 0.42 ? 0.82 : 1), 0.065, 0.22); };
    // Calidad de la señal: de 0 (sin señal) a 4 barras.
    function signal(now) { const jit = delay - gap * 1.25, ms = Math.round(rtt * 1000), quiet = heard && now - heard > 1.2; return { ms, bars: quiet ? 0 : ms < 90 && jit < 0.05 ? 4 : ms < 160 && jit < 0.09 ? 3 : ms < 280 && jit < 0.16 ? 2 : 1 }; }
    return { snap, pong, input, stamp, view, signal, get last() { return last && last.s; }, get delay() { return delay; }, get rtt() { return rtt; } };
  }
  // Calidad sin partido delante (carreras): solo con los tiempos de ida y vuelta.
  const barsOf = (ms, quiet) => (quiet ? 0 : ms < 90 ? 4 : ms < 160 ? 3 : ms < 280 ? 2 : 1);
  return { create, barsOf };
});
