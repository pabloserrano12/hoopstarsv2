/* Lo que se ve del voleibol y no cambia ninguna regla: arena con huellas, red que se mueve, balón que gira y los gestos de cada golpe.
   Lo caro (la textura de la arena y el balón) se pinta una vez y luego solo se pega. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const TAU = Math.PI * 2, FLOOR = 470, NET = 480, { sin, cos, abs, min, max, hypot } = Math;
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (v, a, b) => max(a, min(b, v)), ease = (u) => u * u * (3 - 2 * u), rnd = (n) => { const v = sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  // `soft`: se hunde y deja huella. c: granos; print: hueco; lip: borde que levanta.
  const GROUND = {
    arena: { soft: 1, c: ['#fff0c2', '#dcae66', '#bd8a45'], print: 'rgba(132,84,28,.34)', lip: 'rgba(255,250,222,.6)', dark: '150,98,38', light: '255,250,225', puff: '240,214,160' },
    beach: { soft: 1, c: ['#ffcf9c', '#b46a45', '#7e4433'], print: 'rgba(84,32,34,.36)', lip: 'rgba(255,214,170,.5)', dark: '92,36,36', light: '255,222,180', puff: '224,160,122' },
    street: { soft: 1, c: ['#ffffff', '#dcebfa', '#a4c2e4'], print: 'rgba(78,120,182,.34)', lip: 'rgba(255,255,255,.85)', dark: '96,136,190', light: '255,255,255', puff: '240,248,255' },
    rooftop: { soft: 0, c: ['#9fb4ff', '#5df2ff', '#6b70b8'], puff: '150,170,255' },
    space: { soft: 1, c: ['#dfe4ff', '#9aa0c6', '#5a6090'], print: 'rgba(22,26,60,.4)', lip: 'rgba(210,218,255,.4)', dark: '30,34,74', light: '200,208,245', puff: '170,178,220' },
    volcano: { soft: 1, c: ['#ffae5a', '#6b3a40', '#2c161c'], print: 'rgba(16,4,8,.46)', lip: 'rgba(255,150,80,.3)', dark: '14,4,8', light: '255,150,90', puff: '120,70,70' },
  };
  let ground = GROUND.arena;

  // ------------------------------------------------ textura del suelo: ondas del viento, granos y el rastrillado de dentro de la pista
  const X0 = -280, X1 = 1240, Y0 = 424, Y1 = 640, Q = 1.5, sheets = new Map();
  function sheet(id, g) {
    let c = sheets.get(id); if (c) return c; c = canvas((X1 - X0) * Q, (Y1 - Y0) * Q); const x = c.getContext('2d'); x.setTransform(Q, 0, 0, Q, -X0 * Q, -Y0 * Q); x.lineCap = 'round';
    // Dunas pequeñas: lomas sueltas con su lado de luz y su lado de sombra, más juntas al fondo.
    for (let i = 0; i < 520; i++) { const u = rnd(i * 3 + 9), y = Y0 + 6 + u * u * (Y1 - Y0 - 6) * 0.9, k = (y - Y0) / 110 + 0.45, a = X0 + rnd(i * 5 + 2) * (X1 - X0), w = (12 + rnd(i * 7) * 26) * k, h = (1.6 + rnd(i * 11) * 2.4) * k, tip = (rnd(i * 13) - 0.5) * 3 * k; for (const [rgb, dy, al] of [[g.dark, h * 0.55, 0.15], [g.light, 0, 0.26]]) { x.strokeStyle = 'rgba(' + rgb + ',' + al + ')'; x.lineWidth = 1.5 * k; x.beginPath(); x.moveTo(a - w, y + dy + h); x.quadraticCurveTo(a + tip * 4, y + dy - h, a + w, y + dy + h * 0.7); x.stroke(); } }
    for (const [rgb, al, n, seed] of [[g.dark, 0.34, 2300, 1], [g.light, 0.55, 2300, 2], [g.dark, 0.18, 1500, 3]]) { x.fillStyle = 'rgba(' + rgb + ',' + al + ')'; for (let i = 0; i < n; i++) { const u = rnd(i * 3 + seed * 1000), y = Y0 + u * (Y1 - Y0), s = 0.6 + u * 1.5; x.fillRect(X0 + rnd(i * 5 + seed * 77) * (X1 - X0), y, s * 1.5, s); } }
    for (let i = 0; i < 16; i++) { const a = X0 + rnd(i * 9 + 4) * (X1 - X0), y = 508 + rnd(i * 4 + 8) * 110; x.fillStyle = 'rgba(' + g.dark + ',.3)'; x.beginPath(); x.ellipse(a + 1, y + 1.6, 4.6, 2, 0, 0, TAU); x.fill(); x.fillStyle = 'rgba(' + g.light + ',.8)'; x.beginPath(); x.ellipse(a, y, 3.6, 2, 0, 0, TAU); x.fill(); } // conchas y piedras
    x.globalCompositeOperation = 'destination-out'; const top = x.createLinearGradient(0, Y0, 0, Y0 + 16); top.addColorStop(0, 'rgba(0,0,0,1)'); top.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = top; x.fillRect(X0, Y0, X1 - X0, 16); const low = x.createLinearGradient(0, 575, 0, Y1); low.addColorStop(0, 'rgba(0,0,0,0)'); low.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = low; x.fillRect(X0, 575, X1 - X0, Y1 - 575);
    if (sheets.size > 2) sheets.delete(sheets.keys().next().value); sheets.set(id, c); return c;
  }
  const way = (x, P) => { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); };
  // Pista: devuelve false en suelo duro, que se pinta como siempre.
  function court(x, id, P, M) {
    const g = GROUND[id] || GROUND.arena; if (!g.soft) return false; way(x, P); x.fillStyle = M.court; x.fill(); x.drawImage(sheet(id, g), X0, Y0, X1 - X0, Y1 - Y0);
    // Cintas: su sombra, la tela y el filo con luz. En las esquinas, la anilla que las sujeta.
    x.lineJoin = 'round'; x.save(); x.translate(0, 2.6); way(x, P); x.strokeStyle = g.print; x.lineWidth = 6; x.stroke(); x.restore(); if (M.shine) { way(x, P); x.globalAlpha = 0.28; x.strokeStyle = M.line; x.lineWidth = 15; x.stroke(); x.globalAlpha = 1; }
    way(x, P); x.strokeStyle = M.line; x.lineWidth = 5.4; x.stroke(); x.save(); x.translate(0, -1.2); way(x, P); x.strokeStyle = 'rgba(255,255,255,.42)'; x.lineWidth = 1.3; x.stroke(); x.restore();
    for (const p of P) { x.fillStyle = g.print; x.beginPath(); x.ellipse(p[0], p[1] + 2, 9, 4, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(p[0], p[1], 5.4, 3, 0, 0, TAU); x.fill(); } return true;
  }

  // ------------------------------------------------ huellas, granos que saltan y golpes
  const marks = [], bits = [], pops = [], wait = [], who = new Map(); let clock = 0, last = null, hitNet = null, spin = 0, squash = null;
  const mark = (x, y, rx, ry, rot) => { if (!ground.soft) return; marks.push({ x, y, rx, ry, rot: rot || 0, at: clock }); if (marks.length > 84) marks.shift(); };
  function spray(x, f, n, vx, up, wide) {
    if (calm) n = Math.ceil(n / 3); if (!ground.soft) n = Math.ceil(n / 4); if (bits.length > 190) return;
    for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - 0.5) * 14, y: f, f: f + Math.random() * 9 - 2, vx: vx * (0.3 + Math.random() * 0.9) + (Math.random() - 0.5) * wide, vy: -up * (0.25 + Math.random() * 0.9), t: 0, life: 0.45 + Math.random() * 0.45, r: 1.4 + Math.random() * 2.3, c: i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2 });
  }
  const puff = (x, y, r, life) => { if (!calm && pops.length < 24) pops.push({ k: 'puff', x, y, r, t: 0, life: life || 0.5 }); };
  function onEvent(e) { if (wait.length < 24) wait.push(e); }
  function update(s, dt, venue, floorOf) {
    const now = GROUND[venue] || GROUND.arena, moved = now !== ground; ground = now; if (moved || s.t < clock - 0.5 || s.t > clock + 3) { marks.length = bits.length = pops.length = 0; who.clear(); last = hitNet = squash = null; } clock = s.t || 0; const b = s.b;
    for (const e of wait.splice(0)) {
      const p = s.p[e.p];
      if (e.e === 'land') { const f = FLOOR + 3, h = e.hard ? 1 : 0; mark(e.x, f, h ? 21 : 13, h ? 6.5 : 4.4); spray(e.x, f, h ? 46 : 18, clamp(b.vx * 0.12, -70, 70), h ? 330 : 170, h ? 260 : 130); if (ground.soft) puff(e.x, f - 8, h ? 46 : 24, h ? 0.7 : 0.45); squash = { t: 0, a: Math.PI / 2, k: h ? 0.42 : 0.24 }; }
      else if ((e.e === 'spike' || (e.e === 'serve' && e.over)) && p) { pops.push({ k: 'star', x: b.x, y: b.y, t: 0, life: 0.22, r: e.special ? 62 : 40, a: Math.atan2(b.vy, b.vx) }); squash = { t: 0, a: Math.atan2(b.vy, b.vx), k: 0.4 }; }
      else if (e.e === 'vblock' && p) { pops.push({ k: 'star', x: b.x, y: b.y, t: 0, life: 0.24, r: 46, a: p.f < 0 ? Math.PI : 0 }); squash = { t: 0, a: 0, k: 0.45 }; }
      else if (['bump', 'vset', 'over', 'serve'].includes(e.e)) squash = { t: 0, a: Math.PI / 2, k: e.hard ? 0.34 : 0.18 };
    }
    // El balón da en la red: se hunde por ahí y vuelve.
    if (last && abs(b.x - NET) < 46 && b.y > 320 && b.y < FLOOR - 30 && abs(last.vx) > 60 && (b.vx * last.vx < 0 || abs(b.vx) < abs(last.vx) * 0.55) && (!hitNet || clock - hitNet.at > 0.2)) hitNet = { at: clock, y: b.y, dir: Math.sign(last.vx), k: clamp(abs(last.vx) / 420, 0.35, 1.3) };
    last = { vx: b.vx, x: b.x }; spin += dt * clamp(b.vx * 0.022 + (b.hot ? Math.sign(b.vx) * 9 : 0), -26, 26);
    s.p.forEach((p, i) => {
      const f = floorOf(p.z) + 2; let w = who.get(i); if (!w) who.set(i, (w = { x: p.x, gr: p.gr, go: 0, foot: 1, dv: 0, up: 9, down: 9, h: null })); const d = p.x - w.x; w.down += dt; w.up += dt;
      if (p.dv) { if (!w.dv) { w.dv = 0.001; spray(p.x, f, 14, p.f * 150, 150, 90); } else w.dv += dt; if (w.dv > 0.1 && abs(d) > 0.5) { if (abs(p.x - (w.gx == null ? 1e4 : w.gx)) > 15) { mark(p.x + p.f * 34, f, 15, 4.6); w.gx = p.x; } if (Math.random() < dt * 60) spray(p.x + p.f * 52, f, 3, p.f * 190, 170, 80); } }
      else { if (w.dv) { w.dv = 0; w.up = 0; w.gx = null; } if (p.gr && !w.gr) { w.down = 0; mark(p.x - 7, f, 9, 3.4); mark(p.x + 9, f + 1, 9, 3.4); spray(p.x, f, 15, 0, 130, 190); if (ground.soft) puff(p.x, f - 3, 24, 0.4); } else if (!p.gr && w.gr) { mark(p.x, f, 11, 3.8); spray(p.x, f, 11, -p.vx * 0.3, 150, 130); }
        else if (p.gr) { w.go += abs(d) > 60 ? 0 : abs(d); if (w.go > 31) { w.go = 0; w.foot = -w.foot; mark(p.x, f + w.foot * 2.4, 7.4, 2.5); if (abs(p.vx) > 150) spray(p.x - Math.sign(p.vx) * 6, f, 4, -p.vx * 0.35, 110, 40); } } }
      w.x = p.x; w.gr = p.gr;
    });
    for (let i = bits.length - 1; i >= 0; i--) { const q = bits[i]; q.t += dt; if (q.t > q.life) { bits.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 760 * dt; if (q.y > q.f) { q.y = q.f; q.vx *= 0.4; q.vy = 0; } }
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > pops[i].life) pops.splice(i, 1); if (squash && (squash.t += dt) > 0.16) squash = null;
  }
  // Huecos en la arena: de dos pasadas, todas juntas, con las viejas ya medio borradas.
  function prints(x) {
    if (!marks.length || !ground.soft) return; const old = (m) => clock - m.at > 7; for (const late of [1, 0]) { x.globalAlpha = late ? 0.45 : 1; for (const [c, dy, k] of [[ground.lip, 1.7, 1.12], [ground.print, 0, 1]]) { x.fillStyle = c; x.beginPath(); for (const m of marks) { if (old(m) !== !!late || clock - m.at > 15) continue; x.moveTo(m.x + m.rx * k, m.y + dy); x.ellipse(m.x, m.y + dy, m.rx * k, m.ry * k, 0, 0, TAU); } x.fill(); } } x.globalAlpha = 1;
  }
  function particles(x) {
    for (const p of pops) { const u = p.t / p.life;
      if (p.k === 'puff') { const r = p.r * (0.5 + u * 0.9); for (const d of [-0.5, 0.1, 0.6]) { const cx = p.x + d * r, cy = p.y - u * 16 - abs(d) * 3, g = x.createRadialGradient(cx, cy, 1, cx, cy, r * 0.8); g.addColorStop(0, 'rgba(' + ground.puff + ',' + 0.5 * (1 - u) + ')'); g.addColorStop(1, 'rgba(' + ground.puff + ',0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } continue; }
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.globalAlpha = 1 - u; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 4.5 * (1 - u) + 1; x.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.35, r0 = p.r * (0.35 + u * 0.55), r1 = p.r * (0.6 + u * (i % 2 ? 0.5 : 0.8)); x.moveTo(cos(a) * r0, sin(a) * r0); x.lineTo(cos(a) * r1, sin(a) * r1); } x.stroke(); x.lineWidth = 2.5; x.strokeStyle = '#ffe48a'; x.beginPath(); x.ellipse(0, 0, p.r * (0.25 + u * 0.3), p.r * (0.4 + u * 0.7), 0, 0, TAU); x.stroke(); x.restore();
    }
    for (let c = 0; c < 3; c++) { x.fillStyle = ground.c[c]; for (const q of bits) if (q.c === c) { x.globalAlpha = min(1, (1 - q.t / q.life) * 2.2); x.fillRect(q.x - q.r / 2, q.y - q.r, q.r, q.r); } } x.globalAlpha = 1;
  }

  // ------------------------------------------------ red: postes acolchados, varillas, cintas y una malla que se hunde donde le dan
  function net(x, front, top, t) {
    const HI = FLOOR - top, a = [NET + 17, FLOOR - 42], b = [NET - 17, FLOOR + 30], low = 62, soft = ground.soft;
    const post = (p, k) => { const h = HI + 7; x.lineCap = 'round'; for (const [c, w, dx] of [['#6e1322', 12, 0], ['#e2354a', 9, -0.6], ['rgba(255,190,196,.85)', 2.4, -3]]) { x.strokeStyle = c; x.lineWidth = w * k; x.beginPath(); x.moveTo(p[0] + dx * k, p[1] - 3); x.lineTo(p[0] + dx * k, p[1] - h * 0.62); x.stroke(); } for (const [c, w, dx] of [['#59657f', 7, 0], ['#dfe7f5', 3, -1.2]]) { x.strokeStyle = c; x.lineWidth = w * k; x.beginPath(); x.moveTo(p[0] + dx * k, p[1] - h * 0.62); x.lineTo(p[0] + dx * k, p[1] - h); x.stroke(); } x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(p[0], p[1] - h - 1, 4.6 * k, 0, TAU); x.fill(); };
    const foot = (p) => { x.fillStyle = soft ? ground.print : 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(p[0], p[1], 17, 5, 0, 0, TAU); x.fill(); }, rope = (p, dx, dy) => { x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(p[0], p[1] - HI); x.lineTo(p[0] + dx, p[1] + dy); x.stroke(); x.fillStyle = '#7a4a22'; x.fillRect(p[0] + dx - 2, p[1] + dy - 5, 4, 7); };
    if (!front) { rope(a, 46, 6); foot(a); post(a, 0.9); return; }
    const since = hitNet ? clock - hitNet.at : 9, wave = since < 1.4 ? hitNet.dir * hitNet.k * 30 * Math.exp(-since * 3.6) * cos(since * 15) : 0, air = calm ? 0 : sin(t * 1.7) * 1.1, hv = hitNet ? clamp((hitNet.y - top) / (HI - low), 0.05, 0.95) : 0.5;
    // u: del fondo (0) a cerca (1); v: de la cinta de arriba (0) a la de abajo (1)
    const at = (u, v) => { const px = a[0] + (b[0] - a[0]) * u, y0 = a[1] - HI + 72 * u, dent = wave ? wave * Math.exp(-((u - 0.58) * (u - 0.58) * 7 + (v - hv) * (v - hv) * 9)) * sin(Math.PI * clamp(u, 0, 1)) : 0; return [px + dent + air * sin(Math.PI * u) * (0.4 + v), y0 + (HI - low) * v + (v ? 0 : sin(Math.PI * u) * 2.5)]; };
    const run = (f, n) => { for (let i = 0; i <= n; i++) { const p = f(i / n); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); } }, sub = abs(wave) > 0.6 ? 8 : 2;
    x.save(); x.lineJoin = 'round'; x.lineCap = 'butt'; x.fillStyle = soft ? ground.print : 'rgba(0,0,0,.3)'; x.globalAlpha = 0.45; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0] + 40, b[1] + 2); x.lineTo(a[0] + 34, a[1] + 2); x.fill(); x.globalAlpha = 1; // sombra
    x.beginPath(); run((u) => at(u, 0), sub); for (let i = 0; i <= sub; i++) { const p = at(1, i / sub); x.lineTo(p[0], p[1]); } for (let i = sub; i >= 0; i--) { const p = at(i / sub, 1); x.lineTo(p[0], p[1]); } x.fillStyle = 'rgba(16,30,74,.26)'; x.fill();
    for (const [c, w, o] of [['rgba(10,22,60,.45)', 1.5, 0.9], ['rgba(255,255,255,.88)', 1, 0]]) { x.strokeStyle = c; x.lineWidth = w; x.save(); x.translate(o, 0); x.beginPath(); for (let i = 1; i < 8; i++) run((v) => at(i / 8, v), sub); for (let i = 1; i < 10; i++) run((u) => at(u, i / 10), sub); x.stroke(); x.restore(); }
    for (const v of [1, 0]) { x.strokeStyle = v ? '#d9a520' : '#b98a10'; x.lineWidth = v ? 6 : 9.5; x.beginPath(); run((u) => at(u, v), 8); x.stroke(); x.strokeStyle = v ? '#ffe17a' : '#ffd83d'; x.lineWidth = v ? 4 : 7; x.beginPath(); run((u) => at(u, v), 8); x.stroke(); } x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.6; x.save(); x.translate(-1.5, -2); x.beginPath(); run((u) => at(u, 0), 8); x.stroke(); x.restore();
    for (const u of [0.1, 0.9]) { const q = at(u, 0), lean = (calm ? 0 : sin(t * 2.3 + u * 4) * 0.8) + wave * 0.16, k = 0.85 + u * 0.3; for (let i = 0; i < 6; i++) { x.strokeStyle = i % 2 ? '#fff' : '#ff3b52'; x.lineWidth = 3.4 * k; x.beginPath(); x.moveTo(q[0] + lean * i / 6, q[1] + 8 - i * 9 * k); x.lineTo(q[0] + lean * (i + 1) / 6, q[1] + 8 - (i + 1) * 9 * k); x.stroke(); } } // varillas
    x.restore(); rope(b, -52, 8); foot(b); post(b, 0.94);
  }

  // ------------------------------------------------ balón: esfera de verdad con sus gajos, en 36 posturas ya pintadas
  const FR = 36, PX = 60; let balls = null;
  function paintBalls() {
    const c = canvas(FR * PX, PX), x = c.getContext('2d'), im = x.createImageData(FR * PX, PX), d = im.data, l = hypot(0.34, 0.5, 1), ux = 0.34 / l, uy = 0.5 / l, uz = 1 / l, R0 = PX / 2 - 1, TINT = [[255, 214, 46], [28, 104, 226], [250, 252, 255]];
    for (let f = 0; f < FR; f++) { const an = -f / FR * TAU, C = cos(an), S = sin(an), k = 1 - C;
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
        const nx = (i + 0.5 - PX / 2) / R0, ny = (j + 0.5 - PX / 2) / R0, rr = nx * nx + ny * ny; if (rr > 1.06) continue; const nz = Math.sqrt(max(0, 1 - rr));
        const q = [(C + ux * ux * k) * nx + (ux * uy * k - uz * S) * ny + (ux * uz * k + uy * S) * nz, (uy * ux * k + uz * S) * nx + (C + uy * uy * k) * ny + (uy * uz * k - ux * S) * nz, (uz * ux * k - uy * S) * nx + (uz * uy * k + ux * S) * ny + (C + uz * uz * k) * nz];
        const m = [abs(q[0]), abs(q[1]), abs(q[2])], ax = m[0] >= m[1] && m[0] >= m[2] ? 0 : m[1] >= m[2] ? 1 : 2, big = m[ax], p = q[(ax + 1) % 3] / big, e = q[(ax + 2) % 3] / big, strip = p + e * e * 0.16, n = strip < -0.34 ? 0 : strip < 0.34 ? 1 : 2, seam = min(abs(strip + 0.34), abs(strip - 0.34), (1 - abs(p)) * 0.9, (1 - abs(e)) * 0.9), col = TINT[n === 1 ? 2 : (ax + (q[ax] > 0 ? 0 : 1) + (n ? 1 : 0)) % 2];
        const lit = clamp(0.62 + 0.5 * (-nx * 0.45 - ny * 0.62 + nz * 0.55), 0.42, 1.08), shine = Math.pow(max(0, -nx * 0.42 - ny * 0.55 + nz * 0.72), 26) * 130, dark = (seam < 0.045 ? 0.55 : 1) * (rr > 0.86 ? 1 - (rr - 0.86) * 3 : 1), o = (j * FR * PX + f * PX + i) * 4;
        for (let h = 0; h < 3; h++) d[o + h] = clamp(col[h] * lit * dark + shine, 0, 255); d[o + 3] = clamp((1.03 - rr) * 9, 0, 1) * 255;
      } }
    x.putImageData(im, 0, 0); return c;
  }
  // Se estira cuando va muy rápido y se aplasta al recibir el golpe.
  function shape(x, b) { const v = hypot(b.vx, b.vy); if (squash) { const k = squash.k * (1 - squash.t / 0.16); x.rotate(squash.a); x.scale(1 - k, 1 + k * 0.5); x.rotate(-squash.a); } else if (v > 420) { const a = Math.atan2(b.vy, b.vx), k = min(0.2, (v - 420) / 3600); x.rotate(a); x.scale(1 + k, 1 - k * 0.6); x.rotate(-a); } }
  function ball(x, r) { if (!balls) balls = paintBalls(); const f = ((Math.round(spin / TAU * FR) % FR) + FR) % FR, k = r * PX / (PX / 2 - 1); x.drawImage(balls, f * PX, 0, PX, PX, -k / 2, -k / 2, k, k); }
  function trail(x, l, sp) { // cinta que se afina; en la súper, de fuego
    if (l.length < 3) return; x.save(); x.globalCompositeOperation = 'lighter'; x.lineJoin = 'round'; for (const [c, w] of sp ? [['rgba(255,110,20,.5)', 21], ['rgba(255,190,40,.7)', 13], ['rgba(255,250,200,.9)', 5]] : [['rgba(120,200,255,.3)', 15], ['rgba(255,255,255,.72)', 7]]) { x.fillStyle = c; x.beginPath(); const side = []; for (let i = 0; i < l.length; i++) { const p = l[max(0, i - 1)], q = l[min(l.length - 1, i + 1)], m = hypot(q.x - p.x, q.y - p.y) || 1, u = i / (l.length - 1) * w * 0.62, nx = -(q.y - p.y) / m * u, ny = (q.x - p.x) / m * u; x.lineTo(l[i].x + nx, l[i].y + ny); side.push([l[i].x - nx, l[i].y - ny]); } for (const q of side.reverse()) x.lineTo(q[0], q[1]); x.fill(); } x.restore();
  }

  // ------------------------------------------------ gestos. Devuelve manos, piernas, agachado (gd) y cuánto girar o mover el muñeco.
  const mix = (a, b, u) => a + (b - a) * u, two = (a, b, u) => a.map((p, i) => [mix(p[0], b[i][0], u), mix(p[1], b[i][1], u)]);
  const COCK = [[-27, -118], [27, -124]], HIT = [[36, -124], [6, -84]], DOWN = [[24, -62], [-14, -66]];
  function pose(s, p, i, dt) {
    const o = { rot: 0, dx: 0, dy: 0, hands: null, legs: null, gd: 0 }, f = p.f, w = who.get(i) || {}, u = p.at, b = s.b, live = s.ph === 'play';
    if (p.dv || (w.up != null && w.up < 0.2 && p.gr)) { // plancha: se estira del todo y luego se levanta
      const k = p.dv ? ease(min(1, (w.dv || 0) / 0.13)) : 1 - ease(w.up / 0.2); o.rot = f * 1.3 * k; o.dx = -f * 46 * k; o.dy = -11 * k; o.hands = [[16, mix(-70, -136, k)], [2, mix(-66, -134, k)]]; o.legs = [-0.3 * k, 0.24 * k]; return o;
    }
    if (u < 0.36 && (p.an === 3 || p.an === 6)) { const k = u / 0.36, h = k < 0.3 ? two(COCK, HIT, ease(k / 0.3)) : two(HIT, DOWN, ease((k - 0.3) / 0.7)); o.hands = h; o.rot = f * mix(-0.26, 0.3, ease(min(1, k * 2))); if (!p.gr) o.legs = [mix(-0.5, 0.62, ease(min(1, k * 2))), mix(-1, 0.28, ease(min(1, k * 2)))]; return o; }
    if (u < 0.34 && p.an === 1) { const k = sin(min(1, u / 0.3) * Math.PI); o.hands = [[31, -54 - k * 20], [28, -51 - k * 20]]; o.gd = u < 0.2 ? 0.75 : 0.3; o.rot = f * 0.13 * (1 - k); o.dy = -3 * k; return o; }
    if (u < 0.34 && p.an === 2) { const k = sin(min(1, u / 0.3) * Math.PI); o.hands = [[15, -108 - k * 20], [-1, -109 - k * 20]]; o.rot = -f * 0.09; o.dy = p.gr ? -6 * k : 0; if (!p.gr) o.legs = [0.3, -0.5]; return o; }
    if (u < 0.4 && p.an === 4) { const k = sin(min(1, u / 0.3) * Math.PI); o.hands = [[22 + k * 14, -128], [9 + k * 14, -130]]; o.rot = f * 0.12 * k; o.legs = [0.16, -0.12]; return o; }
    if (u < 0.34 && p.an === 7) { o.hands = [[-24 + u * 150, -32 - u * u * 420], [20 - u * 30, -58]]; o.gd = u < 0.14 ? 0.6 : 0; o.rot = f * 0.1; return o; }
    if (!p.gr) { // en el aire: bloquea si el balón está al otro lado y pega a la red; si no, arma el brazo arqueando la espalda
      const mine = (b.x < NET ? 0 : 1) === p.side; if (!mine && abs(p.x - NET) < 92) { o.hands = [[19, -131], [6, -132]]; o.legs = [0.14, -0.1]; return o; }
      const k = clamp((p.vy + 620) / 420, 0, 1); o.hands = u > 0.34 ? two([[-14, -74], [22, -92]], COCK, k) : DOWN; if (u > 0.34) { o.rot = -f * 0.25 * k; o.legs = [mix(0.5, -0.45, k), mix(-0.85, -1, k)]; } else o.legs = [0.5, -0.85]; return o;
    }
    if (w.down < 0.16) o.gd = 0.8; // amortigua al caer
    if (live && abs(p.vx) < 40) { const near = (b.x < NET ? 0 : 1) === p.side || b.vx * (p.side ? 1 : -1) > 40; if (s.sv < 0 && near) o.gd = max(o.gd, 0.34); const sway = calm ? 0 : sin(clock * 5 + i * 2) * 1.5; o.hands = near ? [[27, -52 + sway], [22, -50 + sway]] : [[22, -60 + sway], [16, -58 + sway]]; }
    if (s.ph === 'scored' && s.lp && s.lp.side === p.side && !s.lp.own && s.lp.i === i && !calm) o.dy = -abs(sin(clock * 7.5)) * 17; // quien marca salta
    return o;
  }
  // De una postura a otra no hay saltos: las manos llegan en un par de imágenes.
  function gesture(s, p, i, dt) { const o = pose(s, p, i, dt), w = who.get(i); if (w) { if (o.hands && w.h) o.hands = two(w.h, o.hands, 1 - Math.exp(-dt * 38)); w.h = o.hands; w.rot = mix(w.rot || 0, o.rot, 1 - Math.exp(-dt * 30)); o.rot = w.rot; } return o; }

  window.SandArt = { GROUND, court, onEvent, update, prints, particles, net, shape, ball, trail, gesture };
})();
