/* Dibujo de trampas y ataques, marcador de los jefes y su presentación. */
(function () {
  'use strict';
  const { W, FLOOR } = Sim, TAU = Math.PI * 2, INK = '#0a1a40', F = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
  const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, TAU); c.fill(); };
  const poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };
  const box = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
  const star = (c, x, y, r, f, n) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < (n || 5) * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / (n || 5), q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };

  // Objetos fijos de la pista. `back`: los que van detrás de los jugadores.
  function item(c, it, t) {
    const { x, y, w } = it, h = w / 2, gy = FLOOR + 7;
    if (it.k === 'spring') {
      const up = it.at > 0.25 ? 26 : 8; oval(c, x, gy, h, 7, 'rgba(0,0,0,.35)'); box(c, x - h + 4, gy - 6, w - 8, 7, 3, '#2c3a5e');
      c.strokeStyle = '#dfe9f8'; c.lineWidth = 3.4; c.beginPath(); for (let i = 0; i < 4; i++) { const yy = gy - 7 - up * i / 4; c.moveTo(x - 15, yy); c.lineTo(x + 15, yy - up / 5); } c.stroke();
      box(c, x - h + 6, gy - 13 - up, w - 12, 8, 4, '#ff5a3d'); box(c, x - h + 6, gy - 13 - up, w - 12, 3, 2, '#ffb39e'); poly(c, [[x - 6, gy - 22 - up], [x, gy - 30 - up + Math.sin(t * 6) * 3], [x + 6, gy - 22 - up]], '#ffd34d');
    } else if (it.k === 'platform') { oval(c, x, gy, h * 0.9, 5, 'rgba(0,0,0,.2)'); box(c, x - h, y, w, 15, 6, '#1c57b8'); box(c, x - h, y, w, 6, 4, '#8fc4ff'); c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < w / 26 - 1; i++) poly(c, [[x - h + 12 + i * 26, y + 13], [x - h + 20 + i * 26, y + 7], [x - h + 24 + i * 26, y + 7], [x - h + 16 + i * 26, y + 13]], 'rgba(255,255,255,.4)'); }
    else if (it.k === 'ice') { c.fillStyle = 'rgba(190,236,255,.92)'; c.beginPath(); c.ellipse(x, gy + 2, h, 11, 0, 0, TAU); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.stroke(); for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(x + i * h * 0.45 - 12, gy + 5); c.lineTo(x + i * h * 0.45 + 12, gy - 2); c.stroke(); } const s = (t * 0.8 + x) % 1; star(c, x + (s - 0.5) * w * 0.7, gy - 1, 5 * Math.sin(s * Math.PI), '#fff', 4); }
    else if (it.k === 'mud') { oval(c, x, gy + 2, h, 10, '#a8650f'); oval(c, x - 4, gy, h * 0.86, 7, '#f0a81e'); for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; dot(c, x - h * 0.5 + i * h * 0.5, gy - u * 4, 4 * (1 - u), '#ffd978'); } }
    else if (it.k === 'belt') { box(c, x - h, gy - 8, w, 14, 7, '#27324f'); c.save(); c.beginPath(); c.rect(x - h + 5, gy - 8, w - 10, 14); c.clip(); const o = ((t * 90 * it.dir) % 30 + 30) % 30; for (let i = -1; i < w / 30 + 1; i++) { const a = x - h + i * 30 + o; poly(c, [[a, gy - 6], [a + 9 * it.dir, gy - 1], [a, gy + 4], [a + 6 * it.dir, gy + 4], [a + 15 * it.dir, gy - 1], [a + 6 * it.dir, gy - 6]], '#ffd34d'); } c.restore(); }
    else if (it.k === 'bumper') { const k = 1 + (it.at > 0 ? 0.16 : 0); dot(c, x, y, 28 * k, '#7a1024'); dot(c, x, y, 25 * k, '#e0243d'); dot(c, x, y, 16 * k, '#fff'); star(c, x, y, 11 * k, '#e0243d'); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 21 * k, -2.6, -1.4); c.stroke(); }
    else if (it.k === 'wall') { box(c, x - h, y - 24, w, 48, 5, '#a8482e'); c.fillStyle = '#d9744f'; for (let r = 0; r < 3; r++) for (let i = -1; i < w / 30 + 1; i++) { const a = Math.max(x - h + 2, x - h + i * 30 + (r % 2) * 15 + 2), b = Math.min(x + h - 2, x - h + i * 30 + (r % 2) * 15 + 28); if (b > a) c.fillRect(a, y - 22 + r * 15.5, b - a, 13); } }
    else if (it.k === 'portal') { for (const [px, py, col] of [[x, y, '#a24bff'], [it.x2, it.y2, '#ff9a1f']]) { c.save(); c.translate(px, py); c.globalAlpha = 0.35; oval(c, 0, 0, 34, 48, col); c.globalAlpha = 1; for (let i = 0; i < 3; i++) { c.save(); c.rotate(Math.sin(t * 2 + i) * 0.12); c.strokeStyle = i ? col : '#fff'; c.lineWidth = 4 - i; c.beginPath(); c.ellipse(0, 0, 24 - i * 6 + Math.sin(t * 5 + i) * 2, 40 - i * 9, 0, 0, TAU); c.stroke(); c.restore(); } oval(c, 0, 0, 9, 17, '#12063a'); c.restore(); } }
    else if (it.k === 'laser') { box(c, x - 15, gy - 10, 30, 16, 4, '#46536f'); box(c, x - 9, gy - 14, 18, 6, 2, it.on || it.warn ? '#ff3b3b' : '#8894ad'); box(c, x - 13, 66, 26, 14, 4, '#46536f'); if (it.on) beam(c, x, 78, gy - 12, 1, t); else if (it.warn) warnLine(c, x, 78, gy - 12, t); }
    else if (it.k === 'orb' && it.on) { const yy = y + Math.sin(t * 3 + x) * 5; c.save(); c.globalAlpha = 0.35; dot(c, x, yy, 24 + Math.sin(t * 5) * 3, '#ffe27a'); c.restore(); star(c, x, yy, 17, '#d98200'); star(c, x, yy, 13.5, '#ffd34d'); dot(c, x - 3, yy - 3, 2.6, '#fff'); }
  }
  function beam(c, x, y0, y1, k, t) { for (const [w, col] of [[34, 'rgba(255,40,60,.25)'], [18, 'rgba(255,60,80,.6)'], [7, '#fff']]) { c.fillStyle = col; const q = w * k * (0.88 + Math.sin(t * 50) * 0.12); c.fillRect(x - q / 2, y0, q, y1 - y0); } oval(c, x, y1, 26 * k, 7, 'rgba(255,120,120,.8)'); }
  function warnLine(c, x, y0, y1, t) { c.save(); c.globalAlpha = 0.45 + 0.4 * Math.sin(t * 22); c.strokeStyle = '#ff3b3b'; c.lineWidth = 2.5; c.setLineDash([12, 9]); c.lineDashOffset = -t * 60; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.restore(); }
  // Aviso en el suelo: se llena según se acerca el golpe.
  function warnZone(c, x, w, u, t) { const h = w / 2, y = FLOOR + 6; c.save(); c.globalAlpha = 0.3 + 0.14 * Math.sin(t * 20); oval(c, x, y, h + 6, 13, '#ff2d3f'); c.globalAlpha = 0.85; oval(c, x, y, h * Math.min(1, u), 10 * Math.min(1, u), 'rgba(255,60,60,.75)'); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, h + 6, 13, 0, 0, TAU); c.stroke(); c.restore(); if (w < 400) { c.save(); c.globalAlpha = Math.floor(t * 8) % 2 ? 1 : 0.55; c.fillStyle = '#ffdf3d'; poly(c, [[x, y - 52], [x + 15, y - 26], [x - 15, y - 26]], '#ffdf3d'); c.fillStyle = INK; c.font = '900 20px Arial'; c.textAlign = 'center'; c.fillText('!', x, y - 29); c.restore(); } }

  function strike(c, h, t) {
    const u = h.wn ? h.t / h.wn : 1, age = h.t - h.wn, y = FLOOR + 6, life = h.lv || 0.5, grow = Math.min(1, age / 0.12) * Math.min(1, Math.max(0, (life - age) / 0.12 + 0.2));
    if (h.k === 'zone') {
      if (!h.on) { warnZone(c, h.x, h.w, u, t); if (h.look === 'tentacle') for (let i = 0; i < 4; i++) dot(c, h.x - 24 + i * 16, y - 2 - ((t * 2 + i * 0.3) % 1) * 12, 4, 'rgba(210,170,255,.8)'); if (h.look === 'icicle' || h.look === 'whistle') falling(c, h, -80 + u * 30, t); return; }
      if (h.look === 'icicle' || h.look === 'whistle') { falling(c, h, Math.min(1, age / 0.14) * (FLOOR - 30), t); return; }
      if (h.look === 'tentacle') { const H = 130 * grow; c.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? '#b566ea' : '#6d2b9c'; let px = h.x, py = y; for (let s = 1; s <= 9; s++) { const nx = h.x + Math.sin(t * 9 + s * 0.55) * s * 3.4, ny = y - H * s / 9; c.lineWidth = (34 - s * 3) * (pass ? 0.74 : 1); c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); if (pass && s % 2) dot(c, nx + 7, ny, 4.4 - s * 0.3, '#ffd0f3'); px = nx; py = ny; } } return; }
      for (let i = 0; i < 5; i++) { const w = h.w * (0.95 - i * 0.17), H = (62 + i * 13) * grow * (0.85 + Math.sin(t * 22 + i * 2) * 0.15), x = h.x; poly(c, [[x - w / 2, y], [x - w * 0.22, y - H * 0.6], [x + Math.sin(t * 15 + i) * 8, y - H], [x + w * 0.22, y - H * 0.55], [x + w / 2, y]], ['#c42a08', '#ff5a1f', '#ff8a1a', '#ffc23d', '#fff3b0'][i]); }
    } else if (h.k === 'floor') {
      if (!h.on) { c.save(); c.globalAlpha = 0.25 + u * 0.3 + Math.sin(t * 18) * 0.1; c.fillStyle = '#ff3b1f'; c.fillRect(-900, FLOOR - 2, W + 1800, 34); c.restore(); for (let i = 0; i < 12; i++) { const q = (t * 1.4 + i * 0.37) % 1; dot(c, 40 + i * 80, FLOOR + 14 - q * 26, 6 * (1 - q), '#ffc23d'); } return; }
      for (let i = -4; i < 26; i++) { const x = i * 48, H = (54 + Math.sin(i * 3 + t * 20) * 14) * grow; poly(c, [[x - 34, y + 16], [x - 10, y - H * 0.7], [x + Math.sin(t * 13 + i) * 8, y - H], [x + 12, y - H * 0.6], [x + 36, y + 16]], '#ff5a1f'); poly(c, [[x - 20, y + 16], [x, y - H * 0.55], [x + 22, y + 16]], '#ffc23d'); }
    } else if (h.k === 'wave') {
      if (!h.on) { c.save(); c.globalAlpha = 0.6 + Math.sin(t * 25) * 0.3; dot(c, h.x, FLOOR - 20, 9, h.look === 'slash' ? '#b79bff' : '#ffd34d'); c.restore(); return; }
      const d = Math.sign(h.vx) || 1; c.save(); c.translate(h.x, y); c.scale(d, 1);
      if (h.look === 'slash') { for (const [k, col] of [[1, '#4b34b8'], [0.74, '#8f73ff'], [0.42, '#f0e8ff']]) { c.fillStyle = col; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(40 * k, -34 * k - 4, -22, -66 * k); c.quadraticCurveTo(12 * k, -30 * k, -26, 0); c.fill(); } }
      else { for (let i = 0; i < 4; i++) { c.globalAlpha = 1 - i * 0.23; c.strokeStyle = i % 2 ? '#fff' : '#ffb02e'; c.lineWidth = 7 - i * 1.3; c.beginPath(); c.arc(-i * 15, 2, 28 - i * 3, Math.PI, TAU); c.stroke(); } }
      c.restore();
    } else if (h.k === 'beam') { if (!h.on) { warnLine(c, h.x, -200, FLOOR, t); if (h.vx) { c.save(); c.globalAlpha = 0.8; const d = Math.sign(h.vx); for (let i = 0; i < 3; i++) poly(c, [[h.x + d * (20 + i * 22), 300], [h.x + d * (36 + i * 22), 314], [h.x + d * (20 + i * 22), 328]], '#ff5a5a'); c.restore(); } } else beam(c, h.x, -300, FLOOR + 6, h.vx ? 0.9 : grow, t); }
    else if (h.k === 'hole') {
      const k = h.on ? Math.min(1, age * 4) * Math.min(1, (life - age) * 4) : u * 0.4; c.save(); c.translate(h.x, h.y); c.globalAlpha = 0.8;
      for (let i = 0; i < 26; i++) { const q = (t * 0.7 + i / 26) % 1, a = i * 2.4 + t * 2.6, r = (1 - q) * 150 * k; dot(c, Math.cos(a) * r, Math.sin(a) * r * 0.6, 2.6 * q + 0.6, i % 3 ? '#c79bff' : '#fff'); }
      c.globalAlpha = 1; c.rotate(t * 3); for (let i = 0; i < 4; i++) { c.strokeStyle = ['#ff9a1f', '#ff5fa8', '#a24bff', '#5fd0ff'][i]; c.lineWidth = 6 - i; c.beginPath(); c.ellipse(0, 0, (52 - i * 6) * k, (34 - i * 3) * k, i * 0.4, 0, TAU); c.stroke(); } c.rotate(-t * 3); dot(c, 0, 0, 27 * k, '#05020f'); c.restore();
    } else if (h.k === 'shot') shot(c, h, t);
  }
  function falling(c, h, y, t) {
    const yy = h.on ? y : 40 + Math.sin(t * 30) * 2; c.save(); c.translate(h.x, yy);
    if (h.look === 'icicle') { poly(c, [[-20, -70], [20, -70], [3, 36], [-3, 36]], '#5fd0ff'); poly(c, [[-14, -70], [0, -70], [-1, 30]], '#e6faff'); }
    else { c.rotate(h.on ? 0 : Math.sin(t * 26) * 0.12); dot(c, 0, 0, 27, '#8a6400'); dot(c, 0, 0, 23, '#ffd34d'); box(c, 6, -26, 34, 16, 4, '#ffd34d'); box(c, -8, -12, 16, 11, 3, '#5a4100'); dot(c, 0, 9, 6, '#8a6400'); } c.restore();
    if (h.on) { c.save(); c.globalAlpha = 0.7; oval(c, h.x, FLOOR + 6, h.w * 0.7, 9, '#fff'); c.restore(); }
  }
  function shot(c, h, t) {
    if (!h.on) { if (h.look === 'meteor') warnZone(c, h.x, 78, h.t / h.wn, t); else if (h.x < 0 || h.x > W) { const x = h.x < 0 ? 24 : W - 24, d = h.x < 0 ? 1 : -1; c.save(); c.globalAlpha = Math.floor(t * 9) % 2 ? 1 : 0.4; poly(c, [[x, h.y - 16], [x + 20 * d, h.y], [x, h.y + 16]], '#ff3b3b'); c.restore(); } return; }
    if (h.look === 'meteor' && h.y < FLOOR - 40) warnZone(c, h.x, 78, 1, t);
    c.save(); c.translate(h.x, h.y); const d = Math.sign(h.vx) || 1;
    if (h.look === 'snow') { dot(c, 0, 0, 18, '#9fd4f2'); dot(c, -2, -2, 15.5, '#fff'); }
    else if (h.look === 'coil') { c.rotate(t * 9); c.strokeStyle = '#5a3a2a'; c.lineWidth = 7; for (const [w, col] of [[7, '#7a2c10'], [4, '#ff8a4d']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (let i = -3; i < 3; i++) { c.moveTo(-10, i * 6); c.lineTo(10, i * 6 + 5); } c.stroke(); } }
    else if (h.look === 'card') { c.rotate(t * 10); box(c, -12, -17, 24, 34, 3, '#fff'); c.strokeStyle = '#2a1658'; c.lineWidth = 2; c.strokeRect(-12, -17, 24, 34); c.fillStyle = h.id % 2 ? '#d8315b' : '#2a1658'; c.font = '900 20px Arial'; c.textAlign = 'center'; c.fillText(h.id % 2 ? '♥' : '♠', 0, 7); }
    else if (h.look === 'honey') { dot(c, 0, 0, 16, '#d98200'); dot(c, -2, -3, 13, '#ffb92e'); dot(c, -5, -7, 4, '#fff3c4'); }
    else if (h.look === 'drone') { c.scale(d, 1); for (const x of [-13, 13]) { c.fillStyle = 'rgba(220,235,255,.7)'; c.beginPath(); c.ellipse(x, -17, 15 * Math.abs(Math.cos(t * 40 + x)) + 3, 2.4, 0, 0, TAU); c.fill(); c.fillStyle = '#46536f'; c.fillRect(x - 1.5, -17, 3, 9); } box(c, -18, -10, 36, 18, 7, '#8fa7c4'); box(c, -18, -10, 36, 6, 5, '#d5e2f2'); dot(c, 11, 0, 5, '#0d1b33'); dot(c, 12, 0, 3, '#ff3b3b'); }
    else if (h.look === 'bee') { c.scale(d, 1); c.translate(0, Math.sin(t * 9 + h.id) * 5); c.globalAlpha = 0.8; c.save(); c.rotate(-0.5 + Math.sin(t * 60) * 0.5); oval(c, -4, -15, 6, 11, '#e4f8ff'); c.restore(); c.globalAlpha = 1; oval(c, 0, 0, 17, 12, '#1b1b1b'); oval(c, 1, 0, 16, 11, '#f6b51e'); c.fillStyle = '#1b1b1b'; c.fillRect(-9, -9, 5, 18); c.fillRect(0, -11, 5, 22); poly(c, [[-15, -4], [-25, 0], [-15, 4]], '#1b1b1b'); dot(c, 11, -3, 3.2, '#fff'); dot(c, 12, -3, 1.6, '#1b1b1b'); }
    else if (h.look === 'meteor') { for (let i = 0; i < 4; i++) poly(c, [[-16 + i * 3, -6], [Math.sin(t * 20 + i) * 6, -78 + i * 14], [16 - i * 3, -6]], ['#c42a08', '#ff5a1f', '#ffa52e', '#ffe58a'][i]); dot(c, 0, 0, 21, '#4b2b2b'); dot(c, -4, -5, 14, '#7a4a42'); dot(c, 6, 5, 4, '#321a1a'); dot(c, -7, 6, 3, '#321a1a'); }
    c.restore();
  }
  function under(ctx, s, t) { const w = s.wd; if (!w) return; for (const it of w.it) if (it.k !== 'orb') { ctx.save(); item(ctx, it, t); ctx.restore(); } }
  function over(ctx, s, t) {
    const w = s.wd; if (!w) return; for (const it of w.it) if (it.k === 'orb') { ctx.save(); item(ctx, it, t); ctx.restore(); }
    for (const h of w.hz) { ctx.save(); strike(ctx, h, t); ctx.restore(); }
    if (s.rl && Math.abs(s.rl.wind || 0) > 20) { const v = s.rl.wind, d = Math.sign(v); ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; for (let i = 0; i < 26; i++) { const u = ((t * (0.5 + (i % 5) * 0.12) + i * 0.137) % 1), x = d > 0 ? u * 1200 - 120 : 1080 - u * 1200, y = 70 + (i * 67) % 380; ctx.globalAlpha = 0.4 * Math.min(1, Math.abs(v) / 260); ctx.lineWidth = 1.5 + i % 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - d * (30 + i % 4 * 16), y + 2); ctx.stroke(); } ctx.restore(); }
    s.p.forEach((p, i) => { if (p.iv) { ctx.save(); ctx.translate(p.x, p.y - 122); ctx.strokeStyle = '#d9a6ff'; ctx.lineWidth = 3.4; ctx.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.42 + t * 7; ctx.lineTo(Math.cos(a) * k * 0.42, Math.sin(a) * k * 0.26); } ctx.stroke(); ctx.restore(); } void i; });
  }

  // Marcador de jefe: su vida arriba y tus corazones a la izquierda.
  let shown = 1, last = '';
  function hud(ctx, s, info, t) {
    const v = R.view, B = s.wd.boss, def = Bosses.BY_ID[B.id], narrow = v.VW < 760, k = narrow ? v.VW / 520 : 1, w = narrow ? 460 : 540, mid = v.VW / 2 / k, y0 = narrow ? 58 : 12, real = B.hp / B.max;
    if (last !== B.id) { shown = 1; last = B.id; } shown += (real - shown) * 0.08;
    ctx.save(); R.viewIn(ctx); ctx.scale(k, k); ctx.textBaseline = 'alphabetic';
    const x = mid - w / 2; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14; box(ctx, x - 6, y0, w + 12, 50, 9, 'rgba(8,16,44,.88)'); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = 'italic 800 23px ' + F; ctx.fillText(def.name.toUpperCase(), x + 8, y0 + 22);
    ctx.textAlign = 'right'; ctx.font = '700 15px ' + F; ctx.fillStyle = '#ffd9a0'; ctx.fillText('FASE ' + (B.ph + 1) + ' DE ' + B.n, x + w - 8, y0 + 20);
    box(ctx, x + 6, y0 + 28, w - 12, 15, 5, '#2a1020'); const bw = w - 16; box(ctx, x + 8, y0 + 30, Math.max(0, bw * shown), 11, 3, '#fff'); if (real > 0) { const g = ctx.createLinearGradient(0, y0 + 30, 0, y0 + 41); g.addColorStop(0, B.hurt > 0 ? '#fff' : '#ff7a6b'); g.addColorStop(1, B.hurt > 0 ? '#ffd0d0' : '#d3172f'); box(ctx, x + 8, y0 + 30, bw * real, 11, 3, g); }
    ctx.fillStyle = 'rgba(8,16,44,.95)'; for (let i = 1; i < B.n; i++) ctx.fillRect(x + 8 + bw * i / B.n - 1.5, y0 + 29, 3, 13);
    // reloj
    const sec = Math.max(0, Math.ceil(s.t)), hot = sec <= 15; box(ctx, mid - 42, y0 + 54, 84, 27, 8, hot ? '#d3172f' : 'rgba(8,16,44,.82)'); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'italic 800 21px ' + F; ctx.fillText(Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), mid, y0 + 75);
    // tus corazones: cada uno son dos puntos del jefe
    const n = Math.ceil(B.mh / 2), tight = !narrow && x < 104 + n * 26, hx = narrow ? mid - n * 13 + 13 : 104, hy = narrow ? y0 + 100 : tight ? 88 : 34; for (let i = 0; i < n; i++) { const full = B.hearts - i * 2, beat = B.hearts <= 4 && full > 0 ? 1 + Math.sin(t * 10) * 0.12 : 1; heart(ctx, hx + i * 26, hy, 11 * beat, full >= 2 ? 1 : full === 1 ? 0.5 : 0); }
    // tu barra de SUPER
    const m = s.p[0].m, sy = narrow ? y0 + 118 : hy + 20, sx = narrow ? mid - 85 : 92, on = m >= 100; box(ctx, sx, sy, 170, 14, 7, 'rgba(8,16,44,.8)'); box(ctx, sx + 2, sy + 2, 166 * Math.min(1, m / 100), 10, 5, on ? (Math.floor(t * 6) % 2 ? '#fff3a0' : '#ffb02e') : '#1b86ff'); ctx.fillStyle = '#fff'; ctx.font = '800 11px ' + F; ctx.textAlign = 'center'; ctx.fillText(on ? 'SUPER LISTA' : 'SUPER', sx + 85, sy + 11);
    if (s.wd.cast && s.ph === 'play') { const c = s.wd.cast, a = Math.min(1, c.t * 7) * Math.min(1, (1.5 - c.t) * 4), yy = narrow ? y0 + 172 : 128; ctx.globalAlpha = Math.max(0, a); ctx.font = 'italic 800 34px ' + F; const tw = ctx.measureText(c.name.toUpperCase()).width + 56; poly(ctx, [[mid - tw / 2 - 12, yy - 32], [mid + tw / 2, yy - 32], [mid + tw / 2 + 12, yy + 12], [mid - tw / 2, yy + 12]], def.color); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeText(c.name.toUpperCase(), mid, yy); ctx.fillText(c.name.toUpperCase(), mid, yy); }
    ctx.restore();
  }
  function heart(c, x, y, r, fill) { const path = () => { c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.4, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.9, y - r * 1.4, x + r * 1.7, y - r * 0.1, x, y + r); }; path(); c.fillStyle = 'rgba(8,16,44,.8)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); if (fill) { c.save(); path(); c.clip(); c.fillStyle = '#ff3355'; c.fillRect(x - r * 2, y - r * 2, fill === 1 ? r * 4 : r * 2, r * 4); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(x - r * 0.45, y - r * 0.45, r * 0.3, r * 0.2, -0.6, 0, TAU); c.fill(); c.restore(); } }

  // Presentación: el jefe llena la pantalla y su nombre cae de golpe.
  function intro(ctx, s, info, t) {
    const v = R.view, B = s.wd.boss, def = Bosses.BY_ID[B.id], u = 1 - (s.pt - 0.7) / 2.9, VW = v.VW, VH = v.VH, port = v.portrait, out = Math.min(1, Math.max(0, (u - 0.92) / 0.08)); if (u >= 1) return false;
    ctx.save(); R.viewIn(ctx); ctx.globalAlpha = 1 - out; const g = ctx.createRadialGradient(VW * 0.62, VH * 0.5, 30, VW * 0.62, VH * 0.5, Math.max(VW, VH) * 0.8); g.addColorStop(0, def.color); g.addColorStop(0.55, '#1a1238'); g.addColorStop(1, '#05040f'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.save(); ctx.globalAlpha *= 0.22; ctx.translate(VW * (port ? 0.5 : 0.68), VH * 0.5); ctx.rotate(t * 0.12); for (let i = 0; i < 16; i++) { ctx.rotate(TAU / 16); poly(ctx, [[0, 0], [1400, -60], [1400, 60]], i % 2 ? '#fff' : 'rgba(0,0,0,0)'); } ctx.restore();
    const a = Math.min(1, u * 5), ease = 1 - Math.pow(1 - a, 3), z = (port ? VW / 210 : VH / 190) * (1 + u * 0.08), size = info[1].size || 1;
    ctx.save(); ctx.translate(VW * (port ? 0.5 : 0.7) + (1 - ease) * VW * 0.6, VH * (port ? 0.5 : 0.98)); ctx.scale(-z / size, z / size); ctx.translate(0, -FLOOR); R.drawPlayer(ctx, { x: 0, y: FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 }, Object.assign({}, info[1]), t, { noTag: true, mood: 'flex' }); ctx.restore();
    const n = Math.min(1, Math.max(0, (u - 0.2) / 0.1)), k = 1 + Math.pow(1 - n, 2) * 2.2, fs = port ? VW * 0.15 : Math.min(VH * 0.2, VW * 0.11), nx = VW * (port ? 0.5 : 0.06), ny = VH * (port ? 0.61 : 0.55);
    if (n > 0) { ctx.save(); ctx.globalAlpha *= n; ctx.translate(nx, ny); ctx.scale(k, k); ctx.rotate(-0.045); ctx.textAlign = port ? 'center' : 'left'; ctx.lineJoin = 'round'; ctx.font = '700 ' + fs * 0.3 + 'px ' + F; ctx.fillStyle = '#ffe27a'; ctx.fillText('JEFE ' + (Bosses.LIST.indexOf(def) + 1) + ' DE 10', 0, -fs * (def.name.length > 9 && !port ? 1.85 : 1)); ctx.font = 'italic 800 ' + fs + 'px ' + F; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = fs * 0.1; const words = def.name.length > 9 && !port ? def.name.toUpperCase().split(/ (?=[^ ]+$)/) : [def.name.toUpperCase()]; words.forEach((wd, i) => { const yy = (i - words.length + 1) * fs * 0.88; ctx.strokeText(wd, 0, yy, VW * (port ? 0.92 : 0.52)); ctx.fillStyle = '#fff'; ctx.fillText(wd, 0, yy, VW * (port ? 0.92 : 0.52)); }); ctx.font = '500 ' + fs * 0.3 + 'px ' + F; ctx.fillStyle = '#fff'; ctx.fillText(def.tag, 0, fs * 0.44); ctx.restore(); }
    ctx.restore(); return true;
  }
  window.WorldArt = { item, under, over, hud, intro, heart, star };
})();
