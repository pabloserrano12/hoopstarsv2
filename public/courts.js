/* Escenarios: fondo, valla y suelo de cada pista. El público, los aros y los jugadores los pone render.js.
   `b` son los límites visibles en coordenadas de cancha: en pantallas anchas o en vertical se ve más de 960×540. */
(function () {
  'use strict';
  const { W, H, FLOOR, THREE } = Sim, TAU = Math.PI * 2;
  const WALL = FLOOR - 118, LINE = FLOOR - 60, STAND0 = 56, STAND1 = 208;
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const T = {
    arena: { sky: ['#0a1a44', '#1d4a9a', '#4d8fe0'], stand: null, floor: ['#e1a560', '#cf8d47', '#b3722f'], paint: ['rgba(18,86,200,.9)', 'rgba(36,120,230,.78)'], line: '#fff', tex: 'wood', gloss: 0.28 },
    beach: { sky: ['#2a62c4', '#ff9a62', '#ffd894'], stand: '#8a5a34', floor: ['#f7dca0', '#eec77e', '#d8a75a'], paint: ['rgba(0,170,180,.82)', 'rgba(20,200,200,.62)'], line: '#fff', tex: 'sand', gloss: 0.1 },
    rooftop: { sky: ['#070a24', '#1c1650', '#5a2a7a'], stand: '#171a3c', floor: ['#3b4066', '#2b2f52', '#1c1f3b'], paint: ['rgba(255,45,150,.5)', 'rgba(255,45,150,.28)'], line: '#7df3ff', tex: 'grit', gloss: 0.16 },
    street: { sky: ['#3b4fa8', '#e8896a', '#ffd9a0'], stand: '#5c6270', floor: ['#7d7f92', '#62647a', '#474a60'], paint: ['rgba(206,44,52,.82)', 'rgba(236,84,60,.62)'], line: '#ffe066', tex: 'grit', gloss: 0.05 },
    space: { sky: ['#02030f', '#0b0a2e', '#1f1455'], stand: '#1c2150', floor: ['#4a4f8c', '#34386e', '#1e2149'], paint: ['rgba(80,240,220,.42)', 'rgba(80,240,220,.22)'], line: '#b6fff4', tex: 'grid', gloss: 0.2 },
    volcano: { sky: ['#190509', '#4a0f12', '#b5381a'], stand: '#3a1a1c', floor: ['#4a3a3c', '#352a2d', '#201a1e'], paint: ['rgba(255,96,20,.62)', 'rgba(255,140,30,.4)'], line: '#ffcf6b', tex: 'crack', gloss: 0.06 },
  };
  const ICE = { floor: ['#e9f8ff', '#bfe6fb', '#8cc6ea'], paint: ['rgba(40,120,220,.55)', 'rgba(70,150,240,.35)'], line: '#1f63b8', tex: 'ice', gloss: 0.6 };
  const theme = (id) => T[id] || T.arena;

  const grad = (ctx, y0, y1, cols) => { const g = ctx.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; };
  const glow = (ctx, x, y, r, c0, c1) => { const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };

  function stars(ctx, t, b, n) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.5) + i));
      const s = 0.8 + hash(i * 3) * 1.8;
      ctx.fillRect(b.X0 + hash(i * 7 + 1) * (b.X1 - b.X0), b.Y0 + hash(i * 5 + 2) * (WALL - b.Y0), s, s);
    }
    ctx.globalAlpha = 1;
  }
  // Edificios con ventanas encendidas; `k` separa las capas de profundidad.
  function skyline(ctx, t, b, base, hMin, hMax, w, color, win, k) {
    for (let i = Math.floor(b.X0 / w) - 1; i * w < b.X1; i++) {
      const h = hMin + hash(i * 9 + k) * (hMax - hMin), x = i * w, bw = w - 3;
      ctx.fillStyle = color; ctx.fillRect(x, base - h, bw, h);
      if (hash(i + k * 4) > 0.75) ctx.fillRect(x + bw / 2 - 1, base - h - 14, 2, 14);
      for (let wy = base - h + 6; wy < base - 6; wy += 10) for (let wx = x + 5; wx < x + bw - 6; wx += 9) {
        const n = hash(wx * 1.7 + wy * 3.1 + k);
        if (n > 0.52) { ctx.fillStyle = win[Math.floor(n * 40) % win.length]; ctx.globalAlpha = n > 0.97 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + wx)) : 0.85; ctx.fillRect(wx, wy, 4, 5); }
      }
      ctx.globalAlpha = 1;
    }
  }
  function palm(ctx, t, x, base, h, dir) {
    const sway = Math.sin(t * 0.9 + x) * 6, tx = x + dir * 26 + sway, ty = base - h;
    ctx.strokeStyle = '#7a4c28'; ctx.lineCap = 'round'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x - dir * 10, base - h * 0.55, tx, ty); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 2;
    for (let i = 1; i < 9; i++) { const u = i / 9, px = (1 - u) * (1 - u) * x + 2 * u * (1 - u) * (x - dir * 10) + u * u * tx, py = (1 - u) * (1 - u) * base + 2 * u * (1 - u) * (base - h * 0.55) + u * u * ty; ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py - 2); ctx.stroke(); }
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 1.08 + i * Math.PI * 1.16 / 6, L = 58 + (i % 2) * 10, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.62 + 22 + Math.sin(t * 1.4 + i) * 3;
      ctx.fillStyle = i % 2 ? '#2f9c52' : '#23803f'; ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.55, ty + Math.sin(a) * L * 0.9 - 12, ex, ey); ctx.quadraticCurveTo(tx + Math.cos(a) * L * 0.4, ty + Math.sin(a) * L * 0.4 + 8, tx, ty + 6); ctx.fill();
    }
    ctx.fillStyle = '#6b3f1c'; for (const d of [-5, 4]) { ctx.beginPath(); ctx.arc(tx + d, ty + 7, 5, 0, TAU); ctx.fill(); }
  }

  // Graderío bajo del pabellón, desenfocado: se dibuja una vez y se repite.
  let bowl = null;
  function lowerBowl() {
    if (bowl) return bowl; const c = document.createElement('canvas'), k = 2, w = 420, h = WALL - 204; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = grad(x, 0, h, ['#071238', '#0c1e58', '#12307c']); x.fillRect(0, 0, w, h);
    for (let r = 0; r < 9; r++) { const y = 12 + r * 16.5; x.fillStyle = 'rgba(2,6,30,.5)'; x.fillRect(0, y + 9, w, 7); x.fillStyle = 'rgba(120,170,255,.1)'; x.fillRect(0, y + 15, w, 1.4); for (let i = 0; i < 28; i++) { const q = hash(i * 7.3 + r * 41), px = i * 15 + (r % 2) * 7 + q * 3, py = y + hash(i + r * 9) * 3; if (px > w - 9 || q > 0.94) continue; x.globalAlpha = 0.4 + r * 0.05; x.fillStyle = ['#d1492a', '#2c6fd6', '#e6ecff', '#8790c8', '#e0a83a', '#33406f'][Math.floor(q * 6.3)]; x.beginPath(); x.roundRect(px, py + 4, 11, 12, 4); x.fill(); x.fillStyle = ['#c98d64', '#8a5637', '#e2b48c', '#5a3524'][Math.floor(hash(i * 3 + r) * 4)]; x.beginPath(); x.arc(px + 5.5, py, 4.1, 0, TAU); x.fill(); x.globalAlpha = 1; } }
    x.fillStyle = grad(x, 0, h, ['rgba(3,8,40,.7)', 'rgba(6,18,70,.34)', 'rgba(10,40,130,.16)']); x.fillRect(0, 0, w, h); return (bowl = c);
  }
  const BACK = {
    arena(ctx, t, b) {
      const seats = lowerBowl(), sw = 420; for (let i = Math.floor(b.X0 / sw); i * sw < b.X1; i++) ctx.drawImage(seats, i * sw, 204, sw + 0.5, WALL - 204);
      // anillo de pantallas entre las dos gradas
      ctx.fillStyle = '#050b2a'; ctx.fillRect(b.X0, 186, b.X1 - b.X0, 22); ctx.fillStyle = 'rgba(80,170,255,.9)'; ctx.fillRect(b.X0, 186, b.X1 - b.X0, 1.6); ctx.fillRect(b.X0, 206.4, b.X1 - b.X0, 1.6);
      ctx.font = 'italic 800 15px "Barlow Condensed",Arial,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; for (let i = Math.floor(b.X0 / 170); i * 170 < b.X1; i++) { ctx.fillStyle = i % 2 ? '#ffb02e' : '#9fdcff'; ctx.fillText(i % 2 ? 'DEFENSE!' : 'HOOPSTARS', i * 170 + 16, 197.5); } ctx.textBaseline = 'alphabetic';
      if (b.Y0 < 0) { // techo del pabellón: cerchas, anfiteatro y focos (se ve en vertical)
        ctx.fillStyle = grad(ctx, b.Y0, 0, ['#03071a', '#0a1a44']); ctx.fillRect(b.X0, b.Y0, b.X1 - b.X0, -b.Y0 + 1);
        for (let r = 0; r < 7; r++) { const y = -18 - r * 20; if (y < b.Y0) break; for (let x = Math.floor(b.X0 / 15) * 15; x < b.X1; x += 15) { const n = hash(x * 0.3 + r * 17); ctx.globalAlpha = 0.5 - r * 0.05; ctx.fillStyle = ['#ff7a4d', '#4da3ff', '#ffd34d', '#dfe6ff', '#7f8bd0'][Math.floor(n * 5)]; ctx.beginPath(); ctx.arc(x + n * 6 + (r % 2) * 7, y + Math.sin(t * 5 + n * 9) * 2, 4.6, 0, TAU); ctx.fill(); } }
        ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(150,180,255,.22)'; ctx.lineWidth = 3;
        const ty = Math.min(-170, b.Y0 * 0.62);
        ctx.beginPath(); ctx.moveTo(b.X0, ty); ctx.lineTo(b.X1, ty); ctx.moveTo(b.X0, ty - 26); ctx.lineTo(b.X1, ty - 26);
        for (let x = Math.floor(b.X0 / 40) * 40; x < b.X1; x += 40) { ctx.moveTo(x, ty); ctx.lineTo(x + 20, ty - 26); ctx.lineTo(x + 40, ty); }
        ctx.stroke();
      }
      for (let i = Math.floor((b.X0 - 70) / 164); 70 + i * 164 < b.X1 + 80; i++) {
        const x = 70 + i * 164, sw = Math.sin(t * 0.6 + i) * 14, y0 = Math.max(b.Y0, -8);
        const g = ctx.createLinearGradient(x, y0, x + sw, 300); g.addColorStop(0, 'rgba(255,248,225,.34)'); g.addColorStop(1, 'rgba(255,248,225,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 10, y0); ctx.lineTo(x + 10, y0); ctx.lineTo(x + sw + 70, 300); ctx.lineTo(x + sw - 70, 300); ctx.closePath(); ctx.fill();
        glow(ctx, x, 5, 20, 'rgba(255,250,220,.95)', 'rgba(255,246,208,0)');
      }
    },
    beach(ctx, t, b) {
      glow(ctx, 480, 286, 230, 'rgba(255,244,190,.95)', 'rgba(255,190,110,0)');
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(480, 286, 40, 0, TAU); ctx.fill();
      ctx.fillStyle = grad(ctx, 290, WALL + 2, ['#2f86c9', '#1b5f9f']); ctx.fillRect(b.X0, 290, b.X1 - b.X0, WALL - 288);
      for (let i = 0; i < 46; i++) { const y = 293 + hash(i) * 56, x = b.X0 + ((hash(i * 3) * (b.X1 - b.X0) + t * (4 + i % 5)) % (b.X1 - b.X0)), near = Math.max(0, 1 - Math.abs(x - 480) / 260); ctx.fillStyle = 'rgba(255,240,190,' + (0.18 + near * 0.6) + ')'; ctx.fillRect(x, y, 10 + hash(i * 7) * 26, 1.6); }
      for (const [x0, s] of [[250, 1], [700, 0.7]]) { const x = x0 + Math.sin(t * 0.1 + x0) * 30, y = 303 + Math.sin(t + x0) * 1.5; ctx.fillStyle = '#7a3b22'; ctx.beginPath(); ctx.moveTo(x - 18 * s, y); ctx.lineTo(x + 18 * s, y); ctx.lineTo(x + 11 * s, y + 7 * s); ctx.lineTo(x - 11 * s, y + 7 * s); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x, y - 34 * s); ctx.lineTo(x + 17 * s, y - 4); ctx.fill(); }
    },
    rooftop(ctx, t, b) {
      stars(ctx, t, b, 70);
      const my = b.Y0 < -60 ? b.Y0 * 0.5 : 246;
      glow(ctx, 690, my, 90, 'rgba(230,235,255,.5)', 'rgba(200,210,255,0)'); ctx.fillStyle = '#f2f4ff'; ctx.beginPath(); ctx.arc(690, my, 22, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(160,170,210,.5)'; ctx.beginPath(); ctx.arc(684, my - 5, 5, 0, TAU); ctx.arc(698, my + 6, 3.5, 0, TAU); ctx.fill();
      skyline(ctx, t, b, WALL + 4, 70, 150, 62, '#1a1447', ['#ffd98a', '#8fb8ff'], 1);
      skyline(ctx, t, b, WALL + 4, 30, 96, 46, '#0d0b2b', ['#ffc95e', '#ff7ac0', '#7df3ff'], 7);
    },
    street(ctx, t, b) {
      ctx.fillStyle = '#b4573c'; ctx.fillRect(b.X0, 206, b.X1 - b.X0, WALL - 204);
      ctx.fillStyle = 'rgba(80,25,12,.28)';
      for (let r = 0, y = 206; y < WALL; y += 9, r++) { ctx.fillRect(b.X0, y, b.X1 - b.X0, 1); for (let x = Math.floor(b.X0 / 22) * 22 + (r % 2) * 11; x < b.X1; x += 22) ctx.fillRect(x, y, 1, 9); }
      for (let i = Math.floor(b.X0 / 240); i * 240 < b.X1; i++) { const x = i * 240 + 20; ctx.fillStyle = '#e9e2d4'; ctx.fillRect(x, 222, 50, 74); ctx.fillStyle = '#38506e'; ctx.fillRect(x + 5, 227, 40, 64); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 23, 227, 3, 64); ctx.fillRect(x + 5, 257, 40, 3); }
      // luz del atardecer sobre el ladrillo, sombras de la pared y ventanas encendidas
      const wl = ctx.createLinearGradient(b.X0, 0, b.X1, 0); wl.addColorStop(0, 'rgba(24,8,64,.5)'); wl.addColorStop(0.5, 'rgba(255,170,80,.3)'); wl.addColorStop(1, 'rgba(24,8,64,.5)'); ctx.fillStyle = wl; ctx.fillRect(b.X0, 206, b.X1 - b.X0, WALL - 204); ctx.fillStyle = grad(ctx, 206, 246, ['rgba(20,6,50,.6)', 'rgba(20,6,50,0)']); ctx.fillRect(b.X0, 206, b.X1 - b.X0, 40);
      for (let i = Math.floor(b.X0 / 240); i * 240 < b.X1; i++) { const x = i * 240 + 45; if (hash(i * 5 + 2) < 0.3) continue; ctx.fillStyle = 'rgba(255,214,120,.85)'; ctx.fillRect(x - 20, 227, 18, 30); ctx.fillRect(x + 1, 227, 18, 30); ctx.fillStyle = 'rgba(255,184,90,.7)'; ctx.fillRect(x - 20, 260, 18, 31); ctx.fillRect(x + 1, 260, 18, 31); glow(ctx, x, 258, 70, 'rgba(255,190,90,.34)', 'rgba(255,170,60,0)'); }
      ctx.save(); ctx.font = 'italic 900 58px "Arial Black",Arial'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      for (const [txt, x, y, c, r] of [['HOOPS', 375, 300, '#ffd34d', -0.05], ['BARRIO', 625, 304, '#4be0c0', 0.04]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.lineWidth = 12; ctx.strokeStyle = '#1b1430'; ctx.strokeText(txt, 0, 0, 200); ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.strokeText(txt, 0, 0, 200); ctx.fillStyle = c; ctx.fillText(txt, 0, 0, 200); ctx.restore(); }
      ctx.restore();
    },
    space(ctx, t, b) {
      stars(ctx, t, b, 130);
      glow(ctx, 330, 270, 200, 'rgba(150,70,230,.28)', 'rgba(150,70,230,0)');
      const g = ctx.createRadialGradient(655, 250, 8, 680, 280, 96); g.addColorStop(0, '#8fe0ff'); g.addColorStop(0.5, '#2f7fe0'); g.addColorStop(1, '#0b2463');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(680, 280, 78, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(680, 280, 78, 0, TAU); ctx.clip(); ctx.fillStyle = 'rgba(96,205,120,.85)';
      for (let i = 0; i < 7; i++) { const x = 580 + ((hash(i) * 220 + t * 5) % 220); ctx.beginPath(); ctx.ellipse(x, 220 + hash(i * 5) * 120, 24 + hash(i * 2) * 20, 10 + hash(i * 8) * 10, hash(i) * 2, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#e8a35c'; ctx.beginPath(); ctx.arc(262, 262, 26, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,220,160,.8)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(262, 262, 48, 11, -0.3, 0, TAU); ctx.stroke();
      const s = (t * 0.13) % 1; if (s < 0.25) { const u = s / 0.25; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(200 + u * 500, 214 + u * 90); ctx.lineTo(150 + u * 500, 205 + u * 90); ctx.stroke(); }
    },
    volcano(ctx, t, b) {
      ctx.fillStyle = '#2a0c10'; ctx.beginPath(); ctx.moveTo(230, WALL + 2); ctx.lineTo(430, 214); ctx.lineTo(530, 214); ctx.lineTo(730, WALL + 2); ctx.fill();
      glow(ctx, 480, 214, 130 + Math.sin(t * 3) * 10, 'rgba(255,170,50,.75)', 'rgba(255,90,20,0)');
      ctx.strokeStyle = '#ff7a1a'; ctx.lineCap = 'round';
      for (const [x, d] of [[455, -52], [482, 6], [510, 60]]) { ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, 216); ctx.bezierCurveTo(x + d * 0.2, 250, x + d * 0.4 + 12, 290, x + d, WALL); ctx.stroke(); }
      ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 2.5; for (const [x, d] of [[455, -52], [482, 6], [510, 60]]) { ctx.beginPath(); ctx.moveTo(x, 216); ctx.bezierCurveTo(x + d * 0.2, 250, x + d * 0.4 + 12, 290, x + d, WALL); ctx.stroke(); }
      for (let i = 0; i < 50; i++) { const u = (hash(i) + t * (0.08 + hash(i * 2) * 0.12)) % 1; ctx.globalAlpha = (1 - u) * 0.9; ctx.fillStyle = i % 3 ? '#ff9a3c' : '#ffe08a'; ctx.beginPath(); ctx.arc(b.X0 + hash(i * 11) * (b.X1 - b.X0) + Math.sin(t + i) * 14, WALL - u * (WALL - Math.max(b.Y0, -160)), 1 + hash(i * 4) * 2, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    },
  };

  // Cielo + decorado + estructura de la grada (el público se dibuja encima).
  function back(ctx, t, id, b) {
    const th = theme(id);
    ctx.fillStyle = grad(ctx, Math.min(0, id === 'arena' ? 0 : b.Y0 * 0.6), WALL, th.sky); ctx.fillRect(b.X0, b.Y0, b.X1 - b.X0, FLOOR - b.Y0);
    (BACK[id] || BACK.arena)(ctx, t, b);
    if (th.stand) {
      ctx.fillStyle = 'rgba(0,0,0,.28)'; for (let x = Math.floor(b.X0 / 160) * 160 + 40; x < b.X1; x += 160) ctx.fillRect(x, STAND1, 9, WALL - STAND1);
      ctx.fillStyle = th.stand; ctx.fillRect(b.X0, STAND0, b.X1 - b.X0, STAND1 - STAND0);
      for (let y = STAND0 + 24; y < STAND1; y += 25) { ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(b.X0, y, b.X1 - b.X0, 4); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(b.X0, y + 4, b.X1 - b.X0, 2); }
    }
  }
  // Lo que va entre el público y la pista: valla publicitaria, barandilla, roca...
  function wall(ctx, t, id, b) {
    const w = b.X1 - b.X0, y = WALL;
    if (id === 'beach') {
      ctx.fillStyle = grad(ctx, y, LINE, ['#ffe6ae', '#f0cb86']); ctx.fillRect(b.X0, y, w, 58);
      ctx.fillStyle = 'rgba(200,150,80,.35)'; for (let x = Math.floor(b.X0 / 90) * 90; x < b.X1; x += 90) { ctx.beginPath(); ctx.ellipse(x + 40, y + 58, 60, 20, 0, Math.PI, 0); ctx.fill(); }
      [[330, '#ff5b6e'], [356, '#36c9ff'], [604, '#ffd34d'], [630, '#7ae08a']].forEach(([x, c], i) => { ctx.save(); ctx.translate(x, y + 56); ctx.rotate((i % 2 ? 1 : -1) * 0.08); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -40, 10, 44, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-1.5, -82, 3, 84); ctx.restore(); });
      palm(ctx, t, 168, FLOOR - 58, 196, -1); palm(ctx, t, 792, FLOOR - 58, 196, 1);
      return;
    }
    if (id === 'street') {
      ctx.fillStyle = 'rgba(40,46,58,.55)'; ctx.fillRect(b.X0, y - 26, w, 84); ctx.strokeStyle = 'rgba(214,222,236,.5)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let x = Math.floor(b.X0 / 14) * 14 - 84; x < b.X1; x += 14) { ctx.moveTo(x, y - 26); ctx.lineTo(x + 84, y + 58); ctx.moveTo(x + 84, y - 26); ctx.lineTo(x, y + 58); } ctx.stroke();
      ctx.fillStyle = '#c3ccd9'; ctx.fillRect(b.X0, y - 28, w, 4); for (let x = Math.floor(b.X0 / 160) * 160; x < b.X1; x += 160) ctx.fillRect(x - 3, y - 30, 6, 88);
      return;
    }
    const col = { rooftop: ['#1a1d42', '#0d0f28'], space: ['#2a2f72', '#14173f'], volcano: ['#3b2023', '#1c1013'] }[id] || ['#0d2a63', '#071a42'];
    ctx.fillStyle = grad(ctx, y, LINE, col); ctx.fillRect(b.X0, y, w, 54);
    if (id === 'volcano') { ctx.strokeStyle = 'rgba(255,120,30,.8)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = Math.floor(b.X0 / 60) * 60; x < b.X1; x += 60) { ctx.moveTo(x, y + 50); ctx.lineTo(x + 14, y + 30); ctx.lineTo(x + 8, y + 18); ctx.lineTo(x + 26, y + 4); } ctx.stroke(); }
    ctx.font = 'italic 900 25px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const a = neon(id); if (!window.Courts.quiet) sign(ctx, id, b.X0, b.X1, (t * 40) % 1160);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = id === 'arena' ? 'rgba(160,215,255,.55)' : a[0]; ctx.fillRect(b.X0, y, w, 2); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(b.X0, FLOOR - 66, w, 2);
  }
  const neon = (id) => ({ rooftop: ['#ff4fae', '#7df3ff'], space: ['#7dfff0', '#c9b0ff'], volcano: ['#ffb347', '#ffe08a'] }[id] || ['#ffffff', '#7fd0ff']);
  // El letrero que corre por la valla.
  function sign(ctx, id, x0, x1, off) {
    const words = { rooftop: ['SKY LEAGUE', 'HOOPSTARS', 'NIGHT GAME', 'HOOPSTARS'], space: ['COSMO CUP', 'HOOPSTARS', 'ZERO G', 'HOOPSTARS'], volcano: ['LAVA LEAGUE', 'HOOPSTARS', 'HOT HAND', 'HOOPSTARS'] }[id] || ['HOOPSTARS', 'ELITE LEAGUE', 'HOOPSTARS', 'PLAY LIVE'];
    const a = neon(id);
    ctx.font = 'italic 900 25px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let i = Math.floor((x0 + off) / 290) - 1; i * 290 - off < x1; i++) { const x = i * 290 - off + 20; ctx.fillStyle = a[((i % 2) + 2) % 2]; ctx.fillText(words[((i % 4) + 4) % 4], x, FLOOR - 91); ctx.fillStyle = id === 'arena' ? '#ffb02e' : a[0]; ctx.fillRect(x + 215, FLOOR - 98, 28, 4); ctx.fillRect(x + 223, FLOOR - 90, 28, 4); }
  }
  // El mismo letrero, con su reflejo en el suelo, ya dibujado: solo hay que correrlo. Va encima de la pista guardada.
  let tape = null;
  function words(ctx, t, id, b, k, whole) {
    if (id === 'beach' || id === 'street') return; const shine = window.Light && Light.level ? Light.shine : 0, key = [id, k, shine, document.fonts && document.fonts.status].join(), h = 54;
    if (!tape || tape.key !== key) {
      const c = (tape && tape.c) || document.createElement('canvas'), P = Math.round(1160 * k), th = Math.ceil(h * k); c.width = P; c.height = th * 2 + 2; const g = c.getContext('2d'); g.save(); g.setTransform(P / 1160, 0, 0, k, 0, -WALL * k); sign(g, id, 0, 1160, 0); g.restore();
      if (shine) { g.save(); g.beginPath(); g.rect(0, th + 2, P, th); g.clip(); g.globalAlpha = shine * 0.75; g.setTransform(P / 1160, 0, 0, -k, 0, th + 2 + k * (2 * LINE - (LINE + 4))); sign(g, id, 0, 1160, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; const q = g.createLinearGradient(0, th + 2 - 4 * k, 0, th + 2 + 54 * k); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,' + Math.min(1, shine * 1.1) + ')'); g.fillStyle = q; g.fillRect(0, th + 2, P, th); g.restore(); }
      tape = { c, key, P, th };
    }
    const { c, P, th } = tape, m = ctx.getTransform(), snap = whole && Math.abs(m.a - k) < 1e-6 && !m.b, off = (t * 40) % 1160, row = (sy, y) => { for (let n = Math.floor((b.X0 + off) / 1160); n * 1160 - off < b.X1; n++) { const x = n * 1160 - off; if (snap) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, sy, P, th, Math.round(x * k + m.e), Math.round(y * k + m.f), P, th); ctx.setTransform(m); } else ctx.drawImage(c, 0, sy, P, th, x, y, 1160, th / k); } };
    row(0, WALL); if (!shine) return;
    // El reflejo, solo entre las dos zonas pintadas.
    const e = (y) => 270 * (1 + (y - FLOOR) * 0.0021), y0 = LINE + 4, y1 = LINE + 58; ctx.save(); ctx.beginPath(); if (whole) ctx.rect(W / 2 - e(y0), y0, 2 * e(y0), h); else { ctx.moveTo(W / 2 - e(y0), y0); ctx.lineTo(W / 2 + e(y0), y0); ctx.lineTo(W / 2 + e(y1), y1); ctx.lineTo(W / 2 - e(y1), y1); } ctx.clip(); row(th + 2, y0); ctx.restore();
  }
  // Las tablas, el brillo y las manchas no se mueven: en el partido se guardan dibujadas (la madera sola son casi trescientos trazos).
  // La lava sí late, así que esa se dibuja siempre.
  let deck = null;
  function ground(ctx, t, id, b, mode, th) {
    if (ctx.canvas.id !== 'cv' || th.tex === 'crack') return planks(ctx, t, b, th);
    const m = ctx.getTransform(), k = Math.hypot(m.a, m.b), key = [id, mode, b.X0, b.X1, b.Y1].join(), w = b.X1 - b.X0, h = b.Y1 - LINE; if (!(k > 0) || !(h > 0)) return planks(ctx, t, b, th);
    if (!deck || deck.key !== key || k > deck.k * 1.3 || k < deck.k * 0.6) { const c = (deck && deck.c) || document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -b.X0 * k, -LINE * k); planks(g, t, b, th); deck = { c, k, key }; }
    ctx.drawImage(deck.c, b.X0, LINE, deck.c.width / deck.k, deck.c.height / deck.k);
  }
  function planks(ctx, t, b, th) {
    const w = b.X1 - b.X0, h = b.Y1 - LINE;
    ctx.fillStyle = grad(ctx, LINE, H, th.floor); ctx.fillRect(b.X0, LINE, w, h);
    // Perspectiva: a la altura de los pies todo mide lo de verdad; hacia el fondo se junta y hacia delante se abre.
    const P = (x, y) => W / 2 + (x - W / 2) * (1 + (y - FLOOR) * 0.0021), quad = (x0, x1, ya, yb) => { ctx.beginPath(); ctx.moveTo(P(x0, ya), ya); ctx.lineTo(P(x1, ya), ya); ctx.lineTo(P(x1, yb), yb); ctx.lineTo(P(x0, yb), yb); ctx.fill(); }, wide = 1.2;
    if (th.tex === 'wood') for (let i = Math.floor((W / 2 + (b.X0 - W / 2) * wide) / 30), e = (W / 2 + (b.X1 - W / 2) * wide) / 30; i < e; i++) {
      const q = hash(i * 3.7); ctx.fillStyle = q > 0.5 ? 'rgba(255,226,170,' + (q - 0.5) * 0.4 + ')' : 'rgba(84,38,6,' + (0.5 - q) * 0.46 + ')'; quad(i * 30, i * 30 + 30, LINE, b.Y1); ctx.fillStyle = 'rgba(66,30,6,.3)'; quad(i * 30, i * 30 + 1.2, LINE, b.Y1);
      const y = LINE + hash(i * 9) * Math.min(h, 130); ctx.fillRect(P(i * 30, y), y, P(i * 30 + 30, y) - P(i * 30, y), 1.1); ctx.fillStyle = 'rgba(110,56,14,.13)'; for (const u of [0.3, 0.62]) quad(i * 30 + 30 * u + hash(i + u) * 4, i * 30 + 30 * u + hash(i + u) * 4 + 1.1, LINE, b.Y1);
    }
    else if (th.tex === 'grid') { ctx.strokeStyle = 'rgba(140,220,255,.22)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = -16; i <= 16; i++) { ctx.moveTo(W / 2 + i * 60, LINE); ctx.lineTo(W / 2 + i * 60 * (1 + h / 160), b.Y1); } for (let y = LINE, s = 10; y < b.Y1; y += s, s *= 1.35) { ctx.moveTo(b.X0, y); ctx.lineTo(b.X1, y); } ctx.stroke(); }
    else if (th.tex === 'ice') { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 40; i++) { const x = b.X0 + hash(i) * w, y = LINE + 6 + hash(i * 3) * (h - 8), l = 16 + hash(i * 5) * 50; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y + 7 * (hash(i * 9) - 0.5), x + l, y + 4 * (hash(i * 2) - 0.5)); } ctx.stroke(); }
    else if (th.tex === 'crack') { ctx.strokeStyle = 'rgba(255,110,25,' + (0.45 + 0.2 * Math.sin(t * 2)) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 26; i++) { let x = b.X0 + hash(i) * w, y = LINE + hash(i * 3) * h; ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { x += 9 + hash(i * 7 + j) * 16; y += (hash(i * 5 + j) - 0.5) * 16; ctx.lineTo(x, Math.max(LINE + 2, y)); } } ctx.stroke(); }
    else for (let i = 0; i < 150; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'; ctx.fillRect(b.X0 + hash(i) * w, LINE + hash(i * 3 + 1) * h, 3 + hash(i * 7) * 4, 1.6); }
    if (th.tex === 'wood' || th.tex === 'ice') for (let i = Math.floor((b.X0 - 70) / 164); 70 + i * 164 < b.X1 + 120; i++) glow(ctx, 70 + i * 164, FLOOR + 10, 120, 'rgba(255,248,225,.26)', 'rgba(255,248,225,0)');
    ctx.fillStyle = grad(ctx, LINE, FLOOR + 30, ['rgba(255,255,255,' + th.gloss + ')', 'rgba(255,255,255,0)']); ctx.fillRect(b.X0, LINE, w, 90);
  }
  function floor(ctx, t, id, b, mode, hoops) {
    const th = mode === 'ice' ? ICE : theme(id), w = b.X1 - b.X0; ground(ctx, t, id, b, mode, th);
    const P = (x, y) => W / 2 + (x - W / 2) * (1 + (y - FLOOR) * 0.0021), quad = (x0, x1, ya, yb) => { ctx.beginPath(); ctx.moveTo(P(x0, ya), ya); ctx.lineTo(P(x1, ya), ya); ctx.lineTo(P(x1, yb), yb); ctx.lineTo(P(x0, yb), yb); ctx.fill(); }, stripe = (x, lw) => quad(x - lw / 2, x + lw / 2, FLOOR - 59, b.Y1);
    polish(ctx, t, id, b, mode); ctx.fillStyle = th.line; ctx.fillRect(b.X0, FLOOR - 61, w, 3);
    // zonas y línea de triple
    for (const hp of hoops) {
      const right = hp.dir < 0, x0 = right ? W - 210 : 0, g = ctx.createLinearGradient(x0, 0, x0 + 210, 0);
      g.addColorStop(right ? 1 : 0, th.paint[0]); g.addColorStop(right ? 0 : 1, th.paint[1]);
      ctx.fillStyle = g; quad(right ? x0 : b.X0 - 260, right ? b.X1 + 260 : 210, FLOOR - 59, b.Y1);
      ctx.globalAlpha = 0.85; ctx.fillStyle = th.line; stripe(right ? W - 210 : 210, 4);
      const lx = hp.cx + hp.dir * THREE;
      ctx.strokeStyle = th.line; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.moveTo(P(lx, FLOOR - 59), FLOOR - 59); ctx.lineTo(P(lx, b.Y1), b.Y1); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '900 16px Arial'; ctx.textAlign = 'center'; ctx.fillText('3', P(lx, H - 14) + hp.dir * 13, H - 14); ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.75; ctx.strokeStyle = th.line; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(W / 2, FLOOR - 59); ctx.lineTo(W / 2, b.Y1); ctx.stroke(); ctx.beginPath(); ctx.ellipse(W / 2, FLOOR + 22, 60, 20, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = th.paint[1]; ctx.beginPath(); ctx.ellipse(W / 2, FLOOR + 22, 56, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = 'italic 900 15px "Barlow Condensed",Arial,sans-serif'; ctx.textAlign = 'center'; ctx.fillText((window.Courts.floorText || 'HOOPSTARS').toUpperCase(), W / 2, FLOOR + 27, 98);
    if (b.Y1 > H + 60) { ctx.fillStyle = grad(ctx, H, b.Y1, ['rgba(0,0,0,0)', 'rgba(0,0,0,.45)']); ctx.fillRect(b.X0, H, w, b.Y1 - H); }
  }
  // Suelo pulido: refleja la valla luminosa y los focos del techo.
  function polish(ctx, t, id, b, mode) {
    if (!window.Light || !Light.level || !Light.shine || id === 'beach' || id === 'street') return; const k = Light.shine, w = b.X1 - b.X0, y = LINE;
    ctx.save(); ctx.beginPath(); ctx.rect(b.X0, y + 2, w, 54); ctx.clip(); ctx.translate(0, 2 * y); ctx.scale(1, -1); ctx.globalAlpha = k * 0.75; wall(ctx, t, id, b); ctx.restore();
    const f = (mode === 'ice' ? ICE : theme(id)).floor, g = ctx.createLinearGradient(0, y, 0, y + 58), c = /^#(..)(..)(..)$/.exec(f[1]).slice(1).map((v) => parseInt(v, 16)).join(','); g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(1, 'rgba(' + c + ',' + k * 1.1 + ')'); ctx.fillStyle = g; ctx.fillRect(b.X0, y + 2, w, 56);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = -1; i < 7; i++) { const x = 70 + i * 164; if (x < b.X0 - 90 || x > b.X1 + 90) continue; ctx.save(); ctx.translate(x, FLOOR + 12); ctx.scale(0.42, 1); const q = ctx.createRadialGradient(0, 0, 2, 0, 0, 84); q.addColorStop(0, 'rgba(' + (Light.mood.beam || '255,255,255') + ',' + k * 0.62 + ')'); q.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = q; ctx.fillRect(-90, -70, 180, 160); ctx.restore(); } ctx.restore();
  }
  window.Courts = { back, wall, floor, theme, words, quiet: false };
})();
