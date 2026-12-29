/* Dibujo de los objetos de la tienda: ropa, peinados, caras, espalda, brazos, balones, estelas, gorros, mascotas... */
(function () {
  'use strict';
  const TAU = Math.PI * 2, C = window.Cosmetics;
  const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, c, rot) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, rot || 0, 0, TAU); x.fill(); };
  const poly = (x, pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); };
  const box = (x, a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const line = (x, pts, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); };
  const star = (x, a, b, r, c, n) => { n = n || 5; x.fillStyle = c; x.beginPath(); for (let i = 0; i < n * 2; i++) { const q = -Math.PI / 2 + i * Math.PI / n, k = i % 2 ? r * 0.45 : r; x[i ? 'lineTo' : 'moveTo'](a + Math.cos(q) * k, b + Math.sin(q) * k); } x.closePath(); x.fill(); };
  const heart = (x, a, b, s, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(a, b + s); x.bezierCurveTo(a - s * 1.6, b - s * 0.2, a - s * 0.6, b - s * 1.3, a, b - s * 0.3); x.bezierCurveTo(a + s * 0.6, b - s * 1.3, a + s * 1.6, b - s * 0.2, a, b + s); x.fill(); };
  const hue = (h, l) => 'hsl(' + (h % 360) + ',92%,' + (l || 60) + '%)';
  const PARTY = ['#ff4d7d', '#ffd34d', '#36c9ff', '#4be07a', '#b67cff'];

  // ------------------------------------------------ telas: valen para camisetas y pantalones
  function cloth(x, id, X, Y, W, H, tm, accent, t) {
    const c2 = tm.c2;
    if (id === 'pinstripe') for (let i = 0; i < W; i += 4) box(x, X + i, Y, 1, H, c2);
    else if (id === 'dots') for (let r = 0; r * 6 < H; r++) for (let i = 0; i < W; i += 7) dot(x, X + i + (r % 2) * 3.5, Y + r * 6 + 2, 1.5, c2);
    else if (id === 'check') for (let r = 0; r * 6 < H; r++) for (let i = 0; i * 6 < W; i++) { if ((r + i) % 2) box(x, X + i * 6, Y + r * 6, 6, 6, c2); }
    else if (id === 'bolt') poly(x, [[X + W * 0.5, Y], [X + W * 0.12, Y + H * 0.55], [X + W * 0.36, Y + H * 0.55], [X + W * 0.24, Y + H], [X + W * 0.74, Y + H * 0.4], [X + W * 0.46, Y + H * 0.4], [X + W * 0.7, Y]], c2);
    else if (id === 'bigstar') star(x, X + W * 0.4, Y + H * 0.52, W * 0.42, c2);
    else if (id === 'heart') heart(x, X + W * 0.37, Y + H * 0.46, W * 0.32, '#ff3f6e');
    else if (id === 'sunset') { const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#5b2ec2'); g.addColorStop(0.45, '#ff5f8d'); g.addColorStop(1, '#ffc04d'); box(x, X, Y, W, H, g); dot(x, X + W / 2, Y + H * 0.72, W * 0.2, '#fff0b8'); }
    else if (id === 'camo') { box(x, X, Y, W, H, '#6d8a4b'); for (let i = 0; i < 9; i++) oval(x, X + (i * 11) % W, Y + (i * 7.3) % H, 4.2, 2.8, ['#4a6334', '#96ad6c', '#3a4a2c'][i % 3], i); }
    else if (id === 'waves') for (let r = 0; r < 4; r++) { x.strokeStyle = r % 2 ? '#fff' : c2; x.lineWidth = 2.2; x.beginPath(); for (let i = 0; i <= W; i += 2) x.lineTo(X + i, Y + 6 + r * H / 4 + Math.sin(i * 0.55 + r + t * 2) * 2); x.stroke(); }
    else if (id === 'flames') { box(x, X, Y, W, H, '#1d1420'); for (const [c, k] of [['#ff3d00', 1], ['#ff9d1a', 0.7], ['#ffe14d', 0.4]]) { x.fillStyle = c; x.beginPath(); x.moveTo(X, Y + H); for (let i = 0; i <= 6; i++) { x.lineTo(X + i * W / 6, Y + H * (1 - k * (i % 2 ? 0.85 : 0.35)) + Math.sin(t * 7 + i * 2) * 1.2); } x.lineTo(X + W, Y + H); x.fill(); } }
    else if (id === 'pixel') for (let r = 0; r * 4 < H; r++) for (let i = 0; i * 4 < W; i++) { const q = (i * 7 + r * 13 + i * r) % 5; if (q < 3) box(x, X + i * 4, Y + r * 4, 4, 4, [c2, accent, 'rgba(0,0,0,.25)'][q]); }
    else if (id === 'dragon') { x.lineWidth = 1.1; x.strokeStyle = 'rgba(255,255,255,.75)'; for (let r = 0; r * 5 < H; r++) for (let i = -1; i * 6 < W; i++) { x.beginPath(); x.arc(X + i * 6 + (r % 2) * 3 + 3, Y + r * 5, 3, 0, Math.PI); x.stroke(); } }
    else if (id === 'night') { box(x, X, Y, W, H, '#141c42'); for (let i = 0; i < 7; i++) dot(x, X + (i * 9.7) % W, Y + (i * 5.3) % H, 0.8, '#fff'); }
    else return false;
    return true;
  }
  // Quien llama ya ha recortado la pieza del pantalón: aquí solo se pinta la tela.
  const shorts = (x, id, tm, accent, t) => cloth(x, id, -14, -48, 28, 27, tm, accent, t);

  // ------------------------------------------------ pies
  const SHOES = { white: '#ffffff', black: '#1d2233', pink: '#ff7ab8', orange: '#ff8a1a', purple: '#8b5cf6', lights: '#dfe9f7', winged: '#fff3a6', rocket: '#c9d6ea' };
  const shoe = (id, t) => (id === 'rainbow' ? hue(t * 90, 62) : SHOES[id]);
  function shoeExtra(x, id, a, b, t) {
    if (id === 'lights') for (let i = 0; i < 4; i++) dot(x, a - 3 + i * 4.8, b + 3.6, 1.3, hue(t * 260 + i * 70, 60));
    else if (id === 'rainbow') { x.save(); x.beginPath(); x.moveTo(a - 5.4, b - 1.2); x.quadraticCurveTo(a - 5.2, b - 5, a - 3.8, b - 5.8); x.lineTo(a + 3.6, b - 5.8); x.quadraticCurveTo(a + 6, b - 2.4, a + 9.8, b - 1.9); x.lineTo(a + 8, b + 1); x.lineTo(a - 1, b + 0.6); x.closePath(); x.clip(); for (let i = 0; i < 6; i++) box(x, a - 6 + i * 2.8, b - 7, 2.9, 9, hue(i * 60 + t * 90)); x.restore(); }
    else if (id === 'winged') { const f = Math.sin(t * 7) * 2; for (let i = 0; i < 3; i++) oval(x, a - 7.4 - i * 1.4, b - 2 - i * 2.6 - f * 0.4, 5.6 - i * 0.6, 1.8, i % 2 ? '#d3e3fa' : '#fff', 0.45); }
    else if (id === 'rocket') { const f = 5 + Math.sin(t * 30) * 2; box(x, a - 10, b - 2, 4, 5, '#8fa7c4'); poly(x, [[a - 10, b - 2], [a - 10 - f, b + 0.5], [a - 10, b + 3]], '#ff6a1a'); poly(x, [[a - 10, b - 1], [a - 10 - f * 0.55, b + 0.5], [a - 10, b + 2]], '#ffe14d'); }
  }
  // El lienzo llega recortado y girado con la pantorrilla: las franjas se pintan de lado a lado.
  function sock(x, id, a, b, far, t) {
    const S = (y, h, c) => box(x, a - 10, y, 20, h, c);
    if (id === 'high') { S(b - 19, 22, '#fff'); S(b - 19, 2, '#1b86ff'); S(b - 15.5, 2, '#1b86ff'); }
    else if (id === 'black') { S(b - 17, 20, '#1d2233'); S(b - 17, 2, '#4a5470'); }
    else if (id === 'stripes') for (let i = 0; i < 8; i++) S(b - 17 + i * 2.5, 2.6, i % 2 ? '#fff' : '#e0243d');
    else if (id === 'dots') { S(b - 17, 20, '#fff'); for (let r = 0; r < 5; r++) for (let i = -1; i < 2; i++) dot(x, a + i * 4.2 + (r % 2) * 2.1, b - 15 + r * 2.8, 1, '#1b86ff'); }
    else if (id === 'mismatch') { S(b - 17, 20, far ? '#ffd34d' : '#8b5cf6'); S(b - 13, 2.4, far ? '#e0243d' : '#7ff0c0'); }
    else if (id === 'rainbow') for (let i = 0; i < 7; i++) S(b - 17 + i * 2.5, 2.6, hue(i * 50));
    else return false;
    return true;
  }

  // ------------------------------------------------ brazos. q trae hombro, codo, mano, grosor y la forma del brazo (shape)
  function arm(x, id, q) {
    const { ex, ey, hx, hy, far, t } = q, at = (k) => [ex + (hx - ex) * k, ey + (hy - ey) * k], ang = Math.atan2(hy - ey, hx - ex);
    const across = (k, w, h, col) => { const p = at(k); x.save(); x.translate(p[0], p[1]); x.rotate(ang); x.fillStyle = col; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, Math.min(1, w / 3)); x.fill(); x.restore(); };
    // Manga: la forma exacta del brazo, un pelín más ancha, desde medio bíceps hasta la muñeca.
    const tube = (col, col2, edge) => {
      const u = 0.3, a = q.x0 + (ex - q.x0) * u, b = q.y0 + (ey - q.y0) * u, L = Math.hypot(ex - a, ey - b) || 1, nx = -(ey - b) / L, ny = (ex - a) / L, w = q.w * 0.72;
      x.fillStyle = col; x.beginPath(); x.moveTo(a + nx * w, b + ny * w); x.lineTo(ex + nx * w * 0.86, ey + ny * w * 0.86); x.lineTo(ex - nx * w * 0.86, ey - ny * w * 0.86); x.lineTo(a - nx * w, b - ny * w); x.closePath(); x.fill();
      q.shape(x, ex, ey, hx, hy, q.w * 1.04); x.fill();
      line(x, [[a + nx * w * 0.86, b + ny * w * 0.86], [a - nx * w * 0.86, b - ny * w * 0.86]], edge || col2, 1.6);
      line(x, [[a + nx * w * 0.3, b + ny * w * 0.3], [ex + nx * 1.4, ey + ny * 1.4], at(0.86)], col2, 1.1);
    };
    if (id === 'band') { if (!far) across(0.72, 5, 8.8, '#e0243d'); }
    else if (id === 'bracelets') for (let i = 0; i < 3; i++) across(0.5 + i * 0.13, 1.9, 8.6, ['#35e0a8', '#ffd34d', '#ff5fb0'][i]);
    else if (id === 'watch') { if (!far) { across(0.72, 3.2, 9, '#1d2233'); const p = at(0.72); dot(x, p[0], p[1], 3.6, '#c9d6ea'); dot(x, p[0], p[1], 2.7, '#36c9ff'); line(x, [[p[0], p[1]], [p[0] + Math.cos(t) * 2, p[1] + Math.sin(t) * 2]], '#08213f', 0.8); } }
    else if (id === 'sleeve') { if (!far) tube('#1d2233', '#4a5470'); }
    else if (id === 'white') { if (!far) tube('#ffffff', '#c4d2e8'); }
    else if (id === 'golden') { if (!far) tube('#e8a400', '#fff3a6'); }
    else if (id === 'circuit') { if (!far) { tube('#8fa7c4', '#dfe9f7'); dot(x, ex, ey, 4.6, '#5c708f'); dot(x, ex, ey, 2, hue(180 + Math.sin(t * 3) * 30)); across(0.5, 1.6, 7.6, '#5c708f'); } }
    else if (id === 'tattoo') { if (!far) for (let i = 0; i < 4; i++) { const k = 0.12 + i * 0.17, p = at(k); x.save(); x.translate(p[0], p[1]); x.rotate(ang); line(x, [[-1.6, -3], [1.4, 0], [-1.6, 3]], 'rgba(30,45,90,.8)', 1.3); x.restore(); } }
  }

  // ------------------------------------------------ espalda (se dibuja antes que el cuerpo; mira a la derecha)
  // De espaldas: las alas, a los dos lados; lo demás, centrado sobre la espalda.
  const REAR_SHIFT = { backpack: 16, shell: 15, jetpack: 16, guitar: 11, katana: 7 };
  function back(x, id, t, p, rear) {
    if (rear) {
      if (id === 'cape') { const w = Math.sin(t * 3) * 1.5; x.fillStyle = '#b3122c'; x.beginPath(); x.moveTo(-10, -73); x.quadraticCurveTo(1, -70, 12, -73); x.quadraticCurveTo(15, -46, 17 + w, -17); x.quadraticCurveTo(9, -13 + w, 1, -16); x.quadraticCurveTo(-7, -13 - w, -15 + w, -17); x.quadraticCurveTo(-13, -46, -10, -73); x.fill(); x.strokeStyle = 'rgba(70,0,14,.4)'; x.lineWidth = 1.4; for (const d of [-6, 1, 8]) { x.beginPath(); x.moveTo(1 + (d - 1) * 0.6, -66); x.quadraticCurveTo(d, -40, d * 1.3 + w, -19); x.stroke(); } line(x, [[-10, -73], [1, -71], [12, -73]], '#ffd34d', 2.4); return; }
      if (REAR_SHIFT[id]) { x.save(); if (id === 'backpack' || id === 'shell') { x.translate(1, -57); x.scale(1.35, 1.12); x.translate(-1, 57); } x.translate(REAR_SHIFT[id], 0); back(x, id, t, p); x.restore(); return; }
      for (const d of [1, -1]) { x.save(); x.translate(1, 0); x.scale(d, 1); x.translate(5, 0); back(x, id, t, p); x.restore(); }
      return;
    }
    const run = Math.min(1, Math.abs(p.vx || 0) / 235), w = Math.sin(t * 5 + (p.x || 0) * 0.02), fall = Math.max(-1, Math.min(1, (p.vy || 0) / 500)), flap = Math.sin(t * (p.vy ? 14 : 4));
    if (id === 'cape') { const out = 12 + run * 24, y = -22 - run * 14 - fall * 12; x.fillStyle = '#b3122c'; x.beginPath(); x.moveTo(6, -72); x.lineTo(-11, -72); x.quadraticCurveTo(-18 - out * 0.4, -50, -12 - out + w * 3, y); x.quadraticCurveTo(-8 - out * 0.4, y + 5 + w * 2, 2, y + 4); x.closePath(); x.fill(); x.strokeStyle = '#ff5268'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, -70); x.quadraticCurveTo(-15 - out * 0.4, -50, -9 - out + w * 3, y + 2); x.stroke(); }
    else if (id === 'backpack') { oval(x, -15, -58, 9, 14, '#24784a'); oval(x, -16, -54, 7, 8, '#35a862'); box(x, -20, -66, 8, 2.400, '#ffd34d'); }
    else if (id === 'shell') { oval(x, -14, -57, 12, 17, '#2f6b32'); oval(x, -15, -57, 9.5, 14, '#5cb04f'); line(x, [[-22, -62], [-7, -58], [-22, -52]], '#2f6b32', 1.6); line(x, [[-14, -70], [-14, -44]], '#2f6b32', 1.6); }
    else if (id === 'guitar') { x.save(); x.translate(-10, -56); x.rotate(-0.75); box(x, -2, -42, 4, 36, '#5a2f14'); box(x, -4, -48, 8, 8, '#2b1408'); oval(x, 0, 0, 9, 8, '#c9742f'); oval(x, 0, 12, 12, 10, '#c9742f'); dot(x, 0, 4, 3.4, '#2b1408'); line(x, [[0, -40], [0, 14]], '#fff3d6', 0.8); x.restore(); }
    else if (id === 'katana') for (const r of [-0.72, 0.62]) { x.save(); x.translate(-6, -58); x.rotate(r); box(x, -1.8, -14, 3.6, 38, '#39435f'); box(x, -4, -16, 8, 2.4, '#ffc83d'); box(x, -1.8, -29, 3.6, 13, '#a81c34'); x.restore(); }
    else if (id === 'bee' || id === 'butterfly') { const s = 0.75 + Math.abs(flap) * 0.3; x.save(); x.translate(-8, -62); x.scale(s, 1); x.globalAlpha *= id === 'bee' ? 0.8 : 1; if (id === 'bee') { oval(x, -17, -9, 18, 8, '#8ccdf0', 0.4); oval(x, -17, -9, 16, 6.4, '#eafaff', 0.4); oval(x, -13, 6, 12, 5.6, '#8ccdf0', -0.3); oval(x, -13, 6, 10.4, 4.2, '#eafaff', -0.3); } else { oval(x, -16, -11, 17, 12, '#ff5fa8', 0.5); oval(x, -13, 10, 12, 9, '#8b5cf6', -0.5); oval(x, -17, -12, 8, 5, '#ffd34d', 0.5); oval(x, -13, 10, 5, 3.6, '#ffb8e0', -0.5); } x.restore(); }
    else if (id === 'jetpack') { for (const k of [-19, -11]) { x.fillStyle = k < -15 ? '#7b8ba6' : '#a9b8cf'; x.beginPath(); x.roundRect(k - 4, -72, 8, 26, 4); x.fill(); box(x, k - 4, -64, 8, 3, '#e0243d'); if (p.vy || run > 0.5) { const f = 14 + Math.sin(t * 40 + k) * 5; poly(x, [[k - 3, -46], [k, -46 + f], [k + 3, -46]], '#ff6a1a'); poly(x, [[k - 1.6, -46], [k, -46 + f * 0.6], [k + 1.6, -46]], '#ffe14d'); } } }
    else if (id === 'angel') { x.save(); x.translate(-7, -64); x.scale(1.4, 1.4); x.rotate(-0.12 + flap * 0.16); for (let i = 0; i < 5; i++) oval(x, -12 - i * 3.6, 4 - i * 6.500 + i * i * 0.6, 14 - i * 1.4, 4.6, i % 2 ? '#b9d3f5' : '#ffffff', -0.35 + i * 0.22); x.restore(); }
    else if (id === 'demon') { x.save(); x.translate(-6, -64); x.rotate(flap * 0.16); poly(x, [[0, 0], [-20, -24], [-42, -20], [-35, -9], [-38, 4], [-26, 0], [-22, 12], [-13, 5], [-4, 12]], '#7a1530'); for (const q of [[-42, -20], [-38, 4], [-22, 12]]) line(x, [[-2, -1], [-20, -20], q], '#3d0817', 1.6); x.restore(); }
  }

  // Tirantes de lo que se lleva a la espalda, por delante de la camiseta.
  const STRAPS = { backpack: '#24784a', jetpack: '#4a5672' };
  function strap(x, id) {
    if (STRAPS[id]) { x.strokeStyle = STRAPS[id]; x.lineWidth = 3; x.lineCap = 'butt'; x.beginPath(); x.moveTo(-9, -73.4); x.quadraticCurveTo(-6.6, -62, -12.4, -53); x.stroke(); }
    else if (id === 'guitar' || id === 'katana') line(x, [[-9.4, -72], [11.4, -48]], id === 'guitar' ? '#5a2f14' : '#39435f', 2.6);
    else if (id === 'cape') { line(x, [[-9.6, -73], [1.5, -69.4], [10.6, -73]], '#b3122c', 2.6); dot(x, 1.5, -69.2, 1.9, '#ffd34d'); }
  }

  // ------------------------------------------------ pelo y cara (cabeza centrada en 1,-86)
  const scalp = (x) => { x.beginPath(); x.arc(1, -86, 11.5, Math.PI * 1.04, Math.PI * 1.96); x.fill(); };
  // Lo que cuelga por detrás de la cabeza: se pinta antes que la cara.
  function hairBack(x, id, c, t) {
    const w = Math.sin(t * 4); x.fillStyle = c;
    if (id === 'ponytail') { x.beginPath(); x.moveTo(-7, -96); x.bezierCurveTo(-20, -99, -25, -88, -20 + w * 1.4, -70); x.bezierCurveTo(-17, -76, -13, -82, -8, -88); x.fill(); }
    else if (id === 'pigtails') oval(x, 14.4, -83 + w * 0.6, 3.6, 8.6, c, -0.2);
    else if (id === 'long') { x.beginPath(); x.moveTo(-9, -92); x.bezierCurveTo(-17, -82, -17, -68, -13.5 + w * 0.5, -57); x.quadraticCurveTo(-8, -54.6, -2, -58); x.lineTo(4, -72); x.lineTo(2, -90); x.fill(); }
    else if (id === 'braids') for (let i = 0; i < 3; i++) { const a = -10.4 + i * 3.9, n = 7 - i; for (let k = 0; k < n; k++) oval(x, a - Math.sin(k * 0.4) * 3.4 + w * k * 0.12, -84 + k * 3.8, 1.7, 2.3, c); dot(x, a - Math.sin(n * 0.4) * 3.4 + w * n * 0.12, -84.4 + n * 3.8, 1.8, ['#ffd34d', '#36c9ff', '#ff5fb0'][i]); }
    else if (id === 'mullet') { x.beginPath(); x.moveTo(-9, -92); x.bezierCurveTo(-13, -84, -12, -74, -14.6 + w * 0.4, -66); x.quadraticCurveTo(-8, -65, -3, -72); x.lineTo(0, -84); x.fill(); }
  }
  function hair(x, id, c, t) {
    x.fillStyle = c;
    if (id === 'ponytail') { scalp(x); x.save(); x.translate(-8.4, -93.6); x.rotate(0.6); box(x, -1.6, -3.4, 3.2, 6.8, '#ff5fb0'); x.restore(); }
    else if (id === 'pigtails') { scalp(x); oval(x, -11.6, -82 + Math.sin(t * 4) * 0.6, 4.4, 9.6, c, 0.22); dot(x, -9.6, -91.4, 2.3, '#ffd34d'); dot(x, 12, -91, 1.9, '#ffd34d'); }
    else if (id === 'bob') { scalp(x); x.beginPath(); x.moveTo(-10.4, -88); x.bezierCurveTo(-13.6, -80, -12.4, -74, -9, -71.6); x.quadraticCurveTo(-5, -70.6, -2.8, -73.4); x.quadraticCurveTo(-5.4, -80, -1.6, -87.4); x.lineTo(-2, -91); x.fill(); }
    else if (id === 'side') { scalp(x); x.beginPath(); x.moveTo(-9.4, -91); x.quadraticCurveTo(-5, -101.4, 6, -100); x.quadraticCurveTo(15.6, -98, 13.6, -87.4); x.quadraticCurveTo(6, -93.6, -4, -91); x.fill(); }
    else if (id === 'bowl') { x.beginPath(); x.arc(1, -87, 12.8, Math.PI * 0.98, TAU * 1.01); x.lineTo(13.4, -86); x.quadraticCurveTo(1, -84.4, -11.8, -84.6); x.fill(); }
    else if (id === 'mullet') { scalp(x); x.beginPath(); x.moveTo(-8, -93); x.quadraticCurveTo(0, -101.4, 9, -97.6); x.quadraticCurveTo(14, -94, 12.8, -87); x.lineTo(4, -91); x.fill(); }
    else if (id === 'long' || id === 'braids') { scalp(x); x.beginPath(); x.moveTo(-10.4, -88); x.quadraticCurveTo(-11.6, -80, -9.6, -76); x.quadraticCurveTo(-7, -80, -5.4, -88); x.fill(); }
    else if (id === 'dreads') { scalp(x); for (let i = 0; i < 6; i++) line(x, [[-9 + i * 1.6, -92], [-14 + i * 1.9, -80], [-13 + i * 1.8 + Math.sin(t * 3 + i) * 0.8, -66 - i * 1.5]], c, 3); for (let i = 0; i < 4; i++) dot(x, -6 + i * 5, -97, 3.4, c); }
    else if (id === 'tupe') { scalp(x); x.beginPath(); x.moveTo(-8, -93); x.quadraticCurveTo(-6, -109, 9, -107); x.quadraticCurveTo(21, -105, 14, -93); x.quadraticCurveTo(12, -99, 4, -96); x.fill(); }
    else if (id === 'flat') { scalp(x); x.beginPath(); x.moveTo(-10, -88); x.lineTo(-10.6, -101); x.quadraticCurveTo(-10.4, -104, -7, -104); x.lineTo(9.6, -105); x.quadraticCurveTo(12.8, -105, 12.8, -102); x.lineTo(12.3, -88); x.fill(); }
    else if (id === 'shaved') oval(x, -2, -93, 3.4, 1.6, 'rgba(255,255,255,.35)', -0.4);
    else return false;
    return true;
  }
  function face(x, id, hairC, t) {
    if (id === 'glasses') { x.fillStyle = 'rgba(160,215,255,.3)'; x.strokeStyle = '#1d2233'; x.lineWidth = 1.2; for (const [a, r] of [[3.4, 3.5], [10, 2.8]]) { x.beginPath(); x.ellipse(a, -82.6, r, 3.4, 0, 0, TAU); x.fill(); x.stroke(); } line(x, [[6.9, -83], [7.2, -83]], '#1d2233', 1.2); line(x, [[-0.1, -83.2], [-7, -83.6]], '#1d2233', 1.2); }
    else if (id === 'blush') { oval(x, 0.4, -78.4, 2.6, 1.6, 'rgba(255,90,130,.5)'); oval(x, 9.4, -78.8, 1.4, 1.3, 'rgba(255,90,130,.5)'); }
    else if (id === 'mustache') { x.fillStyle = hairC; x.beginPath(); x.moveTo(8, -77.6); x.quadraticCurveTo(4, -78.6, 1.6, -75.2); x.quadraticCurveTo(5.6, -74.6, 8, -76); x.quadraticCurveTo(10.4, -74.8, 12.8, -76); x.quadraticCurveTo(11.4, -78.4, 8, -77.6); x.fill(); }
    else if (id === 'goatee') { x.fillStyle = hairC; x.beginPath(); x.moveTo(4.2, -74.4); x.quadraticCurveTo(7, -73.4, 9.4, -74.6); x.quadraticCurveTo(9.4, -70.6, 6.6, -69.4); x.quadraticCurveTo(4, -70.6, 4.2, -74.4); x.fill(); line(x, [[4.6, -77.2], [7.4, -77.9], [10, -77.2]], hairC, 1.1); }
    else if (id === 'bandaid') { x.save(); x.translate(-1.6, -78.2); x.rotate(-0.5); x.fillStyle = '#f3d2a6'; x.beginPath(); x.roundRect(-4, -1.6, 8, 3.2, 1.6); x.fill(); box(x, -1.4, -1.6, 2.8, 3.2, '#d9ab78'); x.restore(); }
    else if (id === 'star') { star(x, 3.4, -82.6, 5.2, '#ffd34d'); dot(x, 4, -82.6, 1.5, '#1a1a1a'); dot(x, 4.5, -83.1, 0.5, '#fff'); }
    else if (id === 'mask') { x.fillStyle = '#1d2233'; x.beginPath(); x.moveTo(-9.6, -86); x.quadraticCurveTo(2, -87.4, 12, -86.2); x.quadraticCurveTo(13.4, -82, 11.6, -79.8); x.quadraticCurveTo(8.6, -79, 7.2, -81); x.quadraticCurveTo(4, -77.8, -1, -79.6); x.lineTo(-9.4, -82); x.closePath(); x.fill(); for (const [a, r] of [[3.4, 2.3], [9.8, 1.7]]) { oval(x, a, -82.6, r, 1.7, '#fff'); dot(x, a + 0.6, -82.6, 1.1, '#1a1a1a'); } poly(x, [[-9, -84], [-16, -87 + Math.sin(t * 6)], [-15, -81 + Math.sin(t * 6)]], '#1d2233'); }
    else if (id === 'patch') { line(x, [[-9.4, -87.4], [2, -85], [11.8, -87.4]], '#14182a', 1.1); x.fillStyle = '#14182a'; x.beginPath(); x.moveTo(-0.2, -85.4); x.lineTo(7, -85.4); x.quadraticCurveTo(7.2, -79.2, 3.4, -78.8); x.quadraticCurveTo(-0.4, -79.2, -0.2, -85.4); x.fill(); }
    else if (id === 'monocle') { x.strokeStyle = '#ffc83d'; x.lineWidth = 1.2; x.beginPath(); x.arc(3.4, -82.6, 3.6, 0, TAU); x.stroke(); dot(x, 3.4, -82.6, 3, 'rgba(255,255,255,.18)'); x.lineWidth = 0.7; x.beginPath(); x.moveTo(1.4, -79.6); x.quadraticCurveTo(-3.6, -75, -4.6, -69); x.stroke(); }
    else if (id === 'laser') { for (const a of [4, 10]) { dot(x, a, -82.6, 2.8, 'rgba(255,40,30,.35)'); dot(x, a, -82.6, 1.6, '#ff2a1a'); } const k = 0.35 + 0.25 * Math.sin(t * 9); x.globalAlpha *= k; line(x, [[10.5, -82.6], [34, -81.6]], '#ff4a3a', 2); x.globalAlpha /= k; }
    else return false;
    return true;
  }

  // ------------------------------------------------ gorros
  const HATS = {
    cap: (x) => { x.fillStyle = '#1b86ff'; x.beginPath(); x.arc(0, -90, 12.5, Math.PI, TAU); x.fill(); x.beginPath(); x.moveTo(8, -92); x.quadraticCurveTo(22, -92, 23, -87.500); x.lineTo(8, -88.500); x.fill(); dot(x, 0, -102.500, 1.800, '#fff'); box(x, -12.500, -91.500, 25, 2.500, '#0f5fc4'); },
    beanie: (x) => { x.fillStyle = '#e0243d'; x.beginPath(); x.ellipse(1, -91, 13, 15, 0, Math.PI, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-13, -94, 28, 6, 3); x.fill(); dot(x, 1, -108, 4.500, '#fff'); },
    headphones: (x) => { x.translate(1.6, 0); x.strokeStyle = '#1d2233'; x.lineWidth = 3.400; x.beginPath(); x.arc(0, -87, 14, Math.PI * 1.05, TAU * 0.98); x.stroke(); x.fillStyle = '#e0243d'; x.beginPath(); x.roundRect(-14, -90, 9, 14, 4); x.fill(); x.fillStyle = '#1d2233'; x.beginPath(); x.roundRect(-12, -88, 5, 10, 2.500); x.fill(); },
    party: (x, t) => { poly(x, [[-8, -94], [2, -121], [12, -94]], '#ff5fb0'); line(x, [[-4, -103], [8.500, -104]], '#ffd34d', 2.400); line(x, [[-7, -97], [10, -98]], '#36c9ff', 2.400); star(x, 2, -122, 5, hue(t * 120), 6); },
    chef: (x) => { for (const [a, b, r] of [[-7, -108, 7.500], [2, -112, 8.500], [11, -108, 7.500]]) dot(x, a, b, r, '#fff'); box(x, -9, -107, 21, 13, '#f3f6fb'); box(x, -9, -97, 21, 3, '#cfd9e8'); },
    cowboy: (x) => { oval(x, 1, -94, 24, 5, '#7d4c22', -0.05); x.fillStyle = '#9a6230'; x.beginPath(); x.moveTo(-10, -95); x.quadraticCurveTo(-10, -113, -3, -111); x.quadraticCurveTo(1, -107, 5, -111); x.quadraticCurveTo(12, -113, 12, -95); x.fill(); box(x, -10, -98.500, 22, 3.400, '#3a2110'); },
    pirate: (x) => { x.fillStyle = '#14182a'; x.beginPath(); x.moveTo(-20, -92); x.quadraticCurveTo(-13, -115, 1, -112); x.quadraticCurveTo(16, -115, 22, -92); x.quadraticCurveTo(1, -101, -20, -92); x.fill(); line(x, [[-18, -93.500], [1, -100], [20, -93.500]], '#ffc83d', 1.600); dot(x, 1, -106, 3, '#fff'); line(x, [[-3, -102], [5, -103]], '#fff', 1.400); },
    cat: (x) => { for (const d of [-1, 1]) { const a = 1 + d * 8; poly(x, [[a - 5, -94], [a + d * 2, -110], [a + 5, -94]], '#39435f'); poly(x, [[a - 2.400, -95], [a + d * 1.600, -105], [a + 2.400, -95]], '#ff9bbb'); } },
    bunny: (x, t) => { for (const d of [-1, 1]) { const r = d * 0.2 + Math.sin(t * 3) * 0.05; oval(x, 1 + d * 6, -108, 4, 13, '#fff', r); oval(x, 1 + d * 6, -107, 2, 9, '#ffb3cc', r); } },
    propeller: (x, t) => { for (let i = 0; i < 4; i++) { x.fillStyle = ['#e0243d', '#ffd34d', '#1b86ff', '#35a852'][i]; x.beginPath(); x.moveTo(1, -91); x.arc(1, -91, 13, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); x.fill(); } box(x, 0, -109, 2, 6, '#5c708f'); oval(x, 1, -110, 3 + Math.abs(Math.sin(t * 16)) * 11, 2, '#ff8a1a'); },
    viking: (x) => { for (const d of [-1, 1]) { x.fillStyle = '#f4ead2'; x.beginPath(); x.moveTo(1 + d * 11, -96); x.quadraticCurveTo(1 + d * 24, -98, 1 + d * 21, -114); x.quadraticCurveTo(1 + d * 14, -104, 1 + d * 9, -103); x.fill(); } x.fillStyle = '#9fb0c8'; x.beginPath(); x.arc(1, -91, 13.500, Math.PI, TAU); x.fill(); box(x, -12.500, -93, 27, 3.600, '#ffc83d'); box(x, -0.500, -104, 3, 11, '#ffc83d'); },
    wizard: (x, t) => { x.fillStyle = '#43229b'; x.beginPath(); x.moveTo(-11, -94); x.quadraticCurveTo(-4, -112, -12, -126); x.quadraticCurveTo(6, -120, 13, -94); x.fill(); oval(x, 1, -94, 20, 4.400, '#5b2ec2'); star(x, 0, -104, 3.600, '#ffd34d'); star(x, -5, -115 + Math.sin(t * 3), 2.200, '#fff'); },
    duck: (x, t) => { x.save(); x.translate(0, Math.sin(t * 5) * 0.8); oval(x, -1, -103, 10, 7, '#ffd34d'); dot(x, 6, -111, 5.600, '#ffd34d'); poly(x, [[10, -112], [17, -110], [10, -108.500]], '#ff8a1a'); dot(x, 7.500, -112.500, 1.100, '#111'); poly(x, [[-9, -105], [-15, -110], [-8, -100]], '#f2b90f'); x.restore(); },
    flower: (x) => { for (let i = 0; i < 6; i++) { const a = Math.PI + 0.25 + i * 0.53, u = 1 + Math.cos(a) * 12.500, v = -88 + Math.sin(a) * 10; for (let k = 0; k < 5; k++) dot(x, u + Math.cos(k * 1.257) * 2.800, v + Math.sin(k * 1.257) * 2.800, 2, i % 2 ? '#fff' : '#ff7ab8'); dot(x, u, v, 1.800, '#ffc83d'); } },
    ufo: (x, t) => { const y = -116 + Math.sin(t * 3) * 3; x.save(); x.globalAlpha *= 0.28; poly(x, [[-6, y + 3], [8, y + 3], [16, -84], [-14, -84]], '#8dffb0'); x.restore(); dot(x, 1, y - 3, 7.500, 'rgba(160,230,255,.85)'); oval(x, 1, y, 18, 5, '#8fa7c4'); oval(x, 1, y - 1.500, 18, 3, '#c9d6ea'); for (let i = 0; i < 5; i++) dot(x, -12 + i * 6.500, y + 1.500, 1.500, hue(t * 200 + i * 70)); },
  };

  // ------------------------------------------------ balones (centro 0,0)
  const shadeBall = (x, r) => { const g = x.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,30,.4)'); dot(x, 0, 0, r, g); };
  const seams = (x, r, c) => { x.strokeStyle = c; x.lineWidth = Math.max(1, r * 0.11); x.beginPath(); x.moveTo(-r, 0); x.lineTo(r, 0); x.moveTo(0, -r); x.lineTo(0, r); x.moveTo(-r * 0.7, -r * 0.7); x.quadraticCurveTo(-r * 0.15, 0, -r * 0.7, r * 0.7); x.moveTo(r * 0.7, -r * 0.7); x.quadraticCurveTo(r * 0.15, 0, r * 0.7, r * 0.7); x.stroke(); };
  const BALLS = {
    retro: (x, r) => { dot(x, 0, 0, r, '#c65a1e'); seams(x, r, '#ffe9c9'); },
    street: (x, r) => { dot(x, 0, 0, r, '#1d2233'); seams(x, r, '#ff3b4f'); },
    tricolor: (x, r) => { ['#e0243d', '#ffffff', '#2f5bff', '#e0243d', '#ffffff', '#2f5bff'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, i * TAU / 6, (i + 1) * TAU / 6); x.fill(); }); seams(x, r, 'rgba(10,20,50,.45)'); },
    smile: (x, r) => { dot(x, 0, 0, r, '#ffd34d'); for (const d of [-1, 1]) oval(x, d * r * 0.34, -r * 0.24, r * 0.12, r * 0.2, '#3a2404'); x.strokeStyle = '#3a2404'; x.lineWidth = r * 0.14; x.beginPath(); x.arc(0, r * 0.05, r * 0.5, 0.3, Math.PI - 0.3); x.stroke(); },
    watermelon: (x, r) => { dot(x, 0, 0, r, '#2f8f45'); dot(x, 0, 0, r * 0.84, '#e9ffd8'); dot(x, 0, 0, r * 0.74, '#ff4b5f'); for (let i = 0; i < 7; i++) oval(x, Math.cos(i * 0.9) * r * 0.42, Math.sin(i * 0.9) * r * 0.42, r * 0.06, r * 0.11, '#2a0d12', i * 0.9 + 1.57); },
    donut: (x, r) => { dot(x, 0, 0, r, '#d99a55'); dot(x, 0, 0, r * 0.86, '#ff8fc8'); for (let i = 0; i < 9; i++) { const a = i * 0.7; x.save(); x.translate(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); x.rotate(a * 2.3); box(x, -r * 0.12, -r * 0.04, r * 0.24, r * 0.09, PARTY[i % 5]); x.restore(); } dot(x, 0, 0, r * 0.3, '#7a4a20'); },
    cheese: (x, r) => { dot(x, 0, 0, r, '#ffc83d'); for (const [a, b, k] of [[-0.4, -0.3, 0.2], [0.35, -0.45, 0.14], [0.3, 0.3, 0.24], [-0.35, 0.45, 0.15], [0, 0, 0.1]]) dot(x, a * r, b * r, k * r, '#d99a14'); },
    eye: (x, r, t) => { dot(x, 0, 0, r, '#fbfdff'); const a = Math.sin(t * 2) * r * 0.18; dot(x, a, 0, r * 0.52, '#2f8fe0'); dot(x, a, 0, r * 0.28, '#08111f'); dot(x, a - r * 0.14, -r * 0.16, r * 0.1, '#fff'); x.strokeStyle = 'rgba(220,40,60,.55)'; x.lineWidth = 0.8; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * r * 0.95, 0); x.lineTo(s * r * 0.7, r * 0.2 * s); x.stroke(); } },
    moon: (x, r) => { dot(x, 0, 0, r * 1.5, 'rgba(230,235,255,.16)'); dot(x, 0, 0, r, '#d8dbe6'); for (const [a, b, k] of [[-0.35, -0.2, 0.22], [0.35, 0.25, 0.26], [0.2, -0.5, 0.13], [-0.3, 0.45, 0.15]]) dot(x, a * r, b * r, k * r, '#b1b6c6'); },
    bubble: (x, r, t) => { x.globalAlpha *= 0.55; dot(x, 0, 0, r, '#c9f2ff'); x.globalAlpha /= 0.55; x.lineWidth = r * 0.14; const g = x.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#7ef3ff'); g.addColorStop(0.5, '#ff9bdf'); g.addColorStop(1, '#ffe98a'); x.strokeStyle = g; x.beginPath(); x.arc(0, 0, r * 0.93, 0, TAU); x.stroke(); oval(x, -r * 0.4, -r * 0.45, r * 0.24, r * 0.12, '#fff', -0.7 + Math.sin(t) * 0.1); return 1; },
    disco: (x, r, t) => { dot(x, 0, 0, r, '#7d8ca6'); x.save(); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.clip(); const n = 6, s = r * 2 / n; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const q = Math.sin(i * 3.1 + k * 5.7 + t * 5); box(x, -r + i * s + 0.4, -r + k * s + 0.4, s - 0.8, s - 0.8, q > 0.55 ? '#fff' : q > 0 ? '#c9d6ea' : q > -0.5 ? hue(i * 60 + t * 80, 72) : '#8b9ab4'); } x.restore(); },
    pumpkin: (x, r) => { dot(x, 0, 0, r, '#ff8a1a'); x.strokeStyle = '#c95c00'; x.lineWidth = 1.2; for (const k of [0.35, 0.75]) { x.beginPath(); x.ellipse(0, 0, r * k, r, 0, 0, TAU); x.stroke(); } poly(x, [[-r * 0.55, -r * 0.1], [-r * 0.32, -r * 0.45], [-r * 0.1, -r * 0.1]], '#3a1a00'); poly(x, [[r * 0.55, -r * 0.1], [r * 0.32, -r * 0.45], [r * 0.1, -r * 0.1]], '#3a1a00'); poly(x, [[-r * 0.55, r * 0.2], [r * 0.55, r * 0.2], [r * 0.25, r * 0.55], [0, r * 0.35], [-r * 0.25, r * 0.55]], '#3a1a00'); box(x, -r * 0.1, -r * 1.25, r * 0.24, r * 0.35, '#35a852'); },
  };

  // ------------------------------------------------ estelas
  const TRAILS = {
    dust: (x, p, i, f, k) => dot(x, p.x + Math.sin(i * 9) * 3, p.y + Math.cos(i * 5) * 3, (1.5 + f * 5) * k, '#fff'),
    bubbles: (x, p, i, f, k) => { x.strokeStyle = '#8fd8ff'; x.lineWidth = 1.6 * k; x.beginPath(); x.arc(p.x + Math.sin(i * 7) * 7 * k, p.y + Math.cos(i * 5) * 7 * k, (2 + (i % 3) * 2) * k, 0, TAU); x.stroke(); dot(x, p.x, p.y, 2 * k * f, '#dff6ff'); },
    stars: (x, p, i, f, k) => star(x, p.x + Math.sin(i * 7) * 5 * k, p.y + Math.cos(i * 4) * 5 * k, (2.5 + f * 5) * k, i % 2 ? '#ffd34d' : '#fff3b8'),
    confetti: (x, p, i, f, k) => { for (let n = 0; n < 2; n++) { x.save(); x.translate(p.x + Math.sin(i * 7 + n * 3) * 9 * k, p.y + Math.cos(i * 5 + n * 2) * 9 * k); x.rotate(i + n); box(x, -3 * k, -1.6 * k, 6 * k, 3.2 * k, PARTY[(i + n) % 5]); x.restore(); } },
    petals: (x, p, i, f, k) => oval(x, p.x + Math.sin(i * 7) * 7 * k, p.y + Math.cos(i * 5) * 7 * k, 5 * k, 2.6 * k, i % 2 ? '#ff9bbb' : '#ffd3e2', i),
    notes: (x, p, i, f, k) => { if (i % 2) return; const a = p.x + Math.sin(i * 5) * 5 * k, b = p.y; const c = PARTY[i / 2 % 5]; oval(x, a, b, 3.6 * k, 2.8 * k, c, -0.3); line(x, [[a + 3 * k, b], [a + 3 * k, b - 10 * k], [a + 7 * k, b - 7 * k]], c, 1.5 * k); },
    pixels: (x, p, i, f, k) => { const s = (3 + f * 7) * k; box(x, Math.round(p.x / 4) * 4 - s / 2, Math.round(p.y / 4) * 4 - s / 2, s, s, i % 2 ? '#4be07a' : '#b8ffcf'); },
    ink: (x, p, i, f, k) => { dot(x, p.x, p.y, (2 + f * 8) * k, '#1d2233'); if (i % 3 === 0) dot(x, p.x + 9 * k, p.y + 5 * k, 2.4 * k, '#1d2233'); },
    comet: (x, p, i, f, k) => { dot(x, p.x, p.y, (2 + f * 11) * k, 'rgba(255,150,30,.5)'); dot(x, p.x, p.y, (1 + f * 6) * k, '#fff3c4'); },
  };
  function lightningTrail(x, pts, k) { for (const [c, w, s] of [['rgba(80,200,255,.45)', 7, 1], ['#e8fcff', 2.4, 1]]) line(x, pts.map((p, i) => [p.x + (i % 2 ? 6 : -6) * k * s, p.y + (i % 3 - 1) * 5 * k]), c, w * k); }

  // ------------------------------------------------ mascotas (pies en 0,0; mira a la derecha)
  const eye = (x, a, b, r) => { dot(x, a, b, r || 2.4, '#fff'); dot(x, a + 0.6, b, (r || 2.4) * 0.55, '#111'); };
  const legs = (x, list, c) => list.forEach((a) => box(x, a, -9, 4, 9, c));
  const cub = (x, t, c, belly, ear, tail) => { tail(x); legs(x, [-10, -4, 5, 10], c); oval(x, 0, -14, 14, 9, c); oval(x, 2, -11, 9, 5, belly); dot(x, 13, -26, 9.5, c); ear(x); oval(x, 18, -23, 5, 3.6, belly); dot(x, 22, -24.5, 1.7, '#241a1a'); eye(x, 13, -28); };
  const PETS = {
    duck: (x, t) => { box(x, -3, -5, 2.4, 5, '#ff8a1a'); box(x, 3, -5, 2.4, 5, '#ff8a1a'); oval(x, 0, -13, 14, 10, '#ffd34d'); poly(x, [[-12, -15], [-20, -21], [-12, -8]], '#f2b90f'); dot(x, 10, -27, 9, '#ffd34d'); poly(x, [[17, -29], [26, -26], [17, -23]], '#ff8a1a'); eye(x, 12, -29); oval(x, -2, -14, 8, 5, '#f2b90f', -0.2 + Math.sin(t * 8) * 0.12); },
    cat: (x, t) => cub(x, t, '#8a93a8', '#e8edf6', (c) => { for (const a of [8, 17]) poly(c, [[a - 4, -33], [a, -43], [a + 4, -33]], '#8a93a8'); }, (c) => { c.strokeStyle = '#8a93a8'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -16); c.quadraticCurveTo(-26, -20, -22, -36 + Math.sin(t * 4) * 3); c.stroke(); }),
    dog: (x, t) => cub(x, t, '#c68642', '#f6e3c4', (c) => { oval(c, 6, -25, 4, 8, '#8d5524', 0.2); }, (c) => line(c, [[-12, -18], [-21, -28 + Math.sin(t * 14) * 4]], '#c68642', 4)),
    fox: (x, t) => cub(x, t, '#ff7d2a', '#fff', (c) => { for (const a of [8, 17]) { poly(c, [[a - 4, -33], [a, -46], [a + 4, -33]], '#ff7d2a'); poly(c, [[a - 1.5, -39], [a, -46], [a + 1.5, -39]], '#3a1a0a'); } }, (c) => { oval(c, -20, -22 + Math.sin(t * 4) * 2, 11, 6, '#ff7d2a', 0.7); dot(c, -27, -29 + Math.sin(t * 4) * 2, 4, '#fff'); }),
    panda: (x, t) => cub(x, t, '#ffffff', '#fff', (c) => { dot(c, 6, -34, 4.4, '#1d2233'); dot(c, 18, -35, 4.4, '#1d2233'); legs(c, [-10, -4, 5, 10], '#1d2233'); oval(c, 13, -28, 4.4, 5, '#1d2233', 0.4); }, () => {}),
    unicorn: (x, t) => { legs(x, [-12, -6, 6, 11], '#f3e8ff'); oval(x, 0, -17, 16, 10, '#fff'); poly(x, [[8, -20], [10, -36], [20, -34], [16, -16]], '#fff'); oval(x, 17, -36, 9, 6.5, '#fff', 0.2); poly(x, [[14, -42], [20, -57], [19, -41]], '#ffd34d'); for (let i = 0; i < 5; i++) { dot(x, 9 - i * 1.4, -42 + i * 5, 4, hue(i * 60 + t * 40, 70)); dot(x, -16 - i * 2.4, -20 + i * 3.4 + Math.sin(t * 5 + i), 3.6, hue(i * 60 + t * 40, 70)); } eye(x, 18, -37, 2.2); },
    frog: (x, t) => { oval(x, -9, -4, 8, 4, '#2f9a4c'); oval(x, 10, -4, 8, 4, '#2f9a4c'); oval(x, 0, -11, 15, 10, '#4bcf6b'); oval(x, 2, -8, 10, 6, '#d6ffd0'); for (const a of [-5, 9]) { dot(x, a, -21, 5, '#4bcf6b'); eye(x, a, -22, 3.2); } line(x, [[-4, -12], [3, -9.5], [11, -12]], '#1c6a34', 1.4); if (Math.sin(t * 2) > 0.93) line(x, [[11, -12], [27, -16]], '#ff5f7d', 2.6); },
    slime: (x, t) => { const s = 1 + Math.sin(t * 4) * 0.08; x.save(); x.scale(1 / s, s); x.fillStyle = 'rgba(70,215,150,.88)'; x.beginPath(); x.moveTo(-17, 0); x.quadraticCurveTo(-19, -28, 0, -30); x.quadraticCurveTo(19, -28, 17, 0); x.closePath(); x.fill(); oval(x, -7, -21, 4, 2.4, 'rgba(255,255,255,.7)', -0.6); eye(x, 2, -15, 3); eye(x, 10, -15, 3); line(x, [[3, -8], [7, -6.5], [10, -8]], '#135c3c', 1.4); x.restore(); },
    chick: (x, t) => { box(x, -3, -7, 2.2, 7, '#ff9d1a'); box(x, 4, -7, 2.2, 7, '#ff9d1a'); for (let i = 0; i < 3; i++) oval(x, -15 - i * 2, -24 - i * 5, 4, 10, ['#1f7d4c', '#e0243d', '#2f5bff'][i], -0.6 + i * 0.2 + Math.sin(t * 4) * 0.05); oval(x, 0, -17, 13, 11, '#fff'); dot(x, 10, -31, 7.500, '#fff'); for (let i = 0; i < 3; i++) dot(x, 6 + i * 4, -40 + Math.abs(i - 1) * 1.5, 3, '#e0243d'); poly(x, [[16, -33], [24, -30], [16, -28]], '#ff9d1a'); oval(x, 15, -24, 2.4, 4, '#e0243d'); eye(x, 12, -33, 2.2); },
    ghost: (x, t) => { x.save(); x.translate(0, -6 + Math.sin(t * 3) * 3); x.globalAlpha *= 0.9; x.fillStyle = '#eef4ff'; x.beginPath(); x.moveTo(-13, 0); x.lineTo(-13, -22); x.arc(0, -22, 13, Math.PI, TAU); x.lineTo(13, 0); for (let i = 0; i < 4; i++) x.lineTo(13 - (i + 0.5) * 6.5, i % 2 ? 0 : -5); x.closePath(); x.fill(); oval(x, 1, -24, 2.2, 3.4, '#27305a'); oval(x, 8, -24, 2.2, 3.4, '#27305a'); oval(x, 4.5, -16, 2.6, 3, '#27305a'); x.restore(); },
    robot: (x, t) => { box(x, -9, -5, 6, 5, '#5c708f'); box(x, 4, -5, 6, 5, '#5c708f'); x.fillStyle = '#a9b8cf'; x.beginPath(); x.roundRect(-12, -22, 25, 18, 4); x.fill(); dot(x, 0, -13, 3.4, hue(t * 60)); x.fillStyle = '#8fa7c4'; x.beginPath(); x.roundRect(-10, -41, 23, 17, 5); x.fill(); x.fillStyle = '#0d1b33'; x.beginPath(); x.roundRect(-5, -37, 17, 8, 3); x.fill(); dot(x, 0, -33, 1.9, '#5dffb0'); dot(x, 7, -33, 1.9, '#5dffb0'); line(x, [[1, -41], [1, -47]], '#5c708f', 2); dot(x, 1, -48, 2.8, Math.sin(t * 6) > 0 ? '#ff4d4d' : '#7a1a1a'); },
    cactus: (x, t) => { poly(x, [[-10, -11], [11, -11], [8, 0], [-7, 0]], '#c65a1e'); box(x, -11, -14, 23, 4, '#e07a35'); x.save(); x.translate(0, -14); x.rotate(Math.sin(t * 3) * 0.08); x.fillStyle = '#35a852'; x.beginPath(); x.roundRect(-8, -32, 17, 33, 8); x.fill(); line(x, [[-9, -12], [-15, -14], [-15, -21]], '#35a852', 6); line(x, [[9, -16], [16, -18], [16, -25]], '#35a852', 6); for (let k = 0; k < 5; k++) dot(x, 0, -32 + 0.5, 3, '#ff7ab8'); eye(x, 0, -20); eye(x, 6, -20); line(x, [[1, -13], [3.5, -11.5], [6, -13]], '#0f4a22', 1.3); x.restore(); },
  };

  // ------------------------------------------------ celebraciones. Antes mueven al jugador; después dibujan alrededor
  const CEL_MOVE = { jump: (x, u, k) => x.translate(0, -Math.abs(Math.sin(u * TAU * 2)) * 34 * k), spin: (x, u) => x.scale(Math.cos(u * TAU * 4) || 0.05, 1), flip: (x, u, k) => { x.translate(0, -Math.sin(u * Math.PI) * 70 * k - 45 * k); x.rotate(-TAU * Math.min(1, u * 1.15)); x.translate(0, 45 * k); }, giant: (x, u) => { const s = 1 + Math.sin(Math.min(1, u) * Math.PI) * 0.7; x.scale(s, s); }, music: (x, u, k) => { x.translate(0, -Math.abs(Math.sin(u * TAU * 3)) * 10 * k); x.rotate(Math.sin(u * TAU * 3) * 0.14); } };
  const CEL_DRAW = {
    confetti: (x, u, k) => { for (let i = 0; i < 34; i++) { const a = i * 2.4, v = 50 + (i * 37) % 90; x.save(); x.translate(Math.cos(a) * v * u * 1.4 * k, (-90 - Math.abs(Math.sin(a)) * v * u * 1.6 + u * u * 190) * k); x.rotate(u * 9 + i); box(x, -4 * k, -2 * k, 8 * k, 4 * k, PARTY[i % 5]); x.restore(); } },
    hearts: (x, u, k) => { for (let i = 0; i < 14; i++) { const q = (u * 1.3 + i * 0.13) % 1; heart(x, ((i * 43) % 120 - 60) * k + Math.sin(q * 7 + i) * 6 * k, (-20 - q * 130) * k, (4 + i % 4 * 1.6) * k * (1 - q * 0.4), i % 2 ? '#ff4d7d' : '#ff9bbb'); } },
    bubbles: (x, u, k) => { for (let i = 0; i < 16; i++) { const q = (u * 1.1 + i * 0.11) % 1; x.strokeStyle = i % 2 ? '#8fd8ff' : '#fff'; x.lineWidth = 2 * k; x.beginPath(); x.arc(((i * 47) % 130 - 65) * k, (-10 - q * 140) * k, (4 + i % 5 * 2) * k, 0, TAU); x.stroke(); } },
    music: (x, u, k) => { for (let i = 0; i < 9; i++) { const q = (u * 1.2 + i * 0.14) % 1; TRAILS.notes(x, { x: ((i * 53) % 130 - 65) * k, y: (-30 - q * 110) * k }, (i % 5) * 2, 1, 1.5 * k); } },
    fireworks: (x, u, k) => { for (let n = 0; n < 4; n++) { const q = u * 2.2 - n * 0.36; if (q < 0 || q > 1) continue; const a = [-60, 55, -10, 70][n] * k, b = [-150, -125, -170, -110][n] * k; for (let i = 0; i < 14; i++) { const r = q * 52 * k, z = i * TAU / 14; dot(x, a + Math.cos(z) * r, b + Math.sin(z) * r + q * q * 16 * k, (3.4 - q * 2.6) * k, hue(n * 85 + i * 6, 65)); } } },
    spin: (x, u, k) => { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { x.lineWidth = (3 - i * 0.6) * k; x.beginPath(); x.ellipse(0, (-22 - i * 28) * k, (34 - i * 4) * k, 8 * k, 0, u * 25 + i * 2, u * 25 + i * 2 + 2.6); x.stroke(); } },
    giant: (x, u, k) => { for (let i = 0; i < 6; i++) { const q = i * TAU / 6; dot(x, Math.cos(q) * (30 + u * 50) * k, -4 * k, (1 - u) * 7 * k, 'rgba(255,255,255,.8)'); } },
  };
  const celBefore = (x, c, k) => { const f = CEL_MOVE[c.id]; if (f) f(x, c.u, k); return !!(f || CEL_DRAW[c.id]); };
  const celAfter = (x, c, a, b, k) => { const f = CEL_DRAW[c.id]; if (!f) return false; x.save(); x.translate(a, b); f(x, c.u, k); x.restore(); return true; };

  // ------------------------------------------------ ambiente de la pista: detrás del juego, suave
  function court(x, id, t, W, y0, y1) {
    if (id === 'aurora') return C.aurora(x, t, W, y0, y1);
    const H = y1 - y0; x.save();
    const each = (n, fn) => { for (let i = 0; i < n; i++) fn(i, (i * 0.6180339) % 1, (i * 0.7548777 + 0.1) % 1); };
    if (id === 'petals') each(26, (i, a, b) => { const q = (b + t * (0.05 + a * 0.04)) % 1; x.globalAlpha = 0.85; oval(x, ((a + Math.sin(t * 0.6 + i) * 0.02 + q * 0.12) % 1) * W, y0 + q * H, 5, 2.6, i % 2 ? '#ff9bbb' : '#ffd9e6', t + i); });
    else if (id === 'fireflies') each(24, (i, a, b) => { x.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.6 + i * 1.7)); const u = a * W + Math.sin(t * 0.7 + i) * 26, v = y0 + b * H + Math.cos(t * 0.9 + i) * 16; dot(x, u, v, 6, 'rgba(255,225,90,.25)'); dot(x, u, v, 2.2, '#fff3a6'); });
    else if (id === 'balloons') each(9, (i, a, b) => { const q = (b + t * 0.045) % 1, u = a * W + Math.sin(t + i) * 9, v = y1 - q * (H + 60) + 30; x.globalAlpha = 0.9; x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1; x.beginPath(); x.moveTo(u, v + 17); x.quadraticCurveTo(u + 5, v + 28, u, v + 38); x.stroke(); oval(x, u, v, 13, 16, PARTY[i % 5]); oval(x, u - 4, v - 6, 3, 5, 'rgba(255,255,255,.5)', 0.4); });
    else if (id === 'bubbles') each(20, (i, a, b) => { const q = (b + t * (0.05 + a * 0.05)) % 1, u = a * W + Math.sin(t * 1.2 + i) * 12, v = y1 - q * H, r = 5 + (i % 4) * 3.5; x.globalAlpha = 0.75 * Math.min(1, (1 - q) * 4); x.strokeStyle = '#dff6ff'; x.lineWidth = 1.6; x.beginPath(); x.arc(u, v, r, 0, TAU); x.stroke(); oval(x, u - r * 0.35, v - r * 0.4, r * 0.25, r * 0.13, '#fff', -0.7); });
    else if (id === 'lanterns') each(12, (i, a, b) => { const q = (b + t * 0.022) % 1, u = a * W + Math.sin(t * 0.5 + i) * 14, v = y1 - q * H; x.globalAlpha = Math.min(1, (1 - q) * 3); dot(x, u, v, 24, 'rgba(255,150,40,.2)'); poly(x, [[u - 8, v - 10], [u + 8, v - 10], [u + 6, v + 9], [u - 6, v + 9]], '#ff9d3a'); box(x, u - 4, v + 1, 8, 7, '#ffe98a'); });
    else if (id === 'shooting') { each(30, (i, a, b) => { x.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + i)); dot(x, a * W, y0 + b * H * 0.7, 1.4, '#fff'); }); for (let i = 0; i < 2; i++) { const q = (t * 0.28 + i * 0.5) % 1; if (q > 0.35) continue; const k = q / 0.35, n = Math.floor(t * 0.28 + i * 0.5), u = ((n * 0.37 + i * 0.4) % 0.7 + 0.25) * W - k * 220, v = y0 + 10 + k * 110; x.globalAlpha = 1 - k; const g = x.createLinearGradient(u, v, u + 80, v - 40); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); line(x, [[u, v], [u + 80, v - 40]], g, 3); } }
    else if (id === 'rainbow') { x.globalAlpha = 0.42; ['#ff4d4d', '#ff9d2e', '#ffe14d', '#4be07a', '#36a2ff', '#9a5cff'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 11; x.beginPath(); x.arc(W / 2, y1 + 60, W * 0.36 - i * 11, Math.PI * 1.03, Math.PI * 1.97); x.stroke(); }); }
    x.restore();
  }

  // ------------------------------------------------ nombre: título, color y marco
  const INKS = { gold: '#ffd34d', sky: '#7fd4ff', mint: '#7ff0c0', rose: '#ff9bcf', orange: '#ffb066', violet: '#c9a6ff', red: '#ff8080' };
  // Colores con degradado y remates de marco; season-art.js añade los suyos.
  const STOPS = { fire: ['#ffe14d', '#ff8a1a', '#ff4d2e'], frost: ['#ffffff', '#8fe3ff', '#ffffff'] }, CORNERS = {};
  function inkFill(x, id, a, w, t) {
    if (INKS[id]) return INKS[id];
    const stops = id !== 'rainbow' ? STOPS[id] : [0, 1, 2, 3, 4].map((i) => hue(i * 72 + t * 60, 70));
    if (!stops) return null;
    const g = x.createLinearGradient(a - w / 2, 0, a + w / 2, 0); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g;
  }
  const FRAMES = { simple: ['#ffffff', '#c9d6ea'], neon: ['#eaffff', '#00d5ff'], wood: ['#e0a96b', '#7a4a20'], leaf: ['#b8f5a8', '#2f9a4c'], pixel: ['#e3d3ff', '#7a3ff2'], flames: ['#ffe14d', '#ff4d00'], wings: ['#ffffff', '#9fc4f5'], royal: ['#ffe27a', '#8a1f4b'], ice: ['#bff0ff', '#35a8e8'], gold: ['#fff3a6', '#e39b00'] };
  function frame(x, id, a, top, w, h, k, t) {
    const f = FRAMES[id]; if (!f) return;
    const L = a - w / 2, R = a + w / 2, m = top + h / 2;
    if (id === 'neon') { x.shadowColor = f[1]; x.shadowBlur = 9 * k; }
    x.strokeStyle = f[1]; x.lineWidth = 3.4 * k; x.strokeRect(L, top, w, h); x.shadowBlur = 0; x.strokeStyle = f[0]; x.lineWidth = 1.2 * k; x.strokeRect(L, top, w, h);
    for (const d of [-1, 1]) {
      const e = d < 0 ? L : R;
      if (CORNERS[id]) CORNERS[id](x, e, m, d, h, k);
      else if (id === 'ice' || id === 'gold') poly(x, [[e, top - 2 * k], [e + d * 6 * k, m], [e, top + h + 2 * k]], f[1]);
      else if (id === 'leaf') for (const v of [0, 0.5, 1]) oval(x, e + d * 3 * k, top + h * v, 5 * k, 2.4 * k, v === 0.5 ? '#6fdc62' : '#35a852', d * (v - 0.5) * 1.6);
      else if (id === 'pixel') for (const v of [0, 1]) { box(x, e - 3 * k, top + h * v - 3 * k, 6 * k, 6 * k, f[1]); box(x, e - 1.5 * k, top + h * v - 1.5 * k, 3 * k, 3 * k, f[0]); }
      else if (id === 'wood') for (const v of [0.2, 0.8]) dot(x, e, top + h * v, 1.8 * k, '#4a2a10');
      else if (id === 'wings') for (let i = 0; i < 3; i++) oval(x, e + d * (6 + i * 2.4) * k, m - (3 - i * 3.4) * k, (8 - i * 1.6) * k, 2.4 * k, i % 2 ? '#dcebff' : '#fff', d * (-0.45 + i * 0.25));
      else if (id === 'royal') { poly(x, [[e, top], [e + d * 7 * k, top + h * 0.25], [e + d * 7 * k, top + h * 0.75], [e, top + h]], f[1]); dot(x, e + d * 4 * k, m, 2 * k, '#ffd34d'); }
    }
    if (id === 'flames') for (let i = 0; i < 8; i++) { const u = L + (i + 0.5) * w / 8, q = (4 + Math.sin(t * 9 + i * 2) * 2) * k; poly(x, [[u - 3 * k, top + h + 1], [u, top + h + q + 2 * k], [u + 3 * k, top + h + 1]], i % 2 ? '#ff9d1a' : '#ff4d00'); }
  }
  // Placa sobre la cabeza. (a, y) = centro de la línea de texto del nombre.
  C.nameTag = function (x, name, a, y, look, k) {
    k = k || 1; const t = performance.now() / 1000;
    x.save(); x.textAlign = 'center'; x.font = '800 ' + 13 * k + 'px Arial';
    const w = x.measureText(name).width + 14 * k, h = 17 * k, top = y - 12 * k;
    x.fillStyle = 'rgba(5,8,22,.72)'; x.fillRect(a - w / 2, top, w, h);
    frame(x, look.frame, a, top, w, h, k, t);
    x.fillStyle = inkFill(x, look.ink, a, w, t) || '#fff'; x.fillText(name, a, y + k);
    const title = look.title && window.Shop && window.Shop.titleName(look.title);
    if (title) { x.font = 'italic 900 ' + 11 * k + 'px Arial'; x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = 3 * k; x.lineJoin = 'round'; const s = title.toUpperCase(), v = top - 4 * k, tw = x.measureText(s).width; x.strokeText(s, a, v); x.fillStyle = inkFill(x, look.ink, a, tw, t) || '#ffe27a'; x.fillText(s, a, v); }
    x.restore();
  };

  // ------------------------------------------------ se añaden a los del pase
  const old = { ball: C.ball, trail: C.trail, hat: C.hat, pet: C.pet };
  C.ball = (x, id, r, t) => { const f = BALLS[id]; if (!f) return old.ball(x, id, r, t); x.save(); if (!f(x, r, t)) shadeBall(x, r); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); x.restore(); return true; };
  C.trail = (x, id, pts, k) => { if (id === 'lightning') { x.save(); lightningTrail(x, pts, k); x.restore(); return; } const f = TRAILS[id]; if (!f) return old.trail(x, id, pts, k); x.save(); pts.forEach((p, i) => { const q = (i + 1) / pts.length; x.globalAlpha = q * 0.9; f(x, p, i, q, k); }); x.restore(); };
  C.hat = (x, id, t) => { const f = HATS[id]; if (!f) return old.hat(x, id, t); x.save(); f(x, t); x.restore(); };
  C.pet = (x, id, a, b, t, f, k) => { const d = PETS[id]; if (!d) return old.pet(x, id, a, b, t, f, k); x.save(); x.translate(a, b); x.scale((f || 1) * (k || 1), k || 1); oval(x, 0, 0, 15, 4, 'rgba(0,0,0,.28)'); x.translate(0, -Math.abs(Math.sin(t * 4)) * (id === 'slime' || id === 'cactus' || id === 'ghost' ? 0 : 5)); d(x, t); x.restore(); };
  C.court = court;
  window.Gear = { cloth, shorts, shoe, shoeExtra, sock, arm, back, strap, hairBack, hair, face, celBefore, celAfter, CEL_DRAW, CEL_MOVE, FRAMES, STOPS, CORNERS, inkFill };
})();
