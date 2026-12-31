/* Mundo de la pista: objetos (muelles, plataformas, portales...) y ataques de los jefes. Solo lógica, sin dibujo.
   Un partido lleva `g.world` cuando tiene trampas; sim.js lo llama en cada paso. Lo usan los jefes y las pistas creadas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.World = factory();
})(this, function () {
  const W = 960, FLOOR = 470, PH = 86, BR = 13, MAX = 18;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d), rnd = Math.random;
  // Tipos de objeto que se pueden colocar en una pista. `floor`: va pegado al suelo.
  const KINDS = {
    spring: { g: 'move', mv: true, name: 'Muelle', icon: '🌀', floor: true, w: 62, text: 'Lanza hacia arriba. En el aire puedes tirar o machacar.' },
    platform: { g: 'move', mv: true, name: 'Plataforma', icon: '🟦', w: 150, min: 80, max: 260, text: 'Súbete para tirar desde lo alto.' },
    ice: { g: 'floor', name: 'Hielo', icon: '🧊', floor: true, w: 170, min: 80, max: 400, text: 'Aquí no se frena.' },
    mud: { g: 'floor', name: 'Barro', icon: '🟤', floor: true, w: 140, min: 80, max: 300, text: 'Te frena a la mitad.' },
    belt: { g: 'floor', name: 'Cinta', icon: '➡️', floor: true, w: 180, min: 100, max: 400, dir: true, text: 'Te arrastra hacia un lado.' },
    bumper: { g: 'ball', mv: true, name: 'Rebotador', icon: '🔴', w: 52, text: 'El balón sale disparado al tocarlo.' },
    wall: { g: 'ball', mv: true, name: 'Panel', icon: '🧱', w: 90, min: 40, max: 200, text: 'Tapa el paso del balón, pero no el tuyo.' },
    portal: { g: 'move', name: 'Portales', icon: '🟣', w: 50, pair: true, text: 'Lo que entra por uno sale por el otro.' },
    laser: { g: 'trap', name: 'Láser', icon: '⚡', floor: true, w: 26, text: 'Se enciende cada pocos segundos. Si te da, pierdes el balón.' },
    orb: { g: 'prize', mv: true, name: 'Energía', icon: '⭐', w: 36, text: 'Cógela y tu SUPER sube un tercio.' },
    cloud: { g: 'move', mv: true, name: 'Nube', icon: '☁️', w: 130, min: 80, max: 220, text: 'Se deshace al poco de pisarla y luego vuelve.' },
    fan: { g: 'move', floor: true, name: 'Ventilador', icon: '🌬️', w: 90, min: 60, max: 180, text: 'Salta encima y el aire te sube. También levanta el balón suelto.' },
    bubble: { g: 'move', mv: true, name: 'Burbuja', icon: '🫧', w: 170, min: 110, max: 280, text: 'Dentro casi no hay gravedad: caes muy despacio.' },
    turbo: { g: 'floor', floor: true, name: 'Acelerador', icon: '⏩', w: 130, min: 80, max: 260, text: 'Písalo y corres mucho más durante un segundo.' },
    gate: { g: 'ball', mv: true, name: 'Muro fantasma', icon: '👻', w: 100, min: 40, max: 200, text: 'Aparece y desaparece. Tira cuando no esté.' },
    magnet: { g: 'ball', mv: true, name: 'Imán', icon: '🧲', w: 56, text: 'Atrae el balón cuando nadie lo tiene.' },
    gold: { g: 'ball', mv: true, name: 'Anillo de oro', icon: '🟡', w: 84, text: 'Si tu tiro lo atraviesa y entra, vale un punto más.' },
    flame: { g: 'trap', floor: true, name: 'Llamarada', icon: '🔥', w: 70, text: 'Sale fuego cada pocos segundos. Sáltala.' },
    hammer: { g: 'trap', name: 'Péndulo', icon: '🔨', w: 60, text: 'Se balancea de lado a lado. Si te da, pierdes el balón.' },
    bolt: { g: 'prize', mv: true, name: 'Zapatillas rápidas', icon: '👟', w: 36, text: 'Quien las coge corre más durante cinco segundos.' },
    flake: { g: 'prize', mv: true, name: 'Copo helado', icon: '❄️', w: 36, text: 'Quien lo coge congela un momento a sus rivales.' },
  };
  const GROUPS = { move: 'Para moverse', floor: 'Suelos', ball: 'Para el balón', trap: 'Trampas', prize: 'Premios' };
  // El péndulo cuelga de su sitio y se mueve solo con el tiempo.
  const swing = (it, t) => { const a = Math.sin(t * 1.9 + (it.ox == null ? it.x : it.ox) * 0.01) * 1.05; return [it.x + Math.sin(a) * 170, it.y + Math.cos(a) * 170]; };
  const gateOn = (t, x) => (t + x * 0.003) % 4.4 < 2.4, flameAt = (t, x) => (t + x * 0.005) % 3.6;
  // Deja una pista creada por alguien en valores que siempre se pueden jugar.
  function cleanItem(v) {
    const D = v && KINDS[v.k]; if (!D) return null;
    const w = num(Math.round(v.w), D.min || D.w, D.max || D.w, D.w), o = { k: v.k, x: Math.round(num(v.x, 60, W - 60, W / 2)), y: D.floor ? FLOOR : Math.round(num(v.y, 90, FLOOR - 40, 300)), w };
    if (D.dir) o.dir = v.dir === -1 ? -1 : 1;
    if (D.pair) { o.x2 = Math.round(num(v.x2, 60, W - 60, W - o.x)); o.y2 = Math.round(num(v.y2, 90, FLOOR - 40, o.y)); }
    if (v.k === 'hammer') o.y = clamp(v.y == null ? 250 : o.y, 215, 260);
    if (v.mv && D.mv) { o.mv = { dx: Math.round(num(v.mv.dx, 0, 220, 0)), dy: D.floor ? 0 : Math.round(num(v.mv.dy, 0, 120, 0)), sp: num(v.mv.sp, 0.3, 3, 1) }; if (!o.mv.dx && !o.mv.dy) delete o.mv; }
    return o;
  }
  const cleanItems = (list) => (Array.isArray(list) ? list.slice(0, MAX).map(cleanItem).filter(Boolean) : []);

  function create(spec) {
    spec = spec || {};
    const w = { items: [], hazards: [], t: 0, boss: null, seq: 0, cast: null, effects: [], base: spec.rules || {} };
    const live = (it) => { const o = Object.assign({ id: ++w.seq, ox: it.x, oy: it.y, pt: 0, on: 1, at: 0 }, it); return o; };
    w.setItems = (list) => { w.items = cleanItems(list).map(live); };
    w.setItems(spec.items);

    // Un golpe: aturde, tira el balón y deja un respiro antes del siguiente.
    w.hit = (g, p, from, look) => {
      if ((p.safeT || 0) > 0 || p.special) return false;
      p.safeT = 1.7; p.stunT = Math.max(p.stunT, 0.75); p.shoot = null; p.dunkT = 0; p.fakeT = 0; p.dashT = 0;
      p.vx = (p.x >= from ? 1 : -1) * 190; p.vy = -260; p.ground = false;
      const b = g.ball;
      if (b.held === p.i) { p.ball = false; b.held = -1; b.x = p.x; b.y = p.y - PH; b.py = b.y; b.vx = (rnd() - 0.5) * 240; b.vy = -340; b.flight = false; b.live = false; b.shotBy = -1; b.sup = false; b.noPickT = 0.45; b.noPickPlayer = p.i; }
      g.ev.push({ e: 'hurt', p: p.i, x: p.x, y: p.y - 60, look });
      return true;
    };
    const targets = (g) => (w.boss ? [g.players[0]] : g.players);
    w.add = (h) => { h.id = ++w.seq; h.t = 0; w.hazards.push(h); return h; };

    w.step = (g, dt) => {
      const free = !g.special && g.phase !== 'over';
      w.t += dt;
      for (const p of g.players) { p.slip = 1; p.slow = 1; p.safeT = Math.max(0, (p.safeT || 0) - dt); p.airT = p.ground ? 0 : Math.max(0, (p.airT || 0) - dt); p.portT = Math.max(0, (p.portT || 0) - dt); p.rushT = Math.max(0, (p.rushT || 0) - dt); if (p.rushT > 0) p.slow = 1.5; }
      if (g.ball.held >= 0) g.ball.gold = 0;
      g.ball.portT = Math.max(0, (g.ball.portT || 0) - dt);
      for (const it of w.items) {
        const px = it.x; it.at = Math.max(0, it.at - dt);
        if (it.mv) { it.x = clamp(it.ox + Math.sin(w.t * it.mv.sp) * it.mv.dx, 30, W - 30); it.y = it.oy + Math.sin(w.t * it.mv.sp + 0.9) * it.mv.dy; }
        const dx = it.x - px;
        if (it.k === 'laser') { it.pt = (w.t + it.ox * 0.004) % 4.2; it.on = it.pt > 3.1 ? 1 : 0; it.warn = !it.on && it.pt > 2.3 ? 1 : 0; }
        if (['orb', 'bolt', 'flake'].includes(it.k) && !it.on && it.at <= 0) it.on = 1;
        if (it.k === 'gate') it.on = gateOn(w.t, it.ox) ? 1 : 0;
        if (it.k === 'flame') { it.pt = flameAt(w.t, it.ox); it.on = it.pt > 2.7 ? 1 : 0; it.warn = !it.on && it.pt > 1.9 ? 1 : 0; }
        if (it.k === 'hammer') [it.x2, it.y2] = swing(it, w.t);
        if (it.k === 'cloud') { if (!it.on && it.at <= 0) { it.on = 1; it.hold = 0; } if (it.hold > 0 && (it.hold -= dt) <= 0) { it.on = 0; it.at = 2.6; it.hold = 0; g.ev.push({ e: 'poof', x: it.x, y: it.y }); } it.warn = it.on && it.hold > 0 ? 1 : 0; }
        for (const p of g.players) {
          const near = Math.abs(p.x - it.x), half = it.w / 2;
          if (it.k === 'platform' || (it.k === 'cloud' && it.on)) {
            // De un solo sentido: se atraviesa al subir y se pisa al bajar. Con ↓ (sin balón) te dejas caer.
            const under = p.py0 == null ? p.y : p.py0;
            if (near < half + 8 && p.vy >= 0 && under <= it.y + 6 && p.y >= it.y - 2 && !(p.inp.d && !p.ball) && it.y < FLOOR - 20) { p.y = it.y; p.vy = 0; p.ground = true; p.x = clamp(p.x + dx, 26, W - 26); p.plat = 1; if (it.k === 'cloud' && !it.hold) it.hold = 0.95; }
          } else if (it.k === 'spring') {
            if (free && near < half && p.y >= FLOOR - 4 && it.at <= 0 && !p.shoot && p.stunT <= 0 && (Math.abs(p.vx) > 20 || p.ground) && !p.special) { p.vy = -900; p.ground = false; p.airT = 1.3; it.at = 0.55; g.ev.push({ e: 'spring', x: it.x, y: FLOOR, p: p.i }); }
          } else if (it.k === 'ice') { if (near < half && p.y >= FLOOR - 4) p.slip = 0.1; }
          else if (it.k === 'mud') { if (near < half && p.y >= FLOOR - 4) p.slow = 0.5; }
          else if (it.k === 'belt') { if (near < half && p.y >= FLOOR - 4) p.x = clamp(p.x + it.dir * 135 * dt, 26, W - 26); }
          else if (it.k === 'turbo') { if (near < half && p.y >= FLOOR - 4) { if (!p.rushT && Math.abs(p.vx) > 60) g.ev.push({ e: 'rush', x: p.x, y: FLOOR }); p.rushT = Math.max(p.rushT, 1); p.slow = 1.5; } }
          else if (it.k === 'fan') { if (free && near < half && !p.ground && p.y > FLOOR - 235 && !p.shoot && p.dunkT <= 0) { p.vy = Math.max(-330, p.vy - 3300 * dt); p.airT = Math.max(p.airT, 0.3); it.at = 0.2; } }
          else if (it.k === 'bubble') { if (free && !p.ground && p.vy > 60 && p.dunkT <= 0 && Math.hypot(p.x - it.x, p.y - 46 - it.y) < half) { p.vy = 60; p.airT = Math.max(p.airT, 0.2); } }
          else if (it.k === 'flame') { if (free && it.on && near < half && p.y > FLOOR - 74) w.hit(g, p, it.x, 'lava'); }
          else if (it.k === 'hammer') { if (free && Math.abs(p.x - it.x2) < 34 && it.y2 > p.y - PH - 22 && it.y2 < p.y + 12) w.hit(g, p, it.x, 'hammer'); }
          else if (it.k === 'bolt' || it.k === 'flake') {
            if (it.on && near < 40 && it.y > p.y - PH - 26 && it.y < p.y + 10) {
              it.on = 0; it.at = 11; g.ev.push({ e: it.k === 'bolt' ? 'rush' : 'chill', x: it.x, y: it.y, p: p.i, big: 1 }); if (it.k === 'bolt') p.rushT = 5;
              else for (const o of g.players) if (o.side !== p.side && !o.special && !(o.safeT > 0) && o.dunkT <= 0) { o.stunT = Math.max(o.stunT, 0.9); o.safeT = 1.7; if (g.ball.held !== o.i) o.shoot = null; g.ev.push({ e: 'chill', x: o.x, y: o.y - 50 }); }
            }
          }
          else if (it.k === 'laser') { if (free && it.on && near < 20) w.hit(g, p, it.x, 'laser'); }
          else if (it.k === 'orb') { if (it.on && near < 40 && it.y > p.y - PH - 26 && it.y < p.y + 10) { it.on = 0; it.at = 9; p.meter = Math.min(100, p.meter + 34); g.ev.push({ e: 'orb', x: it.x, y: it.y, p: p.i }); } }
          else if (it.k === 'portal' && !p.portT && !p.special && !p.shoot && p.dunkT <= 0) {
            for (const [x, y, tx, ty] of [[it.x, it.y, it.x2, it.y2], [it.x2, it.y2, it.x, it.y]]) if (Math.abs(p.x - x) < 22 && Math.abs(p.y - 46 - y) < 58) { p.x = tx; p.y = Math.min(FLOOR, ty + 46); p.portT = 1.1; g.ev.push({ e: 'portal', x: tx, y: ty }); break; }
          }
        }
      }
      for (const p of g.players) p.py0 = p.y;
      stepHazards(g, dt, free);
      if (w.boss) stepBoss(g, dt, free);
    };

    // Se llama en cada micropaso del balón.
    w.ball = (g, b) => {
      for (const it of w.items) {
        if (it.k === 'bumper') {
          const dx = b.x - it.x, dy = b.y - it.y, d = Math.hypot(dx, dy) || 1;
          if (d < BR + 26) { const nx = dx / d, ny = dy / d, s = Math.max(430, Math.hypot(b.vx, b.vy) * 0.95); b.x = it.x + nx * (BR + 27); b.y = it.y + ny * (BR + 27); b.vx = nx * s; b.vy = ny * s; b.flight = false; if (it.at <= 0) g.ev.push({ e: 'bumper', x: it.x, y: it.y }); it.at = 0.25; }
        } else if (it.k === 'wall' || (it.k === 'gate' && it.on) || ((it.k === 'platform' || (it.k === 'cloud' && it.on)) && b.vy > 0)) {
          const solid = it.k === 'wall' || it.k === 'gate', half = it.w / 2, h = solid ? 24 : 6, cx = clamp(b.x, it.x - half, it.x + half), cy = clamp(b.y, it.y - (solid ? h : 0), it.y + h), dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
          if (d2 < BR * BR && (solid || b.py <= it.y + 2)) {
            const d = Math.sqrt(d2) || 0.01, nx = d2 ? dx / d : 0, ny = d2 ? dy / d : -1, vn = b.vx * nx + b.vy * ny; b.x = cx + nx * BR; b.y = cy + ny * BR;
            if (vn < 0) { b.vx -= 1.62 * vn * nx; b.vy -= 1.62 * vn * ny; if (vn < -150) g.ev.push({ e: 'board', x: b.x, y: b.y }); b.flight = false; }
          }
        } else if (it.k === 'spring') { if (b.y > FLOOR - 22 && Math.abs(b.x - it.x) < it.w / 2 && b.vy > 60) { b.vy = -780; b.y = FLOOR - 24; it.at = 0.4; g.ev.push({ e: 'spring', x: it.x, y: FLOOR }); } }
        else if (it.k === 'fan') { if (!b.flight && b.y > FLOOR - 235 && Math.abs(b.x - it.x) < it.w / 2) b.vy = Math.max(-300, b.vy - 30); }
        else if (it.k === 'bubble') { if (!b.flight && b.vy > 90 && Math.hypot(b.x - it.x, b.y - it.y) < it.w / 2) b.vy = 90; }
        else if (it.k === 'magnet') { const dx = it.x - b.x, dy = it.y - b.y, d = Math.hypot(dx, dy); if (!b.flight && d < 210 && d > 24 && !(b.noPickT > 0)) { b.vx += dx / d * 13; b.vy += dy / d * 13; } }
        else if (it.k === 'gold') { if (b.flight && !b.gold && b.shotBy >= 0 && Math.hypot(b.x - it.x, b.y - it.y) < it.w / 2) { b.gold = 1; it.at = 0.5; g.ev.push({ e: 'ring', x: it.x, y: it.y }); } }
        else if (it.k === 'belt') { if (b.y > FLOOR - 12 && Math.abs(b.x - it.x) < it.w / 2) b.vx += it.dir * 14; }
        else if (it.k === 'portal' && !b.portT) for (const [x, y, tx, ty] of [[it.x, it.y, it.x2, it.y2], [it.x2, it.y2, it.x, it.y]]) if (Math.hypot(b.x - x, b.y - y) < 30) { b.x = tx; b.y = ty; b.py = ty; b.portT = 0.6; b.flight = false; g.ev.push({ e: 'portal', x: tx, y: ty }); break; }
      }
      for (const h of w.hazards) if (h.k === 'hole' && h.on) { const dx = h.x - b.x, dy = h.y - b.y, d = Math.max(40, Math.hypot(dx, dy)); if (d < 330 && !b.flight) { b.vx += dx / d * 16; b.vy += dy / d * 16; } }
    };

    function stepHazards(g, dt, free) {
      const T = targets(g);
      for (const h of w.hazards) {
        h.t += dt; const age = h.t - (h.warn || 0); h.on = age >= 0 ? 1 : 0;
        if (h.on && !h.began) { h.began = 1; g.ev.push({ e: 'strike', look: h.look, k: h.k, x: h.x, y: h.y || FLOOR }); }
        if (h.k === 'zone' || h.k === 'floor') { if (free && h.on) for (const p of T) if ((h.k === 'floor' || Math.abs(p.x - h.x) < h.w / 2 + 10) && (h.tall || p.y > FLOOR - 14)) w.hit(g, p, h.k === 'floor' ? p.x - 1 : h.x, h.look); h.dead = age > (h.live || 0.5); }
        else if (h.k === 'wave') { if (h.on) { h.x += h.vx * dt; if (free) for (const p of T) if (Math.abs(p.x - h.x) < 24 && p.y > FLOOR - 34) w.hit(g, p, h.x, h.look); } h.dead = h.x < -40 || h.x > W + 40; }
        else if (h.k === 'shot') {
          if (h.on) { h.vy = (h.vy || 0) + (h.g || 0) * dt; h.x += h.vx * dt; h.y += h.vy * dt; if (h.bounce && h.y > FLOOR - h.r) { h.y = FLOOR - h.r; h.vy = -Math.abs(h.vy) * 0.86; g.ev.push({ e: 'bounce', v: 0.6, x: h.x }); }
            if (free) for (const p of T) { const cy = clamp(h.y, p.y - PH, p.y); if (Math.hypot(p.x - h.x, cy - h.y) < h.r + 15 && w.hit(g, p, h.x, h.look)) h.dead = 1; } }
          if (!h.bounce && h.g && h.y > FLOOR) { h.dead = 1; g.ev.push({ e: 'splat', look: h.look, x: h.x, y: FLOOR }); } if (h.x < -60 || h.x > W + 60 || h.t > 9) h.dead = 1;
        } else if (h.k === 'beam') { if (h.on) { h.x += (h.vx || 0) * dt; if (free) for (const p of T) if (Math.abs(p.x - h.x) < 22) w.hit(g, p, h.x, h.look); } h.dead = age > (h.live || 0.7) || h.x < -30 || h.x > W + 30; }
        else if (h.k === 'hole') { if (h.on && free) for (const p of T) { const dx = h.x - p.x, d = Math.abs(dx); if (d < 330) p.x = clamp(p.x + Math.sign(dx) * Math.min(d, (150 - d * 0.2) * dt), 26, W - 26); if (d < 26 && p.y > h.y - 40 && p.y - PH < h.y + 40) w.hit(g, p, h.x + 1, 'hole'); } h.dead = age > h.live; }
      }
      w.hazards = w.hazards.filter((h) => !h.dead);
      for (const f of w.effects) f.left -= dt;
      w.effects = w.effects.filter((f) => f.left > 0);
      const eff = (k) => w.effects.find((f) => f.k === k);
      // Las reglas cambian poco a poco para que nada dé saltos.
      const R = g.rules; if (R) { const ease = (k, to, sp) => { const at = R[k] || 0; if (at !== to) { R[k] = Math.abs(to - at) < sp * dt ? to : at + Math.sign(to - at) * sp * dt; } };
        ease('sway', eff('sway') ? 60 : w.base.sway || 0, 60); ease('dark', eff('dark') ? 1 : w.base.dark || 0, 4); ease('wind', eff('wind') ? eff('wind').v : w.base.wind || 0, 700); R.grip = eff('ice') ? 0.16 : w.base.grip || 1; }
      const inv = !!eff('invert'); for (const p of T) p.invert = inv;
    }
    w.effect = (k, secs, v) => { const f = w.effects.find((x) => x.k === k); if (f) f.left = Math.max(f.left, secs); else w.effects.push({ k, left: secs, d: secs, v }); };

    // ---------------------------------------------------------------- jefes
    function stepBoss(g, dt, free) {
      const B = w.boss, me = g.players[0], bp = g.players[1];
      if (w.cast) { w.cast.t += dt; if (w.cast.t > 1.5) w.cast = null; }
      B.hurt = Math.max(0, (B.hurt || 0) - dt);
      if (g.phase !== 'play' || !free) return;
      B.next -= dt;
      if (B.queue) { B.queue.at -= dt; if (B.queue.at <= 0) { const q = B.queue; B.queue = null; ATTACKS[q.id].run(w, g, bp, me, B.phase); } }
      else if (B.next <= 0 && bp.stunT <= 0 && !bp.shoot && bp.dunkT <= 0 && !me.shoot) {
        const P = B.def.phases[B.phase], pool = P.attacks.length > 1 ? P.attacks.filter((a) => a !== B.last) : P.attacks, id = pool[Math.floor(rnd() * pool.length)];
        B.last = id; B.next = P.every * (0.8 + rnd() * 0.4); B.queue = { id, at: 0.42 };
        w.cast = { id, name: ATTACKS[id].name, t: 0 }; bp.stanceT = Math.max(bp.stanceT, 0.6); if (ATTACKS[id].hop && bp.ground) { bp.vy = -430; bp.ground = false; B.queue.at = 0.58; }
        g.ev.push({ e: 'boss_cast', p: 1, name: ATTACKS[id].name, id });
      }
    }
    w.setBoss = (g, def) => { w.boss = { id: def.id, def, max: def.hp, hp: def.hp, maxHearts: def.hearts, hearts: def.hearts, phase: 0, next: 3.2, last: '', hurt: 0 }; applyPhase(g, 0); };
    function applyPhase(g, n) { const B = w.boss, P = B.def.phases[n]; B.phase = n; w.base = Object.assign({}, B.def.rules, P.rules); w.setItems(P.items || B.def.items || []); w.hazards = []; w.effects = []; B.queue = null; B.next = 2.2; for (const k of ['gravity', 'jump', 'speed', 'ring', 'head']) if (w.base[k]) g.rules[k] = w.base[k]; }
    const finish = (g, side) => { g.phase = 'over'; g.winner = side; g.overT = 0; w.hazards = []; w.effects = []; g.ev.push({ e: 'end' }); };
    // Al encestar: baja la vida de quien recibe. Devuelve true si el partido ha terminado.
    w.scored = (g) => {
      const B = w.boss; if (!B) return false;
      B.hp = Math.max(0, B.max - g.scores[0]); B.hearts = Math.max(0, B.maxHearts - g.scores[1]);
      const n = Math.min(B.def.phases.length - 1, Math.floor((1 - B.hp / B.max) * B.def.phases.length));
      if (B.hp > 0 && n > B.phase) { applyPhase(g, n); g.ev.push({ e: 'boss_phase', n: n + 1 }); }
      return false;
    };
    w.after = (g) => { const B = w.boss; if (!B) return false; if (B.hp <= 0) { finish(g, 0); return true; } if (B.hearts <= 0) { finish(g, 1); return true; } return false; };
    w.timeUp = (g) => { if (!w.boss) return false; finish(g, w.boss.hp <= 0 ? 0 : 1); return true; };

    const r1 = (v) => Math.round(v * 10) / 10;
    w.view = () => ({
      it: w.items.map((i) => Object.assign({ k: i.k, x: r1(i.x), y: r1(i.y), w: i.w, on: i.on, at: r1(i.at) }, i.dir ? { dir: i.dir } : 0, i.x2 != null ? { x2: r1(i.x2), y2: r1(i.y2) } : 0, i.warn ? { warn: 1 } : 0)),
      hz: w.hazards.map((h) => ({ k: h.k, x: r1(h.x || 0), y: r1(h.y || 0), w: h.w || 0, r: h.r || 0, on: h.on ? 1 : 0, t: Math.round(h.t * 100) / 100, wn: h.warn || 0, lv: h.live || 0, look: h.look, tall: h.tall ? 1 : 0, vx: h.vx || 0, id: h.id })),
      ef: w.effects.map((f) => ({ k: f.k, left: r1(f.left), v: f.v || 0 })), cast: w.cast ? { name: w.cast.name, t: r1(w.cast.t) } : null,
      boss: w.boss ? { id: w.boss.id, hp: w.boss.hp, max: w.boss.max, hearts: w.boss.hearts, mh: w.boss.maxHearts, ph: w.boss.phase, n: w.boss.def.phases.length, hurt: r1(w.boss.hurt) } : null,
    });
    return w;
  }

  // Ataques: siempre avisan antes de hacer daño (la zona parpadea) y siempre se pueden esquivar.
  const toward = (a, b) => (b.x >= a.x ? 1 : -1);
  const spread = (n, gap, c) => Array.from({ length: n }, (_, i) => clamp(c + (i - (n - 1) / 2) * gap, 60, W - 60));
  const arc = (w, from, x, look, T, warn) => { const y0 = from.y - PH - 30; w.add({ k: 'shot', x: from.x, y: y0, vx: (x - from.x) / T, vy: (FLOOR - 40 - y0 - 0.5 * 900 * T * T) / T, g: 900, r: 17, look, warn: warn || 0 }); };
  const ATTACKS = {
    stomp: { name: '¡Pisotón!', hop: true, run: (w, g, b, m, ph) => { for (const d of ph > 0 ? [-1, 1] : [toward(b, m)]) w.add({ k: 'wave', x: b.x + d * 30, y: FLOOR, vx: d * (300 + ph * 40), look: 'shock' }); } },
    coils: { name: '¡Lluvia de muelles!', run: (w, g, b, m) => { for (let i = 0; i < 3; i++) w.add({ k: 'shot', x: b.x, y: b.y - 130, vx: toward(b, m) * (130 + i * 95), vy: -330 - i * 60, g: 1000, r: 14, look: 'coil', bounce: 1, warn: i * 0.18 }); } },
    snow: { name: '¡Bola va!', run: (w, g, b, m, ph) => { for (let i = 0; i <= ph; i++) arc(w, b, m.x + (i ? (i % 2 ? 95 : -95) : m.vx * 0.3), 'snow', 0.95, i * 0.22); } },
    icicles: { name: '¡Carámbanos!', run: (w, g, b, m, ph) => spread(ph > 1 ? 5 : 3, 145, m.x).forEach((x, i) => w.add({ k: 'zone', x, w: 62, warn: 1 + i * 0.12, live: 0.35, tall: 1, look: 'icicle' })) },
    freeze: { name: '¡Pista helada!', run: (w) => w.effect('ice', 6) },
    gale: { name: '¡Ventisca!', run: (w, g, b, m) => w.effect('wind', 5, toward(b, m) * 330) },
    tentacle: { name: '¡Tentáculo!', run: (w, g, b, m, ph) => spread(ph > 0 ? 3 : 1, 150, m.x + m.vx * 0.35).forEach((x, i) => w.add({ k: 'zone', x, w: 76, warn: 0.95 + i * 0.22, live: 0.6, look: 'tentacle' })) },
    ink: { name: '¡Tinta!', run: (w) => w.effect('dark', 5) },
    laser: { name: '¡Láser!', run: (w, g, b, m, ph) => (ph > 1 ? [0, 170] : [0]).forEach((o, i) => w.add({ k: 'beam', x: clamp(m.x + m.vx * 0.3 + o * toward(b, m), 40, W - 40), warn: 0.95 + i * 0.4, live: 0.5, look: 'laser' })) },
    sweep: { name: '¡Barrido!', run: (w, g, b, m) => { const d = toward(b, m); w.add({ k: 'beam', x: m.x - d * 330, vx: d * 200, warn: 0.9, live: 1.5, look: 'laser' }); } },
    drones: { name: '¡Drones!', run: (w, g, b, m, ph) => { for (let i = 0; i < 2 + ph; i++) { const d = i % 2 ? -1 : 1; w.add({ k: 'shot', x: d > 0 ? -30 : W + 30, y: FLOOR - 26, vx: d * 250, r: 15, look: 'drone', warn: 0.5 + i * 0.75 }); } } },
    cards: { name: '¡Baraja!', run: (w, g, b, m, ph) => { for (let i = 0; i < 3 + ph; i++) arc(w, b, m.x + (i - 1) * 120, 'card', 0.8 + i * 0.12, i * 0.13); } },
    invert: { name: '¡Todo al revés!', run: (w) => w.effect('invert', 4) },
    vanish: { name: '¡Abracadabra!', run: (w, g, b, m) => { g.ev.push({ e: 'poof', x: b.x, y: b.y - 60 }); const nx = clamp(m.x - toward(b, m) * -120, 60, W - 60); b.x = nx; b.y = FLOOR; g.ev.push({ e: 'poof', x: nx, y: FLOOR - 60 }); } },
    hoops: { name: '¡Aros locos!', run: (w) => w.effect('sway', 7) },
    slash: { name: '¡Zarpazo!', run: (w, g, b, m, ph) => { const d = toward(b, m); for (let i = 0; i <= Math.min(1, ph); i++) w.add({ k: 'wave', x: b.x + d * 40, y: FLOOR, vx: d * 400, warn: 0.25 + i * 0.75, look: 'slash' }); } },
    lava: { name: '¡Erupción!', run: (w, g, b, m, ph) => spread(2 + ph, 170, m.x + 40).forEach((x, i) => w.add({ k: 'zone', x, w: 90, warn: 1 + i * 0.16, live: 0.6, look: 'lava' })) },
    meteors: { name: '¡Meteoritos!', run: (w, g, b, m, ph) => spread(2 + ph, 160, m.x).forEach((x, i) => w.add({ k: 'shot', x, y: -60, vx: 0, vy: 260, g: 520, r: 20, look: 'meteor', warn: 0.8 + i * 0.28, mark: 1 })) },
    floor: { name: '¡El suelo es lava!', run: (w) => w.add({ k: 'floor', x: W / 2, w: W, warn: 1.9, live: 0.45, look: 'lava' }) },
    bees: { name: '¡A por él!', run: (w, g, b, m, ph) => { for (let i = 0; i < 2 + ph; i++) { const d = ph > 1 && i % 2 ? -1 : 1; w.add({ k: 'shot', x: d > 0 ? -30 : W + 30, y: FLOOR - 24, vx: d * (230 + i * 22), r: 13, look: 'bee', warn: 0.4 + i * 0.62 }); } } },
    honey: { name: '¡Miel pegajosa!', run: (w, g, b, m) => { if (w.items.filter((i) => i.k === 'mud').length < 2) { w.items.push(Object.assign({ id: ++w.seq, on: 1, at: 0, pt: 0 }, cleanItem({ k: 'mud', x: m.x, w: 150 }), { ox: m.x, oy: FLOOR })); setTimeoutItem(w); } arc(w, b, m.x, 'honey', 0.8); } },
    hole: { name: '¡Agujero negro!', run: (w, g, b, m) => w.add({ k: 'hole', x: clamp(m.x + toward(b, m) * 150, 150, W - 150), y: FLOOR - 70, warn: 0.9, live: 3, r: 34, look: 'hole' }) },
    foul: { name: '¡Falta!', run: (w, g, b, m) => spread(3, 130, m.x).forEach((x, i) => w.add({ k: 'zone', x, w: 70, warn: 0.9 + i * 0.25, live: 0.35, tall: 1, look: 'whistle' })) },
  };
  // El barro del jefe se seca: se queda como mucho uno viejo.
  function setTimeoutItem(w) { const mud = w.items.filter((i) => i.k === 'mud'); if (mud.length > 1) w.items = w.items.filter((i) => i !== mud[0]); }
  return { KINDS, GROUPS, swing, gateOn, flameAt, MAX, cleanItem, cleanItems, create, ATTACKS };
});
