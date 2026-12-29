/* Anuncio de las novedades de Navidad: cuenta la historia, enseña las mejoras y acaba con el Hoop Pass Plus.
   Sale solo una vez, en la portada, y esa primera vez no se puede saltar. Luego se vuelve a ver con el botón «Novedades».
   Los personajes del Plus son ejemplos: no están en la tienda ni en el pase. */
(function () {
  'use strict';
  const { app, $, R } = Game, TAU = Math.PI * 2, SEEN = 'hoopstars.novedades1', WAIT = 2;
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, c, rot) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, rot || 0, 0, TAU); x.fill(); };
  const poly = (x, p, c) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); };
  const star = (x, a, b, r, c) => poly(x, Array.from({ length: 10 }, (_, k) => { const z = k * TAU / 10 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; return [a + Math.cos(z) * q, b + Math.sin(z) * q]; }), c || '#ffd34d');
  const box = (x, a, b, w, h, c, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r || 0); x.fill(); };
  const line = (x, p, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); };
  const curve = (x, a, b, q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(q[0], q[1], b[0], b[1]); x.stroke(); };
  const glow = (x, a, b, r, c) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); };

  // ---------------------------------------------- personajes de ejemplo (pies en 0,0; cabeza en 1,-85; miran a la derecha)
  const wing = (x, d, t, a, b) => { const f = Math.sin(t * 3) * 5; x.fillStyle = a; x.beginPath(); x.moveTo(-6, -66); x.quadraticCurveTo(-26 - d, -112 - f, -58 - d, -104 - f); x.quadraticCurveTo(-50 - d, -88, -54 - d, -72 - f * 0.4); x.quadraticCurveTo(-42, -74, -38 - d, -56); x.quadraticCurveTo(-28, -62, -20, -46); x.quadraticCurveTo(-12, -52, -6, -50); x.fill(); for (const q of [[-56, -102 - f], [-51, -73 - f * 0.4], [-36, -58]]) line(x, [[-8, -64], [q[0] - d, q[1]]], b, 1.8); };
  const CAST = [
    { name: 'Faraón Solar', team: 3, color: '#ffc93d', cust: { jersey: 'sun', accent: '#ffd34d', identity: { name: 'Faraón', number: 1, c1: '#1c3fae', c2: '#ffd34d' }, arm: '' }, art: { skin: '#c98a4b',
      back(x, i, t) { x.save(); x.translate(1, -92); x.rotate(t * 0.35); for (let k = 0; k < 14; k++) { x.rotate(TAU / 14); poly(x, [[-3.4, -25], [0, k % 2 ? -39 : -34], [3.4, -25]], k % 2 ? '#ffd34d' : '#ff9d2e'); } x.restore(); x.strokeStyle = '#ffd34d'; x.lineWidth = 3.4; x.beginPath(); x.arc(1, -92, 24, 0, TAU); x.stroke(); const w = Math.sin(t * 2) * 3; poly(x, [[-9, -70], [6, -70], [0, -10], [-30 + w, -6]], '#1c3fae'); poly(x, [[-24 + w, -14], [0, -17], [0, -10], [-30 + w, -6]], '#ffd34d'); },
      body(x) { x.save(); x.beginPath(); x.ellipse(1, -69, 15, 11, 0, 0, Math.PI); x.fillStyle = '#ffd34d'; x.fill(); x.strokeStyle = '#1c3fae'; x.lineWidth = 2; for (const r of [11.4, 7.4]) { x.beginPath(); x.ellipse(1, -69, r, r * 0.74, 0, 0, Math.PI); x.stroke(); } x.restore(); },
      head(x) { x.fillStyle = '#ffd34d'; x.beginPath(); x.moveTo(-1, -103); x.quadraticCurveTo(-17, -103, -17, -86); x.lineTo(-21, -64); x.lineTo(-6, -64); x.lineTo(-4, -80); x.lineTo(14, -90); x.quadraticCurveTo(14, -103, -1, -103); x.fill(); x.save(); x.clip(); for (let k = 0; k < 8; k++) line(x, [[-26, -99 + k * 5.4], [-2, -103 + k * 5.4]], '#1c3fae', 2.2); x.restore(); oval(x, 4, -84, 10.4, 12.4, '#d99a55'); box(x, -7, -98, 22, 5.6, '#ffe894', 2); line(x, [[14, -96], [17, -104], [13, -109]], '#ffd34d', 3); dot(x, 13.4, -109.4, 2.2, '#e23b3b');
        for (const a of [3, 10.6]) { oval(x, a, -86, 3, 2.3, '#fff'); dot(x, a + 0.9, -86, 1.4, '#111'); line(x, [[a - 3.8, -86.6], [a, -89], [a + 3.4, -87]], '#101a3a', 1.6); } line(x, [[-0.8, -86], [-5.4, -84.6]], '#101a3a', 1.7); poly(x, [[12.8, -85], [16.4, -80.4], [12.4, -80]], '#c07f3d'); curve(x, [6, -76.4], [13, -76.8], [10, -74.6], '#6b2f16', 1.6); poly(x, [[5.4, -72.6], [10.4, -72.6], [9.8, -60], [6.6, -60]], '#ffd34d'); for (const k of [0, 1, 2]) line(x, [[6, -70 + k * 3.4], [10, -70 + k * 3.4]], '#1c3fae', 1.2); } } },
    { name: 'Dragón de Jade', team: 2, color: '#3dffa8', cust: { jersey: 'scales', accent: '#ffd34d', identity: { name: 'Dragón', number: 8, c1: '#0b6b4c', c2: '#ffd34d' }, arm: '' }, art: { skin: '#2fbf83',
      back(x, i, t) { x.save(); x.scale(0.94, 1); wing(x, 6, t + 0.4, '#0a5a41', '#063c2c'); x.restore(); wing(x, 0, t, '#17a06b', '#0a5a41'); const w = Math.sin(t * 2.6) * 5; curve(x, [-6, -36], [-42, -20 + w], [-22, -8], '#23a873', 9); poly(x, [[-40, -26 + w], [-54, -30 + w], [-44, -12 + w]], '#ffd34d'); },
      head(x, i, t) { for (const [a, b] of [[-7, 0], [2, 1]]) { x.fillStyle = b ? '#ffd34d' : '#d9a92f'; x.beginPath(); x.moveTo(a - 3, -96); x.quadraticCurveTo(a - 8, -110, a - 19, -112); x.quadraticCurveTo(a - 4, -118, a + 4, -98); x.fill(); } for (let k = 0; k < 4; k++) poly(x, [[-10 - k * 1.4, -98 + k * 7], [-20 - k, -99 + k * 7.6], [-11 - k * 0.6, -91 + k * 7]], '#ffd34d');
        x.fillStyle = '#2fbf83'; x.beginPath(); x.moveTo(-14, -84); x.quadraticCurveTo(-13, -101, 2, -100); x.quadraticCurveTo(11, -99, 13, -91); x.quadraticCurveTo(24, -91, 24, -84); x.quadraticCurveTo(24, -79, 17, -78); x.lineTo(4, -77); x.quadraticCurveTo(-13, -70, -14, -84); x.fill(); x.fillStyle = '#c8ffd9'; x.beginPath(); x.moveTo(2, -77.4); x.lineTo(21, -78.4); x.quadraticCurveTo(18, -71, 6, -71); x.quadraticCurveTo(-3, -71, -5, -76); x.fill(); for (const a of [9, 14, 19]) poly(x, [[a - 1.7, -79], [a, -75], [a + 1.7, -79.2]], '#fff'); dot(x, 21, -87, 1.3, '#0a5a41');
        oval(x, 5.4, -89, 4.2, 3.6, '#ffe14d'); oval(x, 6.4, -89, 1.2, 3.2, '#111'); line(x, [[0, -94.4], [10, -91.6]], '#0a5a41', 2.6); curve(x, [18, -80], [30, -70 + Math.sin(t * 3) * 3], [28, -82], '#ffd34d', 1.8); for (let k = 0; k < 3; k++) { const q = (t * 0.7 + k / 3) % 1; x.globalAlpha = (1 - q) * 0.85; dot(x, 26 + q * 17, -84 - q * 13, 1.6 + q * 4, k % 2 ? '#7dffc4' : '#e8fff4'); } x.globalAlpha = 1; } } },
    { name: 'Samurái Neón', team: 4, color: '#ff3dce', cust: { jersey: 'classic', accent: '#25f4ff', identity: { name: 'Samurái', number: 7, c1: '#1a1238', c2: '#ff3dce' }, arm: '' }, art: { skin: '#2b2150',
      back(x, i, t) { for (const [a, b] of [[-33, -98], [-37, -84]]) { line(x, [[a, b], [14, b + 62]], '#0c0820', 5.4); line(x, [[a, b], [a + 12, b + 15.8]], '#ff3dce', 4); line(x, [[a + 11, b + 18], [a + 15, b + 13]], '#ffd34d', 3); } const w = Math.sin(t * 5) * 5; curve(x, [-6, -44], [-40, -30 + w], [-22, -48], '#ff3dce', 4.4); curve(x, [-6, -42], [-36, -18 + w], [-20, -36], '#c4149a', 4); },
      body(x) { for (const d of [-1, 1]) for (let k = 0; k < 2; k++) box(x, d < 0 ? -20 : 8, -71 + k * 5.6, 13, 5, k ? '#2c1f5e' : '#40307f', 2); box(x, -14, -45, 30, 4.4, '#25f4ff', 1); },
      head(x, i, t) { poly(x, [[-13, -90], [-22, -72], [-8, -74]], '#2c1f5e'); poly(x, [[-12, -84], [-18, -68], [-5, -72]], '#40307f'); x.fillStyle = '#1a1238'; x.beginPath(); x.moveTo(-14, -88); x.quadraticCurveTo(-13, -106, 2, -106); x.quadraticCurveTo(17, -106, 17, -90); x.lineTo(20, -88); x.lineTo(-15, -84); x.fill(); oval(x, 3, -82, 11.6, 11, '#0c0820');
        x.save(); x.shadowColor = '#25f4ff'; x.shadowBlur = 9; line(x, [[-3, -86], [14, -86.6]], '#25f4ff', 4.2); x.shadowColor = '#ff3dce'; x.strokeStyle = '#ff3dce'; x.lineWidth = 3.4; x.beginPath(); x.arc(4, -113, 12.5, 0.1, Math.PI - 0.1); x.stroke(); x.restore(); const q = (t * 0.8) % 1; dot(x, -3 + q * 17, -86.2, 1.9, '#fff'); poly(x, [[-1, -80], [15, -81], [12, -70], [4, -68]], '#c4149a'); for (const a of [3, 7, 11]) line(x, [[a, -78], [a + 0.4, -72.6]], '#5c0b49', 1.4); line(x, [[-13, -90], [17, -92]], '#ffd34d', 2.2); } } },
    { name: 'Fénix', team: 5, color: '#ff7a1f', cust: { jersey: 'flames', accent: '#ffd34d', identity: { name: 'Fénix', number: 9, c1: '#c4221f', c2: '#ffd34d' }, arm: '' }, art: { skin: '#ff8a2e',
      back(x, i, t) { for (const [n, c, L] of [[7, '#c4221f', 66], [7, '#ff6a1f', 53], [6, '#ffd34d', 37]]) for (let k = 0; k < n; k++) { const a = -2.75 + k * 0.27 + Math.sin(t * 3 + k * 0.7) * 0.07, r = L * (0.8 + 0.2 * Math.sin(k * 1.3 + 1)); poly(x, [[-6, -60], [-6 + Math.cos(a - 0.13) * r * 0.7, -60 + Math.sin(a - 0.13) * r * 0.7], [-6 + Math.cos(a) * r, -60 + Math.sin(a) * r], [-6 + Math.cos(a + 0.13) * r * 0.7, -60 + Math.sin(a + 0.13) * r * 0.7]], c); } const w = Math.sin(t * 3) * 4; for (const [a, b, c] of [[-40, -8, '#ff6a1f'], [-34, -18, '#ffd34d'], [-44, -22, '#c4221f']]) curve(x, [-5, -38], [a, b + w], [-22, -16], c, 5); },
      head(x, i, t) { for (let k = 0; k < 5; k++) { const a = -2.5 + k * 0.32 + Math.sin(t * 6 + k) * 0.06, r = 27 + (k % 2) * 6; poly(x, [[-3 + Math.cos(a - 0.4) * 10, -88 + Math.sin(a - 0.4) * 10], [-1 + Math.cos(a) * r, -88 + Math.sin(a) * r], [-1 + Math.cos(a + 0.4) * 10, -88 + Math.sin(a + 0.4) * 10]], ['#c4221f', '#ff6a1f', '#ffd34d'][k % 3]); } dot(x, 1, -85, 14, '#ff6a1f'); oval(x, 6, -82, 8.6, 9.4, '#ffd34d');
        x.fillStyle = '#7a3a08'; x.beginPath(); x.moveTo(11, -89); x.quadraticCurveTo(26, -89, 25, -76); x.quadraticCurveTo(20, -81, 11, -79); x.fill(); line(x, [[12, -83.6], [21, -83]], '#3f1c02', 1.2); for (const a of [5]) { oval(x, a, -88, 4, 3.8, '#fff'); dot(x, a + 1.2, -88, 2.2, '#c4221f'); dot(x, a + 1.4, -88, 1, '#111'); } line(x, [[-1, -94], [10, -91]], '#8a1712', 2.8); } } },
  ];
  function hero(x, i, a, b, h, t, flip, joy) { const c = CAST[i]; R.drawFigure(x, a, b, h, Math.sin(t * 0.9 + i) * 0.22, { char: 0, team: c.team, name: '', animations: app.animations, customization: c.cust }, t + i, { flip, joy, art: c.art }); }

  // ---------------------------------------------- escenas: cada una cabe en 640 × 360 y el fondo llena el resto
  const pop = (t, at, len) => { const u = Math.max(0, Math.min(1, (t - at) / (len || 0.5))) - 1; return calm ? 1 : 1 + 2.7 * u * u * u + 1.7 * u * u; };
  function back(x, W, H, t, a, b) {
    const g = x.createRadialGradient(0, 0, 10, 0, 0, Math.max(W, H) * 0.65); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(-W / 2, -H / 2, W, H);
    for (let i = 0; i < 16; i++) { const r = i * TAU / 16 + t * 0.12; poly(x, [[0, 0], [Math.cos(r - 0.09) * W, Math.sin(r - 0.09) * W], [Math.cos(r + 0.09) * W, Math.sin(r + 0.09) * W]], i % 2 ? 'rgba(255,215,110,.07)' : 'rgba(255,215,110,.15)'); }
    for (let i = 0; i < 34; i++) { const q = (t * (0.05 + (i % 5) * 0.014) + i * 0.137) % 1, a1 = ((i * 0.618) % 1 - 0.5) * W, b1 = H / 2 - q * H, r = 1.2 + i % 3; x.globalAlpha = Math.sin(q * Math.PI) * (0.45 + 0.45 * Math.sin(t * 3 + i)); poly(x, [[a1, b1 - r * 2.2], [a1 + r * 0.7, b1], [a1, b1 + r * 2.2], [a1 - r * 0.7, b1]], '#ffe9ad'); } x.globalAlpha = 1;
  }
  function big(x, s, a, b, size, rot) { x.save(); x.translate(a, b); x.rotate(rot || 0); x.textAlign = 'center'; x.font = 'italic 800 ' + size + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; x.lineJoin = 'round'; x.lineWidth = size * 0.17; x.strokeStyle = '#1a0f05'; x.strokeText(s, 0, 0); x.fillStyle = Plus.gold(x, -size, -size * 0.7, size, size * 0.1); x.fillText(s, 0, 0); x.restore(); }
  // Dónde va cada personaje: en fila o, en el móvil de pie, de dos en dos y más grandes.
  const places = (W, H) => CAST.map((c, i) => { if (H > W * 1.2) { const row = Math.min(330, (H - 190) / 2); return { a: (i % 2 - 0.5) * W * 0.49, y: -H / 2 + 128 + row * ((i >> 1) + 1) - 20, gap: Math.min(230, W * 0.49), tall: row * 0.72 }; } const gap = Math.min(158, W / 4.05); return { a: (i - 1.5) * gap, y: 143, gap, tall: Math.min(172, gap * 1.32) }; });
  const SCENES = {
    card(x, W, H, t) { x.save(); x.translate(-W / 2, -H / 2); Plus.scene(x, W, H, t, true); x.restore(); if (!calm && t < 0.6) { x.globalAlpha = 1 - t / 0.6; x.fillStyle = '#fff6d8'; x.fillRect(-W / 2, -H / 2, W, H); x.globalAlpha = 1; } },
    cast(x, W, H, t) {
      back(x, W, H, t, '#7a3fd0', '#150a33'); const spots = places(W, H);
      CAST.forEach((c, i) => { const { a, y, gap, tall } = spots[i], k = pop(t, 0.15 + i * 0.28); if (k <= 0) return; x.save(); x.translate(0, y - 143); const g = x.createLinearGradient(0, -190, 0, 150); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, c.color); x.globalAlpha = 0.5; poly(x, [[a - 30, -190], [a + 30, -190], [a + gap * 0.46, 146], [a - gap * 0.46, 146]], g); x.globalAlpha = 1; oval(x, a, 146, gap * 0.45, 13, '#120a28'); oval(x, a, 142, gap * 0.45, 13, c.color); oval(x, a, 142, gap * 0.37, 9.6, '#2a1a55'); hero(x, i, a, 143, tall * k, t, (H > W * 1.2 ? i % 2 : i > 1), false); x.restore(); });
      big(x, '+100', 0, H > W * 1.2 ? -H / 2 + 118 : -112, H > W * 1.2 ? 96 : 74 * Math.max(0.01, pop(t, 1.3)), -0.05);
    },
    end(x, W, H, t) {
      back(x, W, H, t, '#a2690f', '#170b10'); hero(x, 1, -Math.min(228, W * 0.36), 176, 176, t, false, true); hero(x, 3, Math.min(228, W * 0.36), 176, 176, t, true, true); glow(x, 0, 30, 170, 'rgba(255,220,110,.75)');
      for (let i = 0; i < 9; i++) { const q = (t * 0.32 + i / 9) % 1, a = Math.sin(i * 2.4) * (24 + q * 128), b = 28 - Math.sin(q * Math.PI * 0.72) * 178; x.save(); x.translate(a, b); x.rotate(t + i); x.globalAlpha = Math.min(1, (1 - q) * 3); if (i % 3 === 0) { poly(x, [[-11, -4], [-6, -11], [6, -11], [11, -4], [0, 12]], '#37d6ff'); poly(x, [[-4, -4], [0, -11], [4, -4], [0, 12]], '#c9f6ff'); } else if (i % 3 === 1) { dot(x, 0, 0, 11, '#8a5a12'); dot(x, 0, 0, 9, '#ffd34d'); dot(x, 0, 0, 5, '#f0b02c'); } else { x.fillStyle = '#ff5fc8'; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 5 : 12, z = k * TAU / 10 - Math.PI / 2; x.lineTo(Math.cos(z) * r, Math.sin(z) * r); } x.fill(); } x.restore(); } x.globalAlpha = 1;
      const s = Math.sin(t * 3) * 0.018; x.save(); x.translate(0, 92); x.scale(1 + s, 1 - s); box(x, -80, -18, 160, 78, '#6b2f12', 9); box(x, -72, -10, 144, 62, '#9c4a1c', 6); x.fillStyle = '#6b2f12'; x.beginPath(); x.moveTo(-86, -46); x.quadraticCurveTo(-80, -100, 0, -100); x.quadraticCurveTo(80, -100, 86, -46); x.closePath(); x.fill(); x.fillStyle = '#3a1808'; x.beginPath(); x.moveTo(-76, -48); x.quadraticCurveTo(-70, -88, 0, -88); x.quadraticCurveTo(70, -88, 76, -48); x.closePath(); x.fill(); oval(x, 0, -26, 74, 20, '#ffe489'); const g = Plus.gold(x, -80, -20, 80, 60); for (const a of [-66, 54]) box(x, a, -22, 12, 84, g, 2); box(x, -84, -24, 168, 12, g, 4); box(x, -17, -20, 34, 36, g, 7); dot(x, 0, -5, 5.4, '#3a1808'); box(x, -2.4, -4, 4.8, 12, '#3a1808'); x.restore();
    },
  };
  // Las seis viñetas de «Y todo esto»: cuadros de 120 × 96.
  const BITS = {
    meteor(x, t) { glow(x, 0, 0, 80, 'rgba(255,100,30,.7)'); x.save(); x.translate(8, 6); x.rotate(0.7); const f = Math.sin(t * 14) * 4; poly(x, [[-19, 0], [-13, -74 - f], [0, -48], [11, -84 + f], [19, 0]], '#ff4d1f'); poly(x, [[-12, 0], [-5, -52 + f], [3, -34], [8, -56], [12, 0]], '#ffd34d'); dot(x, 0, 4, 21, '#c9581a'); x.strokeStyle = '#3d1503'; x.lineWidth = 2.6; x.beginPath(); x.arc(0, 4, 21, 0, TAU); x.moveTo(-21, 4); x.lineTo(21, 4); x.moveTo(0, -17); x.lineTo(0, 25); x.stroke(); x.restore(); },
    pet(x, t) { const f = Math.sin(t * 7) * 9, y = Math.sin(t * 3) * 3; x.save(); x.translate(0, y); for (const d of [-1, 1]) poly(x, [[d * 10, 4], [d * 44, -24 - f], [d * 40, -4], [d * 46, 10 - f * 0.4], [d * 14, 18]], d < 0 ? '#c22a5f' : '#ff4d88'); curve(x, [8, 26], [36, 34], [24, 42], '#ff6fa1', 7); poly(x, [[32, 26], [46, 32], [34, 41]], '#ffd34d'); oval(x, 0, 18, 17, 18, '#ff6fa1'); oval(x, 0, 21, 10, 13, '#ffe0c4'); for (const d of [-1, 1]) poly(x, [[d * 6, -28], [d * 17, -44], [d * 16, -22]], '#ffd34d'); oval(x, 0, -14, 22, 18, '#ff6fa1'); for (const d of [-1, 1]) { dot(x, d * 9, -16, 7, '#fff'); dot(x, d * 8, -15, 4.4, '#26122b'); dot(x, d * 7 + 1, -17.4, 1.6, '#fff'); dot(x, d * 3, -7, 1.2, '#8e1f49'); } curve(x, [-5, -3], [5, -3], [0, 2], '#8e1f49', 2); x.restore(); },
    car(x, t) { for (let i = 0; i < 4; i++) { const q = (t * 1.4 + i / 4) % 1; line(x, [[-34 - q * 40, -12 + i * 11], [-52 - q * 40, -12 + i * 11]], 'rgba(255,240,190,' + (1 - q) + ')', 2.6); } const y = Math.sin(t * 18) * 0.8, g = Plus.gold(x, -46, -20, 48, 24); x.save(); x.translate(4, y); box(x, -50, -24, 26, 6, '#7a4d0c', 2); box(x, -44, -20, 5, 14, '#7a4d0c'); x.fillStyle = g; x.beginPath(); x.moveTo(-48, 16); x.lineTo(-47, -4); x.quadraticCurveTo(-28, -9, -20, -10); x.quadraticCurveTo(-8, -26, 12, -24); x.quadraticCurveTo(24, -21, 30, -8); x.quadraticCurveTo(50, -5, 52, 8); x.lineTo(52, 16); x.closePath(); x.fill(); x.fillStyle = '#14233f'; x.beginPath(); x.moveTo(-12, -9); x.quadraticCurveTo(-3, -20, 11, -19); x.quadraticCurveTo(19, -17, 23, -8); x.closePath(); x.fill(); line(x, [[-46, 6], [50, 6]], '#fff7d6', 2); oval(x, 49, 2, 3, 4, '#fff'); x.restore(); for (const a of [-24, 36]) { dot(x, a, 18, 12, '#16161d'); dot(x, a, 18, 7, '#ffe08a'); for (let k = 0; k < 3; k++) { const r = t * 12 + k * TAU / 3; line(x, [[a, 18], [a + Math.cos(r) * 6, 18 + Math.sin(r) * 6]], '#8a5a12', 1.8); } } },
    aura(x, t) { for (let k = 0; k < 3; k++) { const q = (t * 0.5 + k / 3) % 1; x.strokeStyle = 'rgba(255,215,90,' + (1 - q) * 0.9 + ')'; x.lineWidth = 3; x.beginPath(); x.ellipse(0, 40, 14 + q * 42, 4 + q * 10, 0, 0, TAU); x.stroke(); } glow(x, 0, 0, 62, 'rgba(255,205,70,.8)'); R.drawFigure(x, 0, 42, 78, 0.2, { char: app.char, team: app.team, name: '', animations: app.animations, customization: app.customization }, t, { joy: true }); for (let i = 0; i < 8; i++) { const q = (t * 0.6 + i * 0.37) % 1; dot(x, Math.sin(i * 2.1) * 40, 40 - q * 82, 2.4 * (1 - q) + 0.6, i % 2 ? '#fff3b0' : '#ffb52e'); } },
    double(x, t) { for (const [a, b, p] of [[-34, 20, 0], [34, 22, 1], [-14, 33, 2], [16, 34, 3]]) { const y = b + Math.sin(t * 3 + p) * 3; oval(x, a, y + 3, 17, 17, '#8a5a12'); dot(x, a, y, 16, '#ffd34d'); dot(x, a, y, 10, '#f0b02c'); } big(x, 'x2', 0, 13, 58 + Math.sin(t * 4) * 3, -0.07); },
    chest(x, t) { glow(x, 0, 0, 66, 'rgba(255,225,120,.75)'); for (let i = 0; i < 5; i++) { const q = (t * 0.5 + i / 5) % 1; poly(x, [[Math.sin(i * 2) * 30, -10 - q * 34 - 5], [Math.sin(i * 2) * 30 + 4, -10 - q * 34], [Math.sin(i * 2) * 30, -10 - q * 34 + 5], [Math.sin(i * 2) * 30 - 4, -10 - q * 34]], 'rgba(255,248,210,' + (1 - q) + ')'); } const g = Plus.gold(x, -36, -20, 36, 38), k = 1 + Math.sin(t * 4) * 0.03; x.scale(k, k); box(x, -36, 0, 72, 36, g, 5); x.fillStyle = g; x.beginPath(); x.moveTo(-38, -3); x.quadraticCurveTo(-36, -28, 0, -28); x.quadraticCurveTo(36, -28, 38, -3); x.closePath(); x.fill(); box(x, -38, -4, 76, 5, '#7a4d0c', 2); for (const a of [-24, 18]) box(x, a, -20, 6, 56, 'rgba(122,77,12,.55)'); box(x, -9, -7, 18, 19, '#7a4d0c', 4); dot(x, 0, 1, 3.4, '#ffe9a8'); },
  };

  // ---- la historia y las mejoras
  const mix = (a, b, u) => 'rgb(' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - u) + parseInt(b.slice(i, i + 2), 16) * u)).join(',') + ')';
  const DAY = 2.4; // segundos que tarda en pasar un día en la ventana
  const LOW = new Set(['story', 'gift', 'boss', 'club', 'shop', 'group']); // en el móvil de pie sobra altura: se bajan un poco
  const PICS = {};
  function load() { for (const n of ['futbol', 'coches', 'pistas']) if (!PICS[n]) { PICS[n] = new Image(); PICS[n].src = 'novedad-' + n + '.jpg'; } }
  // Foto del juego: llena el hueco y se va moviendo despacio, así en el móvil se ve entera.
  const photo = (name) => (x, W, H, t, dur) => {
    const im = PICS[name]; box(x, -W / 2, -H / 2, W, H, '#0b1030'); if (!im || !im.naturalWidth) return;
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * (1.05 + (calm ? 0 : t * 0.008)), w = im.naturalWidth * k, h = im.naturalHeight * k, u = calm ? 0.5 : Math.min(1, t / dur);
    x.drawImage(im, -W / 2 - (w - W) * (0.12 + 0.76 * u), -h / 2, w, h); if (im.done) return; im.done = 1; if (calm && document.fonts) setTimeout(draw, 0);
  };
  // Aspectos de la tienda para llenar las escenas de gente distinta.
  const looks = [];
  function look(i) {
    if (looks[i]) return looks[i]; const c = {}, any = (cat, n) => { const l = Shop.items(cat).filter((it) => !it.only && !it.need); return l[(n * 7 + 3) % l.length]; };
    for (const cat of ['skin', 'haircolor', 'hair', 'uniforms', 'shorts', 'shoes', 'socks', 'faces', 'hat', 'arm', 'back']) { if ((cat === 'hat' && i % 3 !== 1) || (cat === 'back' && i % 4 !== 2)) continue; const it = any(cat, i + cat.length); if (it) c[Shop.CATS[cat].slot] = cat === 'skin' ? it.value : cat === 'haircolor' ? it.accent : it.id; }
    return (looks[i] = { char: 0, team: i % Sim.TEAMS.length, name: '', animations: Sim.normalizeAnimations(), customization: Sim.normalizeCustomization(c) });
  }
  const mine = () => ({ char: app.char, team: app.team, name: '', animations: app.animations, customization: app.customization });
  let foes = null, clubCv = null;
  Object.assign(SCENES, {
    story(x, W, H, t) {
      const day = calm ? 0.25 : t / DAY, u = day % 1, sun = u < 0.5, p = (u * 2) % 1, high = Math.sin(p * Math.PI), night = sun ? Math.max(0, 0.75 - high * 1.6) : Math.min(1, 0.75 + high), n = Math.floor(day), L = -W / 2, T = -H / 2;
      box(x, L, T, W, H, mix('#d99a6c', '#3a3565', night)); for (let i = 0; i * 46 < W; i++) box(x, L + i * 46, T, 23, H, 'rgba(255,255,255,.05)'); box(x, L, 146, W, H, mix('#8a5432', '#2a2148', night)); box(x, L, 142, W, 7, mix('#fff1dc', '#57508c', night));
      // La ventana: pasan el sol y la luna, uno detrás de otro
      box(x, -276, -172, 352, 206, '#fff8ea', 12); x.save(); x.beginPath(); x.roundRect(-266, -162, 332, 186, 6); x.clip(); const g = x.createLinearGradient(0, -162, 0, 24); g.addColorStop(0, mix('#4fb4ff', '#0a1244', night)); g.addColorStop(1, mix('#ffe2b0', '#3c3f8f', night)); x.fillStyle = g; x.fillRect(-266, -162, 332, 186);
      if (night > 0.4) for (let i = 0; i < 30; i++) { x.globalAlpha = (night - 0.4) * (0.6 + 0.4 * Math.sin(t * 4 + i)); dot(x, -262 + (i * 97) % 326, -158 + (i * 41) % 110, 1.3, '#fff'); } x.globalAlpha = 1;
      const a = -300 + p * 400, b = -8 - high * 116; if (sun) { glow(x, a, b, 90, 'rgba(255,235,140,.85)'); for (let i = 0; i < 12; i++) { const r = i * TAU / 12 + t * 0.6; line(x, [[a + Math.cos(r) * 31, b + Math.sin(r) * 31], [a + Math.cos(r) * 40, b + Math.sin(r) * 40]], '#ffd34d', 4); } dot(x, a, b, 25, '#ffd34d'); dot(x, a, b, 19, '#ffe98f'); } else { glow(x, a, b, 80, 'rgba(200,215,255,.6)'); dot(x, a, b, 24, '#f3f5ff'); dot(x, a - 7, b - 6, 5, '#d3d9f2'); dot(x, a + 8, b + 5, 6.5, '#d3d9f2'); dot(x, a - 3, b + 11, 3.4, '#d3d9f2'); }
      oval(x, -190, 40, 150, 52, mix('#eef7ff', '#7883c4', night)); oval(x, 20, 44, 160, 58, mix('#ffffff', '#8b95d6', night)); for (const [h, w] of [[-220, 34], [-150, 28], [-20, 36]]) { box(x, h, -12, w, 24, mix('#b5553c', '#40305f', night)); poly(x, [[h - 5, -10], [h + w / 2, -28], [h + w + 5, -10]], '#f7fbff'); box(x, h + w / 2 - 5, -5, 10, 10, night > 0.5 ? '#ffd873' : '#7c9cc4'); }
      for (let i = 0; i < 36; i++) { const q = (t * (0.1 + (i % 4) * 0.03) + i * 0.173) % 1; dot(x, -262 + (i * 71 + Math.sin(t + i) * 8) % 326, -162 + q * 186, 1.5 + i % 3 * 0.6, 'rgba(255,255,255,.9)'); } x.restore();
      box(x, -104, -166, 8, 194, '#fff8ea'); box(x, -270, -74, 340, 8, '#fff8ea'); box(x, -286, 24, 372, 13, '#fff8ea', 5);
      // El calendario va pasando de día
      box(x, 112, -150, 66, 74, '#fff', 7); box(x, 112, -150, 66, 20, '#e23b4e', 7); for (const k of [128, 162]) dot(x, k, -150, 4, '#6d7487'); x.fillStyle = '#1b2440'; x.textAlign = 'center'; x.font = '800 ' + (42 + (calm ? 0 : Math.max(0, 8 - u * 60))) + 'px "Barlow Condensed", Arial, sans-serif'; x.fillText(24 + n, 145, -88);
      // Árbol y regalos sin abrir
      const A = Math.min(262, W / 2 - 46); box(x, A - 8, 118, 16, 28, '#6b3d1f'); for (let i = 0; i < 3; i++) poly(x, [[A - 58 + i * 12, 122 - i * 42], [A, 34 - i * 40], [A + 58 - i * 12, 122 - i * 42]], ['#1d7a47', '#238b52', '#2a9d5e'][i]); for (let i = 0; i < 11; i++) dot(x, A + Math.sin(i * 2.3) * (46 - i * 3.6), 114 - i * 13, 3.6, Math.sin(t * 4 + i * 1.7) > 0 ? ['#ffd34d', '#ff5a6b', '#5fd0ff'][i % 3] : 'rgba(0,0,0,.25)'); star(x, A, -50, 13);
      for (const [q, s, c, r] of [[A - 62, 34, '#e23b4e', '#ffd34d'], [A + 6, 28, '#2f7bff', '#fff'], [A - 24, 24, '#ffd34d', '#e23b4e']]) { box(x, q, 150 - s, s, s, c, 3); box(x, q + s / 2 - 3, 150 - s, 6, s, r); box(x, q, 150 - s * 0.62, s, 5, r); oval(x, q + s / 2 - 5, 148 - s, 6, 4, r, 0.5); oval(x, q + s / 2 + 5, 148 - s, 6, 4, r, -0.5); }
      // La silla, la persona y el ordenador
      if (night > 0) glow(x, 70, 0, 170, 'rgba(110,190,255,' + 0.55 * night + ')');
      box(x, -86, 4, 13, 96, '#26304f', 6); box(x, -84, 92, 78, 13, '#26304f', 6); box(x, -50, 104, 8, 28, '#4b587c'); line(x, [[-78, 142], [-46, 130], [-14, 142]], '#4b587c', 7); for (const k of [-78, -46, -14]) dot(x, k, 144, 5, '#161d33');
      const tap = calm ? 0 : Math.sin(t * 22) * 2.6, bob = calm ? 0 : Math.sin(t * 3) * 1.4; line(x, [[-44, 84], [18, 86], [14, 134]], '#2c55b8', 21); box(x, 5, 132, 32, 14, '#fff', 6); box(x, 5, 141, 32, 5, '#e23b4e', 2); x.save(); x.translate(0, bob);
      line(x, [[-46, 78], [-40, 32]], '#e23b4e', 38); line(x, [[-56, 24], [-34, 22]], '#b32437', 12); const Y = -14; box(x, -45, Y + 16, 15, 18, '#dba06c'); dot(x, -34, Y, 23, '#e8b07c'); oval(x, -10.6, Y + 2, 4.4, 3.6, '#e8b07c'); x.fillStyle = '#4a2c17'; x.beginPath(); x.arc(-36, Y - 3, 25, Math.PI * 0.72, Math.PI * 1.86); x.quadraticCurveTo(-34, Y - 12, -42, Y + 14); x.fill();
      oval(x, -20, Y - 3, 3.4, calm || t % 3 > 0.13 ? 4 : 0.7, '#fff'); dot(x, -18.6, Y - 3, calm || t % 3 > 0.13 ? 2 : 0.6, '#1b1320'); line(x, [[-24, Y - 11], [-15, Y - 11]], '#4a2c17', 2.4); curve(x, [-22, Y + 10], [-13, Y + 9], [-16, Y + 13], '#8c4a2c', 2.2); dot(x, -40, Y + 2, 5, '#dba06c');
      x.fillStyle = '#e23b4e'; x.beginPath(); x.moveTo(-60, Y - 14); x.quadraticCurveTo(-50, Y - 52, -74, Y - 38); x.quadraticCurveTo(-46, Y - 66, -15, Y - 16); x.fill(); line(x, [[-60, Y - 13], [-14, Y - 16]], '#fff', 9); dot(x, -75, Y - 37, 7, '#fff'); x.restore();
      box(x, 8, 72, 196, 12, '#a8683a', 4); box(x, 8, 80, 196, 4, '#7c4926'); for (const k of [22, 184]) box(x, k, 84, 10, 62, '#8c5530'); box(x, 40, 66, 44, 6, '#e9eef8', 2); line(x, [[-38, 36 + bob], [-10, 62], [44, 62 + tap]], '#c62f43', 15); dot(x, 48, 62 + tap, 7.4, '#e8b07c'); line(x, [[62, 65], [62, 62 - tap]], '#e8b07c', 9);
      box(x, 134, 54, 12, 20, '#39425e'); box(x, 116, 68, 48, 5, '#39425e', 2); poly(x, [[92, -38], [188, -48], [188, 60], [92, 52]], '#1a2138'); x.save(); x.beginPath(); x.moveTo(98, -31); x.lineTo(182, -40); x.lineTo(182, 52); x.lineTo(98, 45); x.closePath(); x.clip(); const m = n % 4; x.fillStyle = ['#ef8a3c', '#2a9d5e', '#3b2a78', '#c4221f'][m]; x.fillRect(90, -50, 100, 110);
      if (m === 0) { line(x, [[140, -50], [140, 60]], '#fff', 2.5); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.arc(140, 6, 17, 0, TAU); x.stroke(); dot(x, 140 + Math.sin(t * 3) * 26, 4 - Math.abs(Math.sin(t * 6)) * 22, 7, '#7a3410'); } else if (m === 1) { for (let k = 0; k < 5; k += 2) box(x, 98 + k * 18, -50, 18, 110, 'rgba(255,255,255,.1)'); line(x, [[140, -50], [140, 60]], '#fff', 2.5); dot(x, 140 + Math.sin(t * 3) * 30, 6 + Math.cos(t * 2.3) * 22, 6, '#fff'); } else if (m === 2) { x.save(); x.translate(140, 14); x.scale(0.72, 0.72); BITS.car(x, t); x.restore(); } else { dot(x, 140, 6, 26, '#ffd34d'); for (const k of [-9, 9]) dot(x, 140 + k, 0, 4.4, '#2a0a08'); line(x, [[126, -10], [137, -5]], '#2a0a08', 4); line(x, [[154, -10], [143, -5]], '#2a0a08', 4); line(x, [[128, 17], [152, 17]], '#2a0a08', 4); } x.restore();
      for (let i = 0; i < Math.min(3, n); i++) { box(x, 174 + i * 9, 59 - i, 11, 13, ['#fff', '#ffd34d', '#5fd0ff'][i], 3); } // una taza más cada día
    },
    gift(x, W, H, t) {
      back(x, W, H, t, '#c4323f', '#3c0713'); const o = calm ? 1 : Math.min(1, Math.max(0, (t - 0.5) / 0.45)), jig = t < 0.5 && !calm ? Math.sin(t * 50) * 3 : 0; if (o) glow(x, 0, 10, 220 * o, 'rgba(255,236,150,.9)');
      const IT = [(s) => { dot(x, 0, 0, 27, '#f0852d'); x.strokeStyle = '#5a2205'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 27, 0, TAU); x.moveTo(-27, 0); x.lineTo(27, 0); x.moveTo(0, -27); x.lineTo(0, 27); x.stroke(); }, () => { x.scale(1.15, 1.15); BITS.car(x, t); }, () => { dot(x, 0, 0, 25, '#fff'); x.fillStyle = '#1d2938'; for (let k = 0; k < 5; k++) { const r = k * TAU / 5 - 1.57; dot(x, Math.cos(r) * 19, Math.sin(r) * 19, 5, '#1d2938'); } dot(x, 0, 0, 8.4, '#1d2938'); }, () => { box(x, -7, 6, 14, 20, '#d99a1f'); box(x, -17, 24, 34, 9, '#d99a1f', 3); x.strokeStyle = '#ffd34d'; x.lineWidth = 6; x.beginPath(); x.arc(0, -12, 24, 0.1, Math.PI - 0.1); x.stroke(); x.fillStyle = '#ffd34d'; x.beginPath(); x.moveTo(-20, -30); x.lineTo(20, -30); x.quadraticCurveTo(19, 9, 0, 12); x.quadraticCurveTo(-19, 9, -20, -30); x.fill(); star(x, 0, -13, 9, '#fff6cf'); }, () => star(x, 0, 0, 30)];
      IT.forEach((f, i) => { const k = calm ? 1 : Math.min(1, Math.max(0, (t - 0.8 - i * 0.12) / 0.6)), e = 1 - Math.pow(1 - k, 3); if (!k) return; x.save(); x.translate((i - 2) * Math.min(112, W * 0.2) * e, 40 - e * (150 - Math.abs(i - 2) * 34) + Math.sin(t * 2.4 + i) * 5); x.rotate(Math.sin(t * 1.7 + i) * 0.14); x.scale(e, e); f(); x.restore(); });
      x.save(); x.translate(jig, 0); box(x, -82, 40, 164, 116, '#2f7bff', 8); box(x, -82, 40, 164, 22, 'rgba(0,0,0,.18)'); box(x, -14, 40, 28, 116, '#ffd34d'); x.save(); x.translate(o * 118, 26 - Math.sin(o * Math.PI) * 90 + o * 104); x.rotate(o * 1.9); box(x, -92, -14, 184, 32, '#4a92ff', 7); box(x, -14, -14, 28, 32, '#ffd34d'); for (const d of [-1, 1]) { oval(x, d * 24, -26, 24, 12, '#ffd34d', d * -0.45); oval(x, d * 24, -26, 12, 5, '#c98a14', d * -0.45); } dot(x, 0, -20, 9, '#e2a92f'); x.restore(); x.restore();
    },
    foot: photo('futbol'), race: photo('coches'), looks: photo('pistas'),
    boss(x, W, H, t) {
      back(x, W, H, t, '#8a1c2c', '#12040c'); if (!foes) foes = [1, 6, 3, 8, 9].map((i) => Bosses.setup(Bosses.LIST[i], Game.myInfo()).foe); const S = Math.min(1.35, H / 360);
      [[-0.36, 92, 150], [0.36, 92, 150], [-0.19, 128, 172], [0.19, 128, 172], [0, 166, 232]].forEach(([a, y, h], i) => { const f = foes[i], k = h * S / 118 / f.size, e = pop(t, 0.1 + i * 0.22); if (e <= 0) return; oval(x, a * W, y * S + 1, h * S * 0.27, 9 * S, 'rgba(0,0,0,.5)'); x.save(); x.translate(a * W, y * S - Math.abs(Math.sin(t * 2.2 + i)) * 4); x.scale((a > 0 ? -k : k) * e, k * e); x.translate(0, -Sim.FLOOR); R.drawPlayer(x, { x: 0, y: Sim.FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 }, f, t + i, { noTag: true, noShadow: true, apose: true }); x.restore(); });
    },
    career(x, W, H, t) {
      back(x, W, H, t, '#2a7de0', '#0a1a4a'); const w = Math.min(124, W * 0.2), base = 172 * Math.min(1.25, H / 360), men = [null, 1, 6, 9, Career.RIVALS.length - 1];
      men.forEach((r, i) => { const k = calm ? 1 : Math.min(1, Math.max(0, (t - i * 0.25) / 0.4)), a = (i - 2) * w, top = base - 18 - i * 34 * k; const v = r == null ? null : Career.RIVALS[r], info = v ? { char: v.char, team: v.team, name: '', animations: Sim.normalizeAnimations(), customization: Sim.normalizeCustomization(v.look) } : mine(); box(x, a - w / 2, top, w + 1, H, ['#ffb52e', '#f39a24', '#e07f1c', '#c96716', '#ffd34d'][i]); box(x, a - w / 2, top, w + 1, 9, 'rgba(255,255,255,.45)'); x.fillStyle = 'rgba(40,16,0,.55)'; x.textAlign = 'center'; x.font = 'italic 800 34px "Barlow Condensed", Arial, sans-serif'; if (base - top > 40) x.fillText(i + 1, a, top + 44); R.drawFigure(x, a, top + 2, w * 0.98, i ? 0.2 : 0.35, info, t + i, { flip: i > 0, joy: i === 4 }); });
      const y = base - 18 - 4 * 34 - w * 1.24 + Math.sin(t * 3) * 4; glow(x, 2 * w, y, 60, 'rgba(255,240,170,.9)'); star(x, 2 * w, y, 17);
    },
    club(x, W, H, t) {
      if (!clubCv) { clubCv = document.createElement('canvas'); clubCv.width = 1200; clubCv.height = 430; } const lv = calm ? 4 : Math.min(4, Math.floor(t * 1.5)), build = {}; for (const k in Club.BUILD) build[k] = lv;
      ClubArt.ground(clubCv, { name: 'HOOPSTARS', c1: '#e23b4e', c2: '#ffffff', fans: 300 * Math.pow(6, lv), build }, t); box(x, -W / 2, -H / 2, W, H / 2 + 20, '#0b1c4e'); box(x, -W / 2, 20, W, H / 2, '#2d7a45'); const k = Math.max(W / 1200, 0.72), h = 430 * k; x.drawImage(clubCv, -600 * k, -h / 2 - 8, 1200 * k, h);
    },
    group(x, W, H, t) {
      back(x, W, H, t, '#1aa36b', '#052a24'); const S = Math.min(1.5, H / 360), cols = 8, gap = Math.min(76, W / 8.2);
      for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, e = pop(t, 0.05 + i * 0.03, 0.35); if (e <= 0) continue; const y = (-36 + r * 66) * S, h = (76 + r * 13) * Math.min(1.15, S) * e; R.drawFigure(x, (c - 3.5) * gap + (r % 2 ? gap * 0.24 : -gap * 0.24), y - (calm ? 0 : Math.abs(Math.sin(t * 4 + c * 0.7 + r)) * 9), h, 0.2, i === 27 ? mine() : look(i), t + i, { flip: c > 3, joy: (i * 5) % 3 === 0 }); }
    },
    shop(x, W, H, t) {
      back(x, W, H, t, '#e0559a', '#3a0b3f'); const S = Math.min(1.3, H / 360), n = 4, gap = W / 4.3;
      for (let i = 0; i < n; i++) { const a = (i - 1.5) * gap, turn = calm ? 0 : Math.floor((t + i * 0.3) / 1.2), e = calm ? 1 : pop((t + i * 0.3) % 1.2, 0, 0.3), y = 128 * S; oval(x, a, y + 12, gap * 0.45, 15, '#7a1456'); oval(x, a, y + 5, gap * 0.45, 15, '#ffd34d'); oval(x, a, y + 4, gap * 0.37, 10.5, '#fff3c4'); R.drawFigure(x, a, y + 5, Math.min(gap * 1.32, 205 * S) * Math.max(0.6, e), Math.sin(t * 1.1 + i) * 0.45, look([33, 38, 46, 51][i] + turn * 5), t + i, { flip: i > 1 }); }
    },
  });

  // ---------------------------------------------- pantallas (`s`: segundos que dura cada una)
  const NEW = 1; // las que llevan la etiqueta «Ahora el juego incluye»
  const SLIDES = [
    { scene: 'story', s: 9.6, sfx: 'open', title: 'Estas navidades…', text: 'Mientras todos comíais y abríais regalos, una persona ha estado trabajando en mejorar el juego.' },
    { scene: 'gift', s: 3.4, sfx: 'level', title: 'Gracias a eso…', text: 'Ahora el juego incluye todo esto:' },
    { scene: 'foot', s: 4.8, inc: NEW, sfx: 'goal_horn', title: 'Fútbol mejorado', text: 'Súper tiros con curva, porteros que puedes mover y partidos por equipos con tu grupo: hasta 16 contra 16.' },
    { scene: 'race', s: 4.2, inc: NEW, sfx: 'super_release', title: 'Carreras de coches', text: 'Tres circuitos, nitro, lluvia y hasta 32 coches en la misma carrera.' },
    { scene: 'boss', s: 4.2, inc: NEW, sfx: 'slam', title: 'Jefes finales', text: 'Diez jefes, cada uno con sus trucos. Si los ganas, te llevas un objeto exclusivo.' },
    { scene: 'career', s: 4.2, inc: NEW, sfx: 'swish', title: 'Modo Carrera', text: 'Empieza en la Liga de Barrio y sube, rival a rival, hasta los Galácticos.' },
    { scene: 'club', s: 4.4, inc: NEW, sfx: 'whistle', title: 'Mi Club', text: 'Funda tu equipo, ficha jugadores y haz crecer tu estadio.' },
    { scene: 'group', s: 4.2, inc: NEW, sfx: 'win', title: 'Juega con tus amigos', text: 'Grupos de hasta 32 personas, con torneos, chat e invitaciones.' },
    { scene: 'shop', s: 4.4, inc: NEW, sfx: 'coin', title: 'Una tienda nueva', text: 'Peinados, ropa, alas, mascotas, balones, títulos y coches para que nadie vaya como tú.' },
    { scene: 'looks', s: 4.2, inc: NEW, sfx: 'swish', title: 'Más bonito que nunca', text: 'Pistas, público, mates, sonidos y efectos nuevos en cada partido.' },
    { icons: [['flame', 'Modos locos', '#ff5a3c'], ['palette', 'Crea tus pistas', '#2f8bff'], ['shield', 'Liga de Copias', '#c9803a'], ['trophy', 'Hoop Pass y retos', '#16a65a'], ['hat', 'Tutorial', '#8c46e0'], ['globe', 'En español y en inglés', '#0fa3b1']], s: 4.6, inc: NEW, sfx: 'level', title: 'Y mucho más', text: '' },
    { scene: 'card', s: 4.4, sfx: 'super_charge', title: 'Hoop Pass Plus', text: 'Y pronto, el pase dorado: más de 100 objetos exclusivos, altura extra y puntos de más para tu jugador.' },
    { scene: 'cast', s: 4.6, sfx: 'super_release', title: 'Personajes exclusivos', text: 'Y ropa, balones y mates que no se podrán conseguir de otra forma.', names: true },
    { bits: [['meteor', 'Mate Meteorito'], ['pet', 'Cría de dragón'], ['car', 'Coche de oro macizo'], ['aura', 'Entrada con aura dorada'], ['double', 'Doble de monedas y XP'], ['chest', 'Un cofre dorado al día']], s: 4.8, sfx: 'slam', title: 'Y todo esto también', text: '' },
    { scene: 'end', sfx: 'win', title: '¿Cómo quieres conseguirlo?', end: true, text: 'El Hoop Pass Plus todavía está cerrado. ¿Lo abrimos con <b>gemas</b>, <b>jugando mucho</b> o de otra forma? Tú decides.' },
  ];
  let at = -1, born = 0, before = null, timer = 0, locked = false; // `locked`: la primera vez, sin saltar ni pasar
  const now = () => performance.now() / 1000, last = () => at === SLIDES.length - 1;
  const seen = () => { try { return !!localStorage.getItem(SEEN); } catch (e) { return true; } }; // sin memoria saldría siempre: mejor no enseñarlo
  const el = () => $('#plusAd');

  const remember = () => { try { localStorage.setItem(SEEN, '1'); } catch (e) { /* sin memoria en el navegador */ } };
  function paint() {
    const s = SLIDES[at]; born = now(); clearTimeout(timer); if (last()) { locked = false; remember(); }
    const figs = s.bits ? s.bits.map((b, i) => '<figure style="--i:' + i + '"><canvas data-bit="' + b[0] + '" aria-hidden="true"></canvas><figcaption>' + b[1] + '</figcaption></figure>') : s.icons ? s.icons.map((b, i) => '<figure class="pa-ico" style="--i:' + i + ';--c:' + b[2] + '">' + Icons.svg(b[0]) + '<figcaption>' + b[1] + '</figcaption></figure>') : null;
    el().innerHTML = '<div class="pa-card pa-' + (s.scene || 'bits') + '">' + (locked ? '' : '<button type="button" class="pa-skip" data-act="pa-close">Cerrar ✕</button>') + (s.inc ? '<span class="pa-inc">Ahora el juego incluye</span>' : '') +
      (figs ? '<div class="pa-grid">' + figs.join('') + '</div>' : '<div class="pa-stage"><canvas data-scene="' + s.scene + '" aria-hidden="true"></canvas>' + (s.names ? '<ul class="pa-names">' + CAST.map((c) => '<li style="--c:' + c.color + '">' + c.name + '</li>').join('') + '</ul>' : '') + '</div>') +
      '<div class="pa-body"><div aria-live="polite"><h2 id="paTitle">' + s.title + '</h2>' + (s.text ? '<p>' + s.text + '</p>' : '') + '</div>' +
      (s.end ? '<div class="pa-ways"><button type="button" class="pa-go" data-act="pa-way" data-pick="gems">Con gemas</button><button type="button" class="pa-go" data-act="pa-way" data-pick="play">Jugando mucho</button><button type="button" class="pa-other" data-act="pa-way">Tengo otra idea</button></div><small>Todavía no está disponible y las recompensas pueden cambiar.</small>' : '') +
      '<div class="pa-dots" aria-label="' + (at + 1) + ' / ' + SLIDES.length + '">' + SLIDES.map((q, i) => '<i class="' + (i < at ? 'done' : i === at ? 'on' : '') + '"' + (i === at ? ' style="--s:' + (q.s || 0) + 's"' : '') + '></i>').join('') + '</div>' +
      (locked ? '' : '<nav class="pa-nav">' + (at ? '<button type="button" class="pa-prev" data-act="pa-prev" aria-label="Atrás">‹</button>' : '<span></span>') + (last() ? '<button type="button" class="pa-next" data-act="pa-close">¡A jugar!</button>' : '<button type="button" class="pa-next" data-act="pa-next">Siguiente ›</button>') + '</nav>') + '</div></div>';
    R.sfx(s.sfx); (el().querySelector('.pa-go, .pa-next') || el()).focus({ preventScroll: true });
    if (s.s && (locked || !calm)) timer = setTimeout(() => { if (at >= 0) go(1); }, s.s * 1000);
    draw(); if (calm && document.fonts) document.fonts.ready.then(() => { if (at >= 0) draw(); });
  }
  function draw() {
    if (at < 0) return; const t = calm ? 4 : now() - born, sc = SLIDES[at].scene;
    el().querySelectorAll('canvas').forEach((cv) => {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const x = cv.getContext('2d'), bit = cv.dataset.bit, k = bit ? Math.min(w / 120, h / 96) : Math.min(w / (sc === 'cast' || sc === 'end' ? 500 : sc === 'story' && h > w ? 520 : 580), h / 360); x.setTransform(d * k, 0, 0, d * k, W / 2, H / 2); x.clearRect(-w / k, -h / k, 2 * w / k, 2 * h / k); x.save(); if (bit) BITS[bit](x, calm ? 1.2 : now()); else { const low = LOW.has(sc) ? Math.max(0, h / k - 400) * 0.24 : 0; x.translate(0, low); SCENES[sc](x, w / k, h / k + low * 2, t, SLIDES[at].s || 5); } x.restore();
      if (sc === 'cast') { const P = places(w / k, h / k); document.querySelectorAll('.pa-names li').forEach((li, i) => { li.style.left = w / 2 + P[i].a * k + 'px'; li.style.top = h / 2 + (P[i].y + 14) * k + 'px'; }); }
    });
  }
  const loop = () => { if (at < 0) return; draw(); if (!calm) requestAnimationFrame(loop); };
  const go = (d) => { at = Math.max(0, Math.min(SLIDES.length - 1, at + d)); paint(); };
  function open(first) { // `first`: sale solo por primera vez; desde el botón se puede cerrar y pasar
    if (at >= 0) return; Game.hidePanel(); load(); locked = first === true; if (!locked) remember();
    before = document.activeElement; const d = document.createElement('div'); d.id = 'plusAd'; d.tabIndex = -1; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'paTitle'); document.body.appendChild(d);
    app.introOpen = true; at = 0; paint(); requestAnimationFrame(loop); // `introOpen` para el dibujo de la portada mientras tanto
  }
  function close() { if (at < 0) return; at = -1; clearTimeout(timer); app.introOpen = false; el().remove(); if (before && before.isConnected) before.focus({ preventScroll: true }); }
  Object.assign(Game.acts, { 'plus-ad': () => open(), 'pa-close': close, 'pa-next': () => go(1), 'pa-prev': () => go(-1), 'pa-way': (b) => { close(); Plus.open(b); } });
  document.addEventListener('keydown', (e) => {
    if (at < 0) return;
    if (locked) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && !last()) go(1); else if (e.key === 'ArrowLeft' && at) go(-1);
    else if (e.key === 'Tab') { const l = [...el().querySelectorAll('button')], i = l.indexOf(document.activeElement); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);

  // Sale sola una vez: dos segundos tranquilos en la portada, sin nada abierto, sin partida y sin venir de una invitación.
  const q = new URLSearchParams(location.search), free = () => app.screen === 'menu' && !app.introOpen && !app.invited && !app.looking && !(app.party && app.party.members.length > 1) && (app.menuPage || 'play') === 'play' && $('#modal').classList.contains('hidden') && !document.hidden && !Game.isNew(); // quien acaba de llegar primero juega un partido: no sabe qué es «nuevo»
  if (!seen() && (!q.has('e2e') || q.has('anuncio'))) {
    let calmFor = 0; const id = setInterval(() => { calmFor = free() ? calmFor + 0.2 : 0; if (at >= 0 || seen()) clearInterval(id); else if (calmFor >= WAIT) { clearInterval(id); open(true); } }, 200);
  }
  // Si alguien entra en tu grupo o empieza un partido con el anuncio abierto, se quita solo.
  setInterval(() => { if (at >= 0 && app.screen !== 'menu') close(); }, 300);
  window.PlusAd = { open, close, SLIDES, CAST };
})();
