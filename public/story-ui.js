/* Escenas del Modo Carrera: cine dibujado en directo con los jugadores y las pistas del juego, planos, diálogos y decisiones.
   Story.play(id, { got, choose, done }) la pone a pantalla completa. */
(function () {
  'use strict';
  const { app, R } = Game, TAU = Math.PI * 2, W = 960, H = 680, FLOOR = Sim.FLOOR || 470, { min, max, sin, cos, abs, round } = Math, T = (s) => I18n.t(s);
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => max(a, min(b, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const box = (x, a, b, w, h, c, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r || 0); x.fill(); }, oval = (x, a, b, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, TAU); x.fill(); };
  const line = (x, l, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }, poly = (x, l, c) => { x.fillStyle = c; x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); };
  const fade = (x, y0, y1, l) => { const g = x.createLinearGradient(0, y0, 0, y1); l.forEach((c, i) => g.addColorStop(i / (l.length - 1), c)); return g; };

  // ------------------------------------------------ quién es quién
  const OWN = {
    mela: { name: 'Mela', color: '#ffb52e', team: 1, char: 1, look: { skin: '#c68642', hair: '#e8e6f0', hairStyle: 'bun', face: 'clean' } },
    kross: { name: 'Kross', color: '#ff4f5e', team: 0, char: 5, size: 1.04, look: { skin: '#f3d3b4', hair: '#2a2d3a', hairStyle: 'side', face: 'shades', jersey: 'suit', accent: '#1b2140', identity: { c1: '#1b2140', c2: '#d81e3a', name: 'Titán', number: 0 } } },
  };
  const RIVAL = { nico: 0, lola: 1, torre: 4, rayo: 5, tapon: 6, pantera: 7, hielo: 8, rey: 9, zorp: 10, coloso: 12, lava: 11, nova: 14, iria: 15, t1: 16, t2: 17 };
  const COLOR = { iria: '#ff7a4d', nova: '#c9a2ff', zorp: '#7be06a', hielo: '#8fe3ff', rayo: '#ffe14d', pantera: '#ff8ad0', torre: '#ff9d5a', rey: '#ffd34d', lava: '#ff8a4d', lola: '#5ddfc2' };

  const rivalInfo = (r) => ({ name: r.name, char: r.char, team: r.team, size: r.size, tagline: r.tagline, customization: Sim.normalizeCustomization(r.look), animations: Sim.normalizeAnimations() });
  const cache = {};
  function person(id) {
    if (id === 'me') return { name: app.name, color: '#5dd6ff', info: Game.myInfo() }; if (cache[id]) return cache[id]; const o = OWN[id], r = o || Career.RIVALS[RIVAL[id]];
    return (cache[id] = { name: r.name, color: r.color || COLOR[id] || '#9fc6ff', info: rivalInfo(r) });
  }

  // ------------------------------------------------ sitios: se pintan una vez, con las pistas de verdad del juego
  const VENUE = { jaula: 'street', jaula2: 'street', costa: 'beach', noche: 'beach', neon: 'rooftop', hielo: 'arena', capital: 'arena', isla: 'volcano', orbita: 'space' }, sets = {};
  function office(x) {
    x.fillStyle = fade(x, 0, 470, ['#2b1a2c', '#4a2a3c']); x.fillRect(0, 0, W, 470); x.fillStyle = fade(x, 70, 340, ['#0d1b4a', '#3a3f8f', '#ff9a6a']); x.fillRect(250, 70, 470, 270); for (let i = 0; i < 17; i++) { const h = 60 + (i * 53) % 130; box(x, 250 + i * 28, 340 - h, 26, h, i % 2 ? '#16204a' : '#1d2a5c'); for (let k = 0; k < h / 16 - 1; k++) for (let q = 0; q < 3; q++) if ((i * 7 + k * 5 + q * 3) % 4) { x.fillStyle = '#ffd98a'; x.fillRect(254 + i * 28 + q * 7, 346 - h + k * 16, 4, 7); } }
    x.strokeStyle = '#1c0f1e'; x.lineWidth = 12; x.strokeRect(250, 70, 470, 270); line(x, [[407, 70], [407, 340]], '#1c0f1e', 7); line(x, [[563, 70], [563, 340]], '#1c0f1e', 7); box(x, 60, 90, 130, 170, '#1c0f1e', 4); box(x, 68, 98, 114, 154, '#c81e3a', 2); x.fillStyle = '#fff'; x.font = 'italic 800 112px "Barlow Condensed",Arial'; x.textAlign = 'center'; x.fillText('T', 125, 215);
    for (let r = 0; r < 3; r++) { box(x, 772, 150 + r * 74, 160, 8, '#1c0f1e'); for (let i = 0; i < 3; i++) { const a = 798 + i * 48, b = 150 + r * 74; box(x, a - 11, b - 8, 22, 8, '#6b3f22'); poly(x, [[a - 14, b - 44], [a + 14, b - 44], [a + 5, b - 18], [a + 5, b - 8], [a - 5, b - 8], [a - 5, b - 18]], '#ffd34d'); } }
    x.fillStyle = fade(x, 400, H, ['#5a1f33', '#2f0f1f']); x.fillRect(0, 400, W, H - 400); oval(x, 480, 482, 420, 46, 'rgba(255,190,120,.12)'); poly(x, [[480, 0], [500, 0], [660, 420], [320, 420]], 'rgba(255,220,160,.1)');
  }
  function backdrop(id) {
    if (sets[id]) return sets[id]; const c = document.createElement('canvas'), k = 2; c.width = W * k; c.height = H * k; const x = c.getContext('2d'); x.scale(k, k);
    if (id === 'despacho') office(x); else {
      const v = VENUE[id], q = { X0: 0, X1: W, Y0: 0, Y1: H }; Courts.back(x, 3, v, q); Courts.wall(x, 3, v, q); Courts.floor(x, 3, v, q, '', []); x.save(); R.drawHoopBack(x, 0); R.drawHoopBack(x, 1); R.drawHoopFront(x, 0, 0); R.drawHoopFront(x, 1, 0); x.restore();
      const tint = (m, a) => { x.globalCompositeOperation = m; x.fillStyle = Array.isArray(a) ? fade(x, 0, H, a) : a; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; };
      if (id === 'jaula') { tint('multiply', ['#ffb58a', '#d9a0a8', '#b79aa8']); for (let i = 0; i < 9; i++) { const a = 60 + i * 104; x.strokeStyle = 'rgba(40,20,30,.5)'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(a, 492 + (i % 3) * 14); let b = a, y = 492 + (i % 3) * 14; for (let j = 0; j < 5; j++) { b += 9 + (i * j) % 9; y += ((i + j) % 2 ? 7 : -5); x.lineTo(b, y); } x.stroke(); } }
      if (id === 'jaula2') { tint('soft-light', ['#ffe08a', '#ffc27a', '#ffe9b0']); for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = i * 39, b = 150 + r * 46 + abs(sin(i * 0.42 + r)) * 22; poly(x, [[a, b], [a + 22, b + 2], [a + 11, b + 24]], ['#ff4f5e', '#ffd34d', '#2fb8ff', '#3ccf7a'][(i + r) % 4]); } }
      if (id === 'noche') { tint('multiply', ['#2a3a8a', '#4a4a9c', '#7a5a8a']); for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect((i * 167) % W, (i * 71) % 210, 1.6, 1.6); } oval(x, 770, 82, 30, 30, '#fff3cf'); oval(x, 758, 76, 27, 27, '#25306e'); }
      if (id === 'hielo') { tint('color', 'rgba(120,200,255,.6)'); tint('soft-light', ['#ffffff', '#cfefff']); x.fillStyle = 'rgba(235,249,255,.55)'; x.fillRect(0, FLOOR - 26, W, H - FLOOR + 26); for (let i = 0; i < 42; i++) { const a = i * 24, l = 14 + (i * 37) % 34; poly(x, [[a, 0], [a + 15, 0], [a + 7, l * 1.7]], 'rgba(225,246,255,.9)'); } }
      if (id === 'capital') { tint('soft-light', ['#ff5a6a', '#ffcf8a']); for (const a of [110, 480, 850]) { box(x, a - 74, 84, 148, 74, '#14081c', 6); box(x, a - 69, 89, 138, 64, '#c81e3a', 4); x.fillStyle = '#fff'; x.font = 'italic 800 46px "Barlow Condensed",Arial'; x.textAlign = 'center'; x.fillText('TITÁN', a, 138); } }
    }
    return (sets[id] = c);
  }

  // ------------------------------------------------ dibujo de un fotograma
  let S = null; const now = () => performance.now() / 1000, el = (s) => S.root.querySelector(s);
  function actorsAt(t) { // posiciones: quien entra camina hasta su sitio
    const L = S.line, u = t - S.born; for (const a of Object.values(S.cast)) { if (a.to != null) { const k = calm ? 1 : clamp(u / a.dur, 0, 1); a.x = a.x0 + (a.to - a.x0) * k; a.vx = k < 1 ? Math.sign(a.to - a.x0) * 190 : 0; if (k >= 1) { a.to = null; a.vx = 0; } } }
    return L;
  }
  function draw() {
    if (!S) return; const cv = el('canvas'), w = cv.clientWidth, h = cv.clientHeight, dpr = min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== round(w * dpr) || cv.height !== round(h * dpr)) { cv.width = round(w * dpr); cv.height = round(h * dpr); }
    const x = cv.getContext('2d'), t = now(), L = actorsAt(t), u = t - S.born, tall = h > w * 0.95, base = max(h / 520, w / W); let z, fx, fy;
    const who = L && L.who && S.cast[L.who];
    if (who) { z = base * ([1.62, 1.42, 1.8][S.n % 3]) * (tall ? 0.86 : 1) * (calm ? 1 : 1 + ease(u / 9) * 0.07); const s = S.listener(L.who); fx = who.x + (s ? clamp(s.x - who.x, -90, 90) * 0.42 : 0); fy = FLOOR - 62 * (person(L.who).info.size || 1); } else { z = base * (1.04 + (calm ? 0 : ease(u / 8) * 0.12)); const m = Object.values(S.cast).filter((a) => a.x > 0 && a.x < W); fx = (m.length ? m.reduce((q, a) => q + a.x, 0) / m.length : W / 2) + (calm ? 0 : (S.n % 2 ? 1 : -1) * (40 - ease(u / 8) * 80)); if (L && L.fx === 'dozer') fx = 720; fy = FLOOR - 60; }
    const vw = w / z, vh = h / z, drop = tall ? 0.62 : who ? 0.43 : 0.52; fx = clamp(fx, vw / 2, W - vw / 2); let top = clamp(fy - vh * drop, 0, H - vh); if (vw >= W) fx = W / 2;
    const quake = L && L.fx === 'shake' && !calm && u < 1 ? (1 - u) * 7 : 0; x.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - fx * z) + sin(t * 61) * quake, dpr * -top * z + cos(t * 53) * quake); x.drawImage(backdrop(S.place), 0, 0, W, H);
    if (S.place === 'noche') fire(x, 490, t); if (L && L.fx === 'dozer') S.dozer = S.dozer || t; if (S.dozer) digger(x, 860 + (calm ? 0 : (1 - ease((t - S.dozer) / 1.6)) * 260), t);
    const order = Object.entries(S.cast).sort((a, b) => (a[0] === (L && L.who)) - (b[0] === (L && L.who)));
    for (const [id, a] of order) {
      const p = person(id), talk = L && L.who === id && !S.typed, joy = (L && L.joy && L.joy.includes(id)), to = S.listener(id), face = a.vx ? Math.sign(a.vx) : to ? (to.x >= a.x ? 1 : -1) : a.f; a.f = face;
      const y = FLOOR - (joy && !calm ? abs(sin(t * 6 + a.x)) * 16 : 0) - (talk && !calm ? abs(sin(t * 10)) * 1.6 : 0);
      R.drawPlayer(x, { x: a.x, y, vx: a.vx || 0, vy: 0, f: face, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0, gr: 1 }, p.info, t + a.x, { noTag: true, apose: !a.vx && !joy, mood: joy ? 'joy' : '' });
    }
    if (S.place === 'despacho') { box(x, 560, FLOOR - 40, 190, 10, '#7a4526', 3); box(x, 570, FLOOR - 30, 170, 42, '#5a2f1a', 2); box(x, 690, FLOOR - 58, 26, 18, '#ffd98a', 3); line(x, [[703, FLOOR - 40], [703, FLOOR - 32]], '#1c0f1e', 3); }
    // efectos por encima, ya en píxeles de pantalla
    x.setTransform(dpr, 0, 0, dpr, 0, 0); const f = L && L.fx; if (S.place === 'hielo') flakes(x, w, h, t, '#ffffff', 46); if (S.place === 'isla') flakes(x, w, h, -t, '#ffb060', 34); 
    if (f === 'confetti') paper(x, w, h, t); if (f === 'stars') flakes(x, w, h, t * 0.5, '#fff6c9', 70);
    if (f === 'beam') { const k = calm ? 1 : ease(u / 1.2), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(225,250,255,' + 0.95 * k + ')'); g.addColorStop(1, 'rgba(140,220,255,' + 0.12 * k + ')'); x.globalCompositeOperation = 'lighter'; poly(x, [[w * 0.42, 0], [w * 0.58, 0], [w * 0.8, h], [w * 0.2, h]], g); x.globalCompositeOperation = 'source-over'; }
    if (f === 'past') { x.globalCompositeOperation = 'color'; x.fillStyle = 'rgba(190,140,80,.92)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(50,28,8,.2)'; x.fillRect(0, 0, w, h); if (!calm) { const n = Math.floor(t * 12); for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(255,240,210,.35)'; x.fillRect((n * 97 + i * 331) % w, 0, 1.2, h); } } }
    if (f === 'paper') { const k = calm ? 1 : ease(u / 0.6), q = min(w * 0.4, h * 0.46), letter = S.id === 'sobre', a = w * (tall ? 0.5 : 0.78), b = h * (tall ? 0.34 : 0.36); x.save(); x.translate(a, b + (1 - k) * h); x.rotate(-0.09 + (1 - k) * 0.6); if (letter) { const e = q * 0.5, u2 = q * 0.31; x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(-e + 9, -u2 + 12, e * 2, u2 * 2); for (const [d, c] of [[-0.24, '#4fae74'], [0.05, '#63c489'], [0.3, '#4fae74']]) { x.save(); x.translate(d * e, -u2 * 0.75); x.rotate(d * 0.3); x.fillStyle = c; x.fillRect(-e * 0.45, -u2 * 0.62, e * 0.9, u2); x.restore(); } x.fillStyle = '#efdcb0'; x.fillRect(-e, -u2, e * 2, u2 * 2); poly(x, [[-e, -u2], [e, -u2], [0, u2 * 0.35]], '#dcc48e'); oval(x, 0, u2 * 0.25, q * 0.085, q * 0.085, '#c81e3a'); x.fillStyle = '#fff'; x.font = 'italic 800 ' + q * 0.12 + 'px "Barlow Condensed",Arial'; x.textAlign = 'center'; x.fillText('T', 0, u2 * 0.25 + q * 0.043); x.restore(); } else { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(-q * 0.36 + 9, -q / 2 + 12, q * 0.72, q); x.fillStyle = '#fbefcf'; x.fillRect(-q * 0.36, -q / 2, q * 0.72, q); x.fillStyle = '#c81e3a'; x.font = 'italic 800 ' + q * 0.13 + 'px "Barlow Condensed",Arial'; x.textAlign = 'center'; x.fillText('TITÁN', 0, -q * 0.34); x.fillStyle = 'rgba(80,60,40,.5)'; for (let i = 0; i < 6; i++) x.fillRect(-q * 0.28, -q * 0.24 + i * q * 0.08, q * (i % 3 === 2 ? 0.36 : 0.56), q * 0.02); x.strokeStyle = '#1b3fa8'; x.lineWidth = q * 0.016; x.beginPath(); x.moveTo(-q * 0.2, q * 0.36); x.bezierCurveTo(-q * 0.1, q * 0.2, -q * 0.04, q * 0.46, q * 0.04, q * 0.32); x.bezierCurveTo(q * 0.1, q * 0.24, q * 0.12, q * 0.42, q * 0.24, q * 0.3); x.stroke(); x.restore(); } }
    const v = x.createRadialGradient(w / 2, h / 2, min(w, h) * 0.45, w / 2, h / 2, max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,20,0)'); v.addColorStop(1, 'rgba(0,0,20,.5)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
    if (!calm && S.cut && t - S.cut < 0.22) { x.fillStyle = 'rgba(4,6,26,' + (1 - (t - S.cut) / 0.22) * 0.85 + ')'; x.fillRect(0, 0, w, h); }
    type(t);
  }
  function fire(x, a, t) { const g = x.createRadialGradient(a, FLOOR - 20, 4, a, FLOOR - 20, 150); g.addColorStop(0, 'rgba(255,170,70,.42)'); g.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = g; x.fillRect(a - 200, FLOOR - 220, 400, 290); line(x, [[a - 24, FLOOR + 6], [a + 22, FLOOR - 5]], '#5a3218', 8); line(x, [[a - 22, FLOOR - 5], [a + 24, FLOOR + 6]], '#6b3f22', 8); for (const [s, c] of [[1, '#ff6a1f'], [0.62, '#ffb52e'], [0.32, '#fff0b0']]) { const q = calm ? 0 : sin(t * 11 + s * 5) * 5; poly(x, [[a - 21 * s, FLOOR], [a - 13 * s + q, FLOOR - 30 * s], [a - 3 * s, FLOOR - 20 * s], [a + q, FLOOR - 58 * s], [a + 9 * s, FLOOR - 24 * s], [a + 16 * s - q, FLOOR - 36 * s], [a + 21 * s, FLOOR]], c); } }
  function digger(x, a, t) { const b = FLOOR - 8, r = calm ? 0 : sin(t * 22) * 0.9; x.save(); x.translate(a, b + r); box(x, -58, -26, 122, 27, '#2a2d3a', 13); for (let i = 0; i < 5; i++) oval(x, -45 + i * 24, -12, 9, 9, '#6b7289'); box(x, -44, -76, 96, 52, '#ffc32b', 5); box(x, -10, -122, 58, 50, '#ffc32b', 5); box(x, -2, -114, 30, 32, '#9fd8f5', 3); box(x, -44, -46, 96, 7, '#1f2438'); line(x, [[-34, -66], [-92, -128], [-134, -70]], '#e0a010', 13); poly(x, [[-150, -76], [-118, -70], [-122, -40], [-152, -32], [-160, -50]], '#4a5068'); for (let i = 0; i < 3; i++) poly(x, [[-158 + i * 12, -38], [-150 + i * 12, -36], [-157 + i * 12, -24]], '#cfd6e6'); x.restore(); }
  function flakes(x, w, h, t, c, n) { if (calm) t = 1; x.fillStyle = c; for (let i = 0; i < n; i++) { const u = ((t * (0.05 + (i % 7) * 0.012) + i * 0.137) % 1 + 1) % 1; x.globalAlpha = 0.4 + (i % 3) * 0.2; x.beginPath(); x.arc((((i * 0.618) % 1) * w + sin(t * 1.3 + i) * 18 + w) % w, u * h, 1.4 + (i % 4), 0, TAU); x.fill(); } x.globalAlpha = 1; }
  function paper(x, w, h, t) { if (calm) t = 1; for (let i = 0; i < 80; i++) { const u = (t * (0.14 + (i % 5) * 0.03) + i * 0.1618) % 1; x.save(); x.translate(((i * 0.618) % 1) * w + sin(t * 2 + i) * 16, u * (h + 40) - 20); x.rotate(t * 3 + i); x.fillStyle = ['#ffd34d', '#ff4f8b', '#5dd6ff', '#ffffff', '#3ccf7a'][i % 5]; x.fillRect(-5, -4 * abs(cos(t * 4 + i)), 10, 8 * abs(cos(t * 4 + i)) + 1); x.restore(); } }

  // ------------------------------------------------ diálogos
  function type(t) { if (S.typed || !S.line || S.line.ask) return; const n = calm ? 1e4 : Math.floor((t - S.born) * 46), s = S.full; if (n !== S.shown) { S.shown = n; const p = el('.st-text'); p.firstChild.textContent = s.slice(0, n); p.lastChild.textContent = s.slice(n); } if (n >= s.length) finish(); }
  function finish() { if (S.typed) return; S.typed = true; const p = el('.st-text'); p.firstChild.textContent = S.full; p.lastChild.textContent = ''; el('.st-next').classList.add('on'); if (!calm && !S.held) S.auto = setTimeout(next, 1500 + S.full.length * 34); }
  const speaker = () => { for (let i = S.i; i >= 0; i--) if (S.list[i].who) return S.list[i].who; return ''; };
  function show(cut) {
    clearTimeout(S.auto); const L = S.list[S.i]; if (!L) return end(); const before = S.line; S.line = L; S.born = now(); S.shown = -1; S.typed = false; S.n++; if (cut !== false && (!before || before.who !== L.who || L.place)) S.cut = S.born;
    if (L.place) { S.place = L.place; } if (L.cast) S.cast = cast(L.cast); for (const [id, to] of Object.entries(L.walk || {})) { const a = S.cast[id] || (S.cast[id] = { x: L.from != null ? L.from : to < 420 ? -60 : W + 60, f: 1 }); a.x0 = a.x; a.to = to; a.dur = 1.5; if (calm) a.x = to; }
    for (const id of L.out || []) { const a = S.cast[id]; if (a) { a.x0 = a.x; a.to = -80; a.dur = 3.2; } }
    const box2 = el('.st-box'), who = L.ask ? null : L.who ? person(L.who) : null; box2.classList.toggle('told', !L.who && !L.ask); box2.classList.toggle('asks', !!L.ask); box2.style.setProperty('--who', who ? who.color : '#ffd34d'); const nm = el('.st-who'); nm.textContent = who ? (L.who === 'me' ? who.name : T(who.name)) : ''; nm.classList.toggle('hidden', !who); el('.st-next').classList.remove('on'); el('.st-ask').innerHTML = '';
    if (L.ask) return ask(L); S.full = T(L.text); el('.st-text').firstChild.textContent = ''; el('.st-text').lastChild.textContent = S.full; el('.st-live').textContent = (who ? who.name + ': ' : '') + S.full;
    R.sfx({ dozer: 'slam', shake: 'slam', confetti: 'win', beam: 'level', paper: 'swish' }[L.fx] || 'ui'); song();
  }
  function ask(L) {
    const picked = S.o.got(L.ask, true); if (picked) { S.i++; return show(); } S.full = ''; S.typed = true; el('.st-text').firstChild.textContent = T('¿Qué haces?'); el('.st-text').lastChild.textContent = ''; el('.st-live').textContent = T('¿Qué haces?');
    el('.st-ask').innerHTML = ['a', 'b'].map((k) => '<button type="button" data-pick="' + k + '"><b>' + L[k][0] + '</b><small>' + L[k][1] + '</small></button>').join(''); el('[data-pick]').focus({ preventScroll: true }); R.sfx('level');
  }
  function pick(k) { const L = S.line; S.o.choose(L.ask, k); S.list = Story.lines(S.id, (f) => S.o.got(f)); S.i = S.list.indexOf(L) + 1; R.sfx('score'); show(); }
  function next() { if (!S || (S.line && S.line.ask)) return; if (!S.typed) return finish(); S.i++; show(); }
  // Saltar lleva a la decisión que falte por tomar; si no hay ninguna, se acaba la escena.
  function skip() { if (!S || S.line.ask) return; clearTimeout(S.auto); const j = S.list.findIndex((l, i) => i > S.i && l.ask && !S.o.got(l.ask, true)); if (j < 0) return end(); S.i = j; for (const l of S.list.slice(0, j)) for (const [id, to] of Object.entries(l.walk || {})) S.cast[id] = { x: to, f: 1 }; show(); }
  const cast = (c) => Object.fromEntries(Object.entries(c).map(([id, [x, left]]) => [id, { x, f: left ? -1 : 1 }]));
  function song() { const dark = S.line.fx === 'past' || S.line.who === 'kross' || S.place === 'despacho'; api.song = { song: dark ? 'boss' : ['neon', 'capital', 'isla'].includes(S.place) ? 'match' : 'club', heat: 0, duck: true, level: 0.6 }; }
  function play(id, o) {
    if (S || !Story.SCENES[id]) return false; Game.hidePanel(); const C = Story.SCENES[id], root = document.createElement('div'); root.id = 'story'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', C.name);
    root.innerHTML = '<div class="st-film"><canvas aria-hidden="true"></canvas><div class="st-title"><small>' + (o.kicker || '') + '</small><b>' + C.name + '</b></div></div><div class="st-box"><b class="st-who" translate="no"></b><p class="st-text" aria-hidden="true"><span></span><span class="st-ghost"></span></p><span class="st-next" aria-hidden="true">▶</span><div class="st-ask"></div></div><p class="st-live" aria-live="polite"></p><div class="st-keys"><button type="button" data-st="hold" aria-pressed="false">Pausa</button><button type="button" data-st="skip">Saltar escena</button></div>';
    S = { id, o, root, before: document.activeElement, place: C.place, cast: cast(C.cast), list: Story.lines(id, (f) => o.got(f)), i: 0, n: 0, line: null, listener(who) { const L = S.line; let to = L && L.who !== who ? L.who : ''; if (!to && L && L.who === who) for (let i = S.i - 1; i >= 0; i--) if (S.list[i].who && S.list[i].who !== who) { to = S.list[i].who; break; } if (!to || !S.cast[to]) to = who === 'me' ? Object.keys(S.cast).find((k) => k !== 'me') : 'me'; return S.cast[to]; } };
    document.body.appendChild(root); app.introOpen = true;
    root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.pick) return pick(b.dataset.pick); if (b && b.dataset.st === 'skip') return skip(); if (b && b.dataset.st === 'hold') { S.held = !S.held; b.setAttribute('aria-pressed', S.held); b.textContent = T(S.held ? 'Seguir solo' : 'Pausa'); clearTimeout(S.auto); if (!S.held && S.typed && !S.line.ask) next(); return; } next(); });
    show(); (function loop() { if (!S || S.root !== root) return; draw(); requestAnimationFrame(loop); })(); el('[data-st=skip]').focus({ preventScroll: true }); return true;
  }
  function end() { if (!S) return; clearTimeout(S.auto); const o = S.o, b = S.before; S.root.remove(); S = null; api.song = null; app.introOpen = false; if (b && b.isConnected) b.focus({ preventScroll: true }); if (o.done) o.done(); }
  function close() { if (!S) return; clearTimeout(S.auto); S.root.remove(); S = null; api.song = null; app.introOpen = false; } // sin darla por vista
  document.addEventListener('keydown', (e) => {
    if (!S) return; const on = document.activeElement, btn = on && on.closest('#story button'); if (e.key === 'Escape') skip(); else if (e.key === 'ArrowRight' || ((e.key === 'Enter' || e.key === ' ') && !(btn && (btn.dataset.pick || btn.dataset.st === 'hold')))) next();
    else if (e.key === 'Tab') { const l = [...S.root.querySelectorAll('button')], i = l.indexOf(on); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); } else if (e.key === 'Enter' || e.key === ' ') return; else return; e.preventDefault(); e.stopPropagation();
  }, true);
  setInterval(() => { if (S && app.screen !== 'menu') close(); }, 300);
  const api = Object.assign(window.Story, { play, close, person, rivalInfo, backdrop, song: null, open: () => !!S, now: () => S && { id: S.id, i: S.i, n: S.list.length, ask: !!(S.line && S.line.ask) } });
})();
