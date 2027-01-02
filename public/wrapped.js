/* HoopStars 2026 Wrapped: el año de cada persona en unas cuantas pantallas. Sale solo la primera vez que se entra en 2027 y luego se vuelve a ver en Novedades.
   Al salir por primera vez se guarda una foto de los números (progress.wrap), para que siempre enseñe 2026 aunque se siga jugando. */
(function () {
  'use strict';
  const { app, $, R, toast } = Game, YEAR = 2026, TAU = Math.PI * 2, { min, max, sin, cos, round, floor, abs } = Math, T = (s) => I18n.t(s);
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, q = new URLSearchParams(location.search);
  const year = () => (q.has('e2e') && +q.get('ano')) || new Date().getFullYear();
  const F = (n, i) => (i === 0 ? '' : 'italic ') + '800 ' + n + 'px "Barlow Condensed","Arial Narrow",Arial,sans-serif', out = (u) => 1 - Math.pow(1 - max(0, min(1, u)), 3), pop = (t, at, len) => { if (calm) return 1; const u = max(0, min(1, (t - at) / (len || 0.45))) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; }, num = (n) => n.toLocaleString(document.documentElement.lang === 'en' ? 'en' : 'es');

  // ------------------------------------------------ los números de 2026
  function photo() {
    const s = app.shop.stats, p = app.progress, sum = (o) => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
    return { y: YEAR, m: s.matches || 0, w: s.wins || 0, t: s.threes || 0, d: s.dunks || 0, b: s.blocks || 0, lv: Pass.level(app.pass), own: app.shop.owned.length, car: Career.titles(p.career), boss: Object.values(p.bosses || {}).filter((n) => n > 0).length, sur: max(0, ...Object.values(p.survival || {})), st: p.topStreak || 0, club: p.club ? (p.club.cups || 0) + (p.club.leagues || 0) : 0 };
  }
  const has = () => { const w = app.progress.wrap; return !!w && w.m > 0; }, due = () => year() > YEAR && !app.progress.wrap;
  // Quien no jugó en 2026 se queda sin Wrapped: sus partidos de 2027 no cuentan como de antes.
  function take() { if (!app.progress.wrap) { app.progress.wrap = photo(); Game.saveProfile(); } return has(); }
  const KINDS = {
    triple: ['Puntería letal', '🎯', 'Para ti la canasta está cerca desde cualquier sitio.', '#5dd6ff'], mate: ['Modo mate', '🔥', 'El aro te tiene miedo.', '#ff7a3d'], tapon: ['Muralla', '✋', 'Por tu zona no pasa nadie.', '#7be3a1'], gana: ['Mentalidad ganadora', '🏆', 'Entras a la pista a llevarte el partido.', '#ffd34d'], aguante: ['Energía infinita', '⚡', 'Siempre hay tiempo para uno más.', '#ff8a1a'],
  };
  function kind(w) { const n = max(1, w.m), l = [['triple', w.t / n / 2.2], ['mate', w.d / n / 1.8], ['tapon', w.b / n / 1.2], ['gana', (w.w / n - 0.35) * 1.7], ['aguante', w.m / 160]]; return l.sort((a, b) => b[1] - a[1])[0][0]; }

  // ------------------------------------------------ dibujo
  function text(x, s, a, b, size, col, o) { o = o || {}; x.save(); x.translate(a, b); if (o.rot) x.rotate(o.rot); const k = o.k == null ? 1 : max(0.001, o.k); x.scale(k, k); x.font = F(size, o.i); x.textAlign = o.al || 'center'; x.textBaseline = 'middle'; const w = x.measureText(s).width, fit = o.w && w > o.w ? o.w / w : 1; x.scale(fit, fit); x.globalAlpha *= o.a == null ? 1 : o.a; if (o.line) { x.lineJoin = 'round'; x.lineWidth = o.line; x.strokeStyle = o.lc || '#0b0a1f'; x.strokeText(s, 0, 0); } x.fillStyle = col; x.fillText(s, 0, 0); x.restore(); }
  function lines(x, s, a, b, size, col, w, o) { x.font = F(size, 0); const l = []; let c = ''; for (const p of s.split(' ')) { const n = c ? c + ' ' + p : p; if (x.measureText(n).width > w && c) { l.push(c); c = p; } else c = n; } l.push(c); l.forEach((r, i) => text(x, r, a, b + i * size * 1.12, size, col, Object.assign({ i: 0 }, o))); return l.length * size * 1.12; }
  // Fondos: franjas de pista en movimiento, cada pantalla con sus tres colores.
  function ground(x, W, H, t, c, seed) {
    x.fillStyle = c[0]; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H / 2); x.rotate(-0.42 + (seed % 2 ? 0.84 : 0)); const D = Math.hypot(W, H), n = 9, g = D / n; for (let i = -1; i < n + 1; i++) { const y = -D / 2 + ((i * g + t * 26) % (D + g) + D + g) % (D + g) - g; x.fillStyle = i % 2 ? c[1] : c[2]; x.globalAlpha = i % 2 ? 0.75 : 0.42; x.fillRect(-D, y, D * 2, g * (i % 2 ? 0.52 : 0.2)); } x.restore();
    x.save(); x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 5; const r = min(W, H) * 0.44; x.beginPath(); x.arc(W * (seed % 2 ? 0.95 : 0.05), H * 0.96, r, 0, TAU); x.stroke(); x.beginPath(); x.arc(W * (seed % 2 ? 0.95 : 0.05), H * 0.96, r * 0.35, 0, TAU); x.stroke(); x.restore();
  }
  function ball(x, a, b, r, rot) { x.save(); x.translate(a, b); x.rotate(rot || 0); const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffb066'); g.addColorStop(1, '#e2621a'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.strokeStyle = '#3a1503'; x.lineWidth = r * 0.075; x.stroke(); x.beginPath(); x.moveTo(-r, 0); x.lineTo(r, 0); x.moveTo(0, -r); x.lineTo(0, r); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.arc(s * r * 1.25, 0, r * 0.85, s > 0 ? 2.25 : -0.9, s > 0 ? 4.03 : 0.9); x.stroke(); } x.restore(); }
  const count = (n, t, at) => (calm ? n : round(n * out((t - at) / 1.5)));
  function confetti(x, W, H, t, cols) { if (calm) return; for (let i = 0; i < 60; i++) { const u = (t * (0.16 + (i % 5) * 0.03) + i * 0.1618) % 1, a = ((i * 0.618) % 1) * W + sin(t * 2 + i) * 14, b = -20 + u * (H + 40); x.save(); x.translate(a, b); x.rotate(t * 3 + i); x.fillStyle = cols[i % cols.length]; x.fillRect(-5, -3 * abs(cos(t * 4 + i)), 10, 6 * abs(cos(t * 4 + i)) + 1); x.restore(); } }
  function me(x, a, b, h, t, joy) { R.drawFigure(x, a, b, h, sin(t * 0.9) * 0.25, Game.myInfo(), t, { joy }); }
  const mark = (x, W) => text(x, 'HOOPSTARS 2026', W / 2, 62, 20, 'rgba(255,255,255,.75)');
  // `W` × `H` en unidades: el lado corto mide siempre 400. En horizontal hay sitio a los lados.
  function slidesOf(w) {
    const l = [], add = (c, say, draw, s) => l.push({ c, say, draw, s: s || 6 }), n = (v, one, many) => num(v) + ' ' + (v === 1 ? one : many), K = KINDS[kind(w)], mins = round(w.m * 1.5);
    add(['#07090d', '#123049', '#ff8a1a'], 'Tu 2026 en HoopStars', (x, W, H, t) => {
      const m = min(W, H * 0.7), y = H * 0.38, drop = calm ? 1 : min(1, t / 0.5); ball(x, W / 2, y - m * 0.3 + (1 - Math.pow(drop, 2)) * -H * 0.6 - abs(sin(max(0, t - 0.5) * 3.4)) * 26 * Math.exp(-max(0, t - 0.5) * 0.7), m * 0.13, t * 1.4);
      text(x, 'HOOPSTARS', W / 2, y, m * 0.17, '#ffffff', { k: pop(t, 0.35), line: 12, w: W * 0.86 }); text(x, '2026', W / 2, y + m * 0.245, m * 0.42, '#ffd34d', { k: pop(t, 0.6), line: 18, rot: -0.04 }); text(x, 'WRAPPED', W / 2, y + m * 0.475, m * 0.19, '#ff8a1a', { k: pop(t, 0.85), line: 12 });
      text(x, app.name + ', ' + T('este ha sido tu año'), W / 2, y + m * 0.65, 24, '#fff', { i: 0, a: out((t - 1.3) / 0.5), w: W * 0.86 });
    }, 5.5);
    add(['#ff7a1a', '#ffb52e', '#e8483a'], n(w.m, 'partido', 'partidos'), (x, W, H, t) => {
      mark(x, W); const y = H * 0.4; text(x, T('Has jugado'), W / 2, y - 118, 34, '#2b0f00', { a: out(t / 0.4) }); text(x, num(count(w.m, t, 0.2)), W / 2, y, 210, '#ffffff', { line: 20, lc: '#2b0f00', w: W * 0.86, k: pop(t, 0.1) }); text(x, T(w.m === 1 ? 'partido' : 'partidos'), W / 2, y + 120, 48, '#2b0f00', { a: out((t - 0.4) / 0.4) });
      const a = out((t - 1.9) / 0.5); x.save(); x.globalAlpha = a; lines(x, T(mins > 90 ? 'Son unas ' + round(mins / 60) + ' horas en la pista' : 'Son unos ' + max(1, mins) + ' minutos en la pista'), W / 2, y + 186 + (1 - a) * 20, 26, '#2b0f00', W * 0.8); x.restore();
      for (let i = 0; i < 5; i++) { const u = (t * 0.5 + i * 0.23) % 1; ball(x, W * (0.1 + i * 0.2), H - 26 - abs(sin(u * Math.PI)) * 60, 15, t * 3 + i); }
    });
    if (w.w) add(['#0e1c2b', '#56a2ff', '#ffd34d'], n(w.w, 'victoria', 'victorias'), (x, W, H, t) => {
      mark(x, W); const y = H * 0.42, r = min(W * 0.33, H * 0.27), u = min(1, w.w / max(1, w.m)), g = calm ? u : u * out((t - 0.3) / 1.4); x.lineCap = 'round'; x.lineWidth = 34; x.strokeStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.arc(W / 2, y, r, 0, TAU); x.stroke(); x.strokeStyle = '#ffd34d'; x.beginPath(); x.arc(W / 2, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * max(0.004, g)); x.stroke();
      text(x, num(count(w.w, t, 0.3)), W / 2, y - 8, 120, '#fff', { w: r * 1.45, k: pop(t, 0.15) }); text(x, T(w.w === 1 ? 'victoria' : 'victorias'), W / 2, y + 62, 28, '#ffd34d'); text(x, T('Has ganado el ' + round(u * 100) + ' % de tus partidos'), W / 2, y + r + 66, 27, '#fff', { i: 0, w: W * 0.86, a: out((t - 1.6) / 0.5) });
    });
    if (w.t + w.d + w.b) add(['#0b1520', '#19a9ff', '#ff8a1a'], [n(w.t, 'triple', 'triples'), n(w.d, 'mate', 'mates'), n(w.b, 'tapón', 'tapones')].join(', '), (x, W, H, t) => {
      mark(x, W); const list = [['Triples', w.t, '#5dd6ff'], ['Mates', w.d, '#ff7a3d'], ['Tapones', w.b, '#7be3a1']], top = max(1, w.t, w.d, w.b), wide = min(W * 0.84, 620), x0 = (W - wide) / 2, y0 = H * 0.25; text(x, T('Tus jugadas'), W / 2, y0 - 34, 46, '#fff', { line: 8 });
      list.forEach(([name, v, c], i) => { const y = y0 + 34 + i * min(118, H * 0.17), u = calm ? 1 : out((t - 0.35 - i * 0.35) / 1), bar = wide * (0.1 + 0.9 * v / top) * u; text(x, T(name), x0, y, 27, '#fff', { al: 'left' }); text(x, num(round(v * u)), x0 + wide, y, 38, c, { al: 'right' }); x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect(x0, y + 22, wide, 30, 6); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(x0, y + 22, max(6, bar), 30, 6); x.fill(); ball(x, x0 + max(14, bar), y + 37, 20, bar * 0.05); });
    });
    const best = [[w.st > 1, w.st, 'Mejor racha de victorias', '🔥'], [w.sur > 1, w.sur, 'Rivales tumbados en Supervivencia', '🛡️'], [w.car, w.car, 'Títulos de carrera', '🥇'], [w.boss, w.boss, 'Jefes finales vencidos', '👾'], [w.club, w.club, 'Trofeos con tu club', '🏆'], [w.lv > 0, w.lv, 'Nivel del Hoop Pass', '⭐']].filter((b) => b[0]).slice(0, 4);
    if (best.length) add(['#0b1520', '#19a9ff', '#ffb52e'], best.map((b) => T(b[2]) + ': ' + b[1]).join('. '), (x, W, H, t) => {
      mark(x, W); const wide = min(W * 0.88, 640), x0 = (W - wide) / 2, row = min(104, (H * 0.62) / best.length), y0 = H * 0.27; text(x, T('Para enmarcar'), W / 2, y0 - 40, 48, '#fff', { line: 8 });
      best.forEach(([, v, name, ic], i) => { const u = calm ? 1 : out((t - 0.3 - i * 0.3) / 0.5), y = y0 + i * row; x.save(); x.globalAlpha = u; x.translate((1 - u) * (i % 2 ? 160 : -160), 0); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(x0, y, wide, row - 14, 14); x.fill(); Icons.draw(x, ic, x0 + 42, y + (row - 14) / 2, 40, '#19a9ff'); text(x, num(v), x0 + wide - 22, y + (row - 14) / 2 + 2, 54, '#0b1520', { al: 'right', w: 80 }); const tw = wide - 165, two = (x.font = F(24, 0), x.measureText(T(name)).width > tw); lines(x, T(name), x0 + 76, y + (row - 14) / 2 + (two ? -11 : 2), two ? 21 : 24, '#07090d', tw, { al: 'left' }); x.restore(); });
    });
    add(['#07090d', '#0f6fae', K[3]], K[0], (x, W, H, t) => {
      mark(x, W); const wideView = W > H * 1.2, h = min(H * 0.46, 330), cx = wideView ? W * 0.3 : W / 2, base = wideView ? H * 0.86 : H * 0.7, tx = wideView ? W * 0.67 : W / 2; x.save(); x.globalAlpha = 0.9; const g = x.createRadialGradient(cx, base - h * 0.5, 10, cx, base - h * 0.5, h); g.addColorStop(0, K[3]); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - h, base - h * 1.6, h * 2, h * 2); x.restore();
      me(x, cx, base, h * pop(t, 0.1), t, true); const y = wideView ? H * 0.36 : 116; text(x, T('Tu estilo de 2026'), tx, y, 27, '#fff', { a: out((t - 0.3) / 0.4) }); text(x, T(K[0]).toUpperCase(), tx, y + 58, 74, K[3], { line: 12, k: pop(t, 0.7), w: (wideView ? W * 0.58 : W * 0.9), rot: -0.03 }); x.save(); x.globalAlpha = out((t - 1.3) / 0.5); lines(x, T(K[2]), tx, wideView ? y + 130 : base + 50, 26, '#fff', wideView ? W * 0.5 : W * 0.82); x.restore();
    }, 7);
    add(['#07090d', '#123049', '#ffd34d'], '¡Feliz 2027!', (x, W, H, t) => { poster(x, W, H, t, w, K); }, 0);
    return l;
  }
  // La última pantalla es también la imagen que se guarda.
  function poster(x, W, H, t, w, K, still) {
    if (!still) confetti(x, W, H, t, ['#ffd34d', '#ff8a1a', '#5dd6ff', '#ffffff']); const wide = 400, tall = 540, fit = min(W * 0.9 / wide, H * (still ? 0.88 : W > H ? 0.76 : 0.68) / tall), a = -200, b = -270; x.save(); x.translate(W / 2, still ? H / 2 : H * (W > H ? 0.07 : 0.1) + 16 + tall * fit / 2); const k = fit * (still ? 1 : pop(t, 0.05)); x.scale(k, k); x.rotate(still ? 0 : -0.015); W = 0;
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.roundRect(a + 8, b + 12, wide, tall, 22); x.fill(); const g = x.createLinearGradient(a, b, a + wide, b + tall); g.addColorStop(0, '#fff7df'); g.addColorStop(1, '#ffe08a'); x.fillStyle = g; x.beginPath(); x.roundRect(a, b, wide, tall, 22); x.fill(); x.save(); x.clip(); x.fillStyle = '#0b1520'; x.fillRect(a, b, wide, tall * 0.5); x.globalAlpha = 0.9; const h = x.createRadialGradient(W / 2, b + tall * 0.34, 5, W / 2, b + tall * 0.34, wide * 0.5); h.addColorStop(0, K[3]); h.addColorStop(1, 'rgba(28,20,100,0)'); x.fillStyle = h; x.fillRect(a, b, wide, tall * 0.5); x.restore();
    text(x, 'HOOPSTARS 2026 WRAPPED', W / 2, b + 28, 24, '#ffd34d', { w: wide * 0.9 }); me(x, W / 2, b + tall * 0.485, tall * 0.3, t, true); text(x, app.name, W / 2, b + tall * 0.565, 40, '#0b1520', { w: wide * 0.86 }); text(x, T(K[0]), W / 2, b + tall * 0.632, 25, '#ff7a12', { w: wide * 0.86 });
    const cells = [[w.m, 'Partidos'], [w.w, 'Victorias'], [w.t, 'Triples'], [w.d, 'Mates'], [w.b, 'Tapones'], [w.lv, 'Nivel']]; cells.forEach(([v, name], i) => { const cx = a + wide * (0.18 + (i % 3) * 0.32), cy = b + tall * (0.735 + floor(i / 3) * 0.145); text(x, num(v), cx, cy, 36, '#0b1520', { w: wide * 0.28 }); text(x, T(name), cx, cy + 26, 16, '#6b5a2c', { i: 0, w: wide * 0.28 }); });
    x.restore();
  }

  // ------------------------------------------------ pantalla
  let at = -1, born = 0, slides = [], before = null, timer = 0, data = null, after = null; const el = () => $('#wrapped'), now = () => performance.now() / 1000, api = { song: null };
  function frame() {
    if (at < 0) return; const cv = el().querySelector('canvas'), w = cv.clientWidth, h = cv.clientHeight, d = min(2, devicePixelRatio || 1); if (w && h) {
      if (cv.width !== round(w * d) || cv.height !== round(h * d)) { cv.width = round(w * d); cv.height = round(h * d); } const k = min(w / 400, h / (h > w ? 720 : 560)), x = cv.getContext('2d'), t = calm ? 5 : now() - born, S = slides[at]; x.setTransform(d * k, 0, 0, d * k, 0, 0); ground(x, w / k, h / k, calm ? 1 : now(), S.c, at); S.draw(x, w / k, h / k, t);
      if (!calm && t < 0.35) { const u = t / 0.35; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = S.c[2]; x.save(); x.transform(1, 0, -0.35, 1, 0, 0); x.fillRect(cv.width * (u * 1.8 - 0.2), 0, cv.width * 1.9, cv.height); x.restore(); }
    } if (!calm) requestAnimationFrame(frame);
  }
  function paint() {
    const S = slides[at], end = at === slides.length - 1; born = now(); clearTimeout(timer); R.sfx(end ? 'win' : at ? 'swish' : 'slam');
    el().querySelector('.wr-bars').innerHTML = slides.map((s, i) => '<i class="' + (i < at ? 'done' : i === at ? 'on' : '') + '" style="--s:' + (s.s || 0.01) + 's"></i>').join(''); el().querySelector('.wr-say').textContent = T(S.say); el().querySelector('.wr-end').classList.toggle('hidden', !end); el().querySelector('.wr-next').classList.toggle('hidden', end); el().querySelector('.wr-prev').classList.toggle('hidden', !at);
    if (S.s && !calm) timer = setTimeout(() => go(1), S.s * 1000); if (calm) requestAnimationFrame(frame);
  }
  const go = (d) => { if (at < 0) return; const n = max(0, min(slides.length - 1, at + d)); if (n !== at) { at = n; paint(); } };
  function open(then) {
    if (at >= 0 || !take()) return false; Game.hidePanel(); data = app.progress.wrap; slides = slidesOf(data); before = document.activeElement; after = then || null; const d = document.createElement('div'); d.id = 'wrapped'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'HoopStars 2026 Wrapped');
    d.innerHTML = '<canvas aria-hidden="true"></canvas><div class="wr-bars" aria-hidden="true"></div><p class="wr-say" aria-live="polite"></p><button type="button" class="wr-prev" data-act="wr-prev" aria-label="Atrás"><span>‹</span></button><button type="button" class="wr-next" data-act="wr-next" aria-label="Siguiente"><span>›</span></button><button type="button" class="wr-x" data-act="wr-close">Cerrar ✕</button><div class="wr-end hidden"><button type="button" class="btn primary" data-act="wr-save">Guardar imagen</button><button type="button" class="btn" data-act="wr-close">¡A por 2027!</button></div>';
    document.body.appendChild(d); app.introOpen = true; at = 0; api.song = { song: 'race', heat: 0, duck: false, level: 0.8 }; paint(); requestAnimationFrame(frame); d.querySelector('.wr-next').focus({ preventScroll: true }); return true;
  }
  function close() { if (at < 0) return; at = -1; clearTimeout(timer); api.song = null; app.introOpen = false; el().remove(); if (before && before.isConnected) before.focus({ preventScroll: true }); const f = after; after = null; if (f) f(); }
  async function save() {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const x = cv.getContext('2d'), k = 1080 / 480; x.scale(k, k); ground(x, 480, 600, 1, ['#07090d', '#123049', '#ff8a1a'], 0); poster(x, 480, 600, 1.2, data, KINDS[kind(data)], true);
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')); if (!blob) return toast('No se ha podido guardar.'); const file = new File([blob], 'hoopstars-2026.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) return await navigator.share({ files: [file], title: 'HoopStars 2026 Wrapped' }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Imagen guardada.');
  }
  // Novedades: si ya hay Wrapped, se elige qué ver; si no, el anuncio de siempre.
  function news() {
    if (year() <= YEAR || !(has() || (due() && app.shop.stats.matches))) return PlusAd.open();
    Game.showPanel('<div class="panel wr-pick"><h2>Novedades</h2><button type="button" class="wr-card w" data-act="wr-open"><b>2026 Wrapped</b><small>Tu año en HoopStars</small></button><button type="button" class="wr-card a" data-act="wr-ad"><b>El anuncio</b><small>Lo último que ha llegado al juego</small></button><button class="btn ghost" data-act="close-modal">Cerrar</button></div>');
  }
  Object.assign(Game.acts, { news, 'wr-open': () => open(), 'wr-ad': () => { Game.hidePanel(); PlusAd.open(); }, 'wr-close': close, 'wr-next': () => go(1), 'wr-prev': () => go(-1), 'wr-save': save });
  document.addEventListener('keydown', (e) => {
    if (at < 0) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') { const l = [...el().querySelectorAll('button')].filter((b) => b.offsetParent), i = l.indexOf(document.activeElement); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); } else return; e.preventDefault(); e.stopPropagation();
  }, true);
  setInterval(() => { if (at >= 0 && app.screen !== 'menu') close(); }, 300);
  // Al entrar: true si le toca salir (y entonces el anuncio espera a la próxima visita).
  const enter = () => due() && !!app.shop.stats.matches && (!q.has('e2e') || q.has('ano')) && app.screen === 'menu' && !app.invited && !app.back && open();
  window.Wrapped = Object.assign(api, { open, close, enter, news, due, has, photo, kind, KINDS, go, now: () => ({ at, n: slides.length }) });
})();
