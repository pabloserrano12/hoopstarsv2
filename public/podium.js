/* El podio de los torneos: suben el tercero y el segundo, y quien gana tiene que escalarlo a pulso.
   Lo ven todas las personas del torneo cuando acaba y no se puede saltar. */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, TAU = Math.PI * 2, LEN = 15.5; let live = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), mix = (a, b, u) => a + (b - a) * u;
  const COLORS = ['#ff4d6d', '#ffd34d', '#4dd6ff', '#7dff9a', '#c69cff', '#ffffff'], STEP = [168, 104, 72], WIDE = 132, TALL = 112;
  // Puestos: 1.º en el centro, 2.º a la izquierda y 3.º a la derecha. Cada uno puede ser una persona o una pareja.
  const spot = (place) => (place === 0 ? 0 : place === 1 ? -WIDE : WIDE);

  // Lo que hace cada uno en el segundo `t`: dónde tiene los pies (y hacia arriba) y su postura.
  function walkOn(t, place, a, n) { // segundo y tercero: llegan andando, saltan al escalón y saludan
    const side = place === 1 ? -1 : 1, x0 = side * 560, x1 = side * (WIDE + 118), x2 = spot(place) + n * 46, top = STEP[place], w = part(t, a, a + 1.25), j = part(t, a + 1.4, a + 1.95), swing = Math.sin(t * 11 + n) * 0.75;
    if (w < 1) return { x: mix(x0, x1 + n * 30, w), y: 0, flip: side > 0, angle: 0, o: { legs: [swing, -swing], hands: [[-swing * 20 + 6, -48], [swing * 20, -48]] } };
    if (j <= 0) return { x: x1 + n * 30, y: 0, flip: side > 0, angle: 0, o: { squat: 0.8, hands: [[-14, -46], [-20, -48]] } };
    if (j < 1) return { x: mix(x1 + n * 30, x2, j), y: top * j + Math.sin(j * Math.PI) * 74, flip: side > 0, angle: 0, o: { legs: [0.9, -0.5], hands: [[20, -112], [-10, -104]] } };
    const land = 1 - part(t, a + 1.95, a + 2.25), wave = Math.sin(t * 9) * 8;
    return { x: x2, y: top, flip: side > 0, angle: 0.3, o: { squat: land * 0.7, legs: [0.12, -0.12], hands: t > 11.2 ? [[15 + wave * 0.5, -84 + Math.abs(wave)], [9 - wave * 0.5, -84 + Math.abs(wave)]] : [[22 + wave, -112], [-14, -46]] } };
  }
  // El campeón, de espaldas: salta, se cuelga del borde, resbala un poco, dobla los codos, empuja y arriba.
  const T = { walk: 4.3, crouch: 5.5, jump: 5.85, hang: 6.15, slip: 7.1, pull: 7.75, chest: 8.95, push: 9.8, knee: 10.35, up: 10.95 }, CATCH = T.up + 1.3; // CATCH: la copa llega a sus manos
  function climb(t, n) {
    const top = STEP[0], x = n * 44, grip = 132, low = top - grip; // con los brazos estirados, los pies quedan a esta altura
    if (t < T.crouch) { const w = part(t, T.walk, T.crouch - 0.15), s = w < 1 ? Math.sin(t * 11) * 0.75 : 0; return { x: mix(-620, x, w), y: 0, front: 1, flip: false, angle: w < 1 ? 0 : Math.PI, o: { legs: [s, -s], hands: [[-s * 20 + 6, -48], [s * 20, -48]] } }; }
    if (t < T.jump) return { x, y: 0, front: 1, angle: Math.PI, o: { squat: ease(part(t, T.crouch, T.jump)), hands: [[22, -40], [-22, -40]] } };
    if (t < T.hang) { const u = part(t, T.jump, T.hang); return { x, y: low * ease(u) + Math.sin(u * Math.PI) * 10, front: 1, angle: Math.PI, o: { legs: [0.3, -0.3], ik: 1, hands: [[20, -90 - 42 * u], [-20, -90 - 42 * u]] } }; }
    // Colgado: `feet` es la altura de los pies; las manos no se mueven del borde
    let feet, legs, ik = 1; const kick = Math.sin(t * 10);
    if (t < T.pull) { const sway = Math.sin((t - T.hang) * 5) * 0.22 * (1 - part(t, T.hang, T.pull) * 0.4), try1 = Math.sin(part(t, T.slip - 0.5, T.slip + 0.25) * Math.PI) * 20; feet = low + try1; legs = [sway + 0.12, sway - 0.12]; }
    else if (t < T.chest) { const u = ease(part(t, T.pull, T.chest)); feet = low + u * 66 + Math.sin(t * 26) * 0.8 * (1 - u); legs = [0.25 + kick * 0.3, -0.25 + kick * 0.3]; }
    else if (t < T.push) { const u = ease(part(t, T.chest, T.push)); feet = low + 66 + u * 60; legs = [0.1 + kick * 0.12, -0.1 + kick * 0.12]; }
    else if (t < T.up) { const u = ease(part(t, T.push, T.up)); feet = low + 126 + u * (top - low - 126); legs = [1.35 * Math.sin(part(t, T.push, T.up) * Math.PI) + 0.1, -0.1]; if (t > T.knee) { const q = part(t, T.knee, T.up); return { x, y: feet, front: 1, angle: Math.PI, o: { squat: 0.9 * (1 - q), hands: [[mix(20, 14, q), mix(-(top - feet) - 6, -46, q)], [mix(-20, -14, q), mix(-(top - feet) - 6, -46, q)]] } }; } }
    if (t < T.up) { const hy = -(top - feet); return { x: x + (t > T.pull && t < T.chest ? Math.sin(t * 24) * 0.9 : 0), y: feet, front: 1, angle: Math.PI, o: { legs, ik, hands: [[20, hy], [-20, hy]] } }; }
    // Arriba: se da la vuelta y levanta la copa
    const turn = ease(part(t, T.up, T.up + 0.55)), hop = t > T.up + 1.7 ? Math.abs(Math.sin((t - T.up - 1.7) * 6)) * 13 * (t < LEN - 1.4 ? 1 : 0.3) : 0, ask = ease(part(t, T.up + 0.3, T.up + 0.7)), raise = ease(part(t, T.up + 1.35, T.up + 1.65));
    return { x, y: top + hop, angle: Math.PI * (1 - turn) + 0.12, cup: n <= 0 && t >= CATCH ? Math.max(0.001, raise) : 0, front: 1, o: { legs: hop > 3 ? [0.4, -0.4] : [0.15, -0.15], hands: ask > 0 ? [[mix(14, mix(24, 13, raise), ask), mix(-46, mix(-74, -119, raise), ask)], [mix(-14, mix(-20, -9, raise), ask), mix(-46, mix(-74, -119, raise), ask)]] : [[14, -46], [-14, -46]] } };
  }

  function back(c, w, h, k, cx, ground, t, heat) { // el pabellón: luces, público y suelo
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0b26'); g.addColorStop(0.62, '#2a1d5c'); g.addColorStop(1, '#0c0d28'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const rows = 5, gap = 27 * k; for (let r = 0; r < rows; r++) { const y = ground - 215 * k + r * 34 * k, n = Math.ceil(w / gap) + 2, s = (0.8 + r * 0.09) * k; for (let i = -1; i < n; i++) { const q = (i * 37 + r * 91) % 17, bob = Math.abs(Math.sin(t * (4 + heat * 4) + q)) * (2 + heat * 7) * k, x = i * gap + (r % 2) * gap / 2, up = heat > 0.4 && q % 3 === 0; c.fillStyle = 'hsl(' + (q * 47 % 360) + ',38%,' + (17 + r * 4) + '%)'; c.beginPath(); c.arc(x, y - bob, 7 * s, 0, TAU); c.fill(); c.fillRect(x - 9 * s, y + 6 * s - bob, 18 * s, 30 * s); if (up) { c.fillRect(x - 11 * s, y - 15 * s - bob, 4 * s, 24 * s); c.fillRect(x + 7 * s, y - 15 * s - bob, 4 * s, 24 * s); } } }
    const f = c.createLinearGradient(0, ground - 34 * k, 0, h); f.addColorStop(0, '#3a2c78'); f.addColorStop(1, '#100f30'); c.fillStyle = f; c.fillRect(0, ground - 34 * k, w, h);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x0 = cx + (i - 2.5) * 210 * k, x1 = heat > 0.4 ? cx + Math.sin(t * 1.4 + i) * 260 * k : cx + (i - 2.5) * 70 * k + Math.sin(t * 0.8 + i * 2) * 60 * k, b = c.createLinearGradient(x0, 0, x1, ground); b.addColorStop(0, ['rgba(255,211,77,.34)', 'rgba(120,150,255,.34)', 'rgba(255,110,170,.3)'][i % 3]); b.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = b; c.beginPath(); c.moveTo(x0 - 8 * k, 0); c.lineTo(x0 + 8 * k, 0); c.lineTo(x1 + 100 * k, ground + 20 * k); c.lineTo(x1 - 100 * k, ground + 20 * k); c.fill(); } c.restore();
  }
  function box(c, k, cx, ground, place, names) {
    const x = cx + (spot(place) - WIDE / 2) * k, w = WIDE * k, h = STEP[place] * k, y = ground - h, m = ['#ffd34d', '#cfd8ea', '#e0975a'][place], g = c.createLinearGradient(0, y, 0, ground); g.addColorStop(0, ['#7a4fd0', '#56409c', '#4a378c'][place]); g.addColorStop(1, '#241a55');
    c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x, y, w, 5 * k); c.fillStyle = m; c.fillRect(x - 3 * k, y - 7 * k, w + 6 * k, 10 * k); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - 3 * k, y - 7 * k, w + 6 * k, 2.5 * k); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5 * k; c.strokeRect(x, y, w, h);
    c.textAlign = 'center'; c.fillStyle = m; c.font = 'italic 900 ' + 48 * k + 'px "Barlow Condensed",Arial'; c.fillText(String(place + 1), x + w / 2, y + 48 * k); c.fillStyle = '#fff'; c.font = '800 ' + 16 * k + 'px "Barlow Condensed",Arial'; c.fillText(names, x + w / 2, Math.min(ground - 8 * k, y + 68 * k), w - 12 * k);
  }
  function paint(L, t) {
    if (window.Light) Light.shine = 0; // sin reflejo: aquí no hay parqué
    const cv = L.cv, dpr = Math.min(1.5, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); const k = Math.min(W / 470, H / 480, 2.1), cheer = part(t, T.up, T.up + 0.6), near = ease(part(t, T.crouch, T.hang)) * (1 - ease(part(t, T.up + 0.2, T.up + 1)));
    c.save(); if (near) { const z = 1 + near * 0.32, fx = W / 2, fy = H * 0.9 - 130 * k; c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy); } if (t > T.up + 1.7 && t < T.up + 2 && R.opts.shake) c.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
    const cx = W / 2, ground = H * 0.9, put = (p, look) => { if (!p) return; const h = TALL * k; R.drawFigure(c, cx + p.x * k, ground - p.y * k, h, p.angle, look, t, Object.assign({ flip: p.flip, air: p.y > 3 && !STEP.some((s) => Math.abs(p.y - s) < 3) }, p.o)); if (p.cup > 0) R.drawCup(c, cx + p.x * k + 3 * k, ground - (p.y + mix(60, 116, p.cup)) * k, 78 * k, t); };
    back(c, W, H, k, cx, ground, t, Math.max(cheer, t > T.pull && t < T.up ? 0.55 : 0.15));
    for (const place of [2, 1, 0]) if (L.top[place]) box(c, k, cx, ground, place, L.names[place]);
    const at = { 2: 0.3, 1: 2.1 }; for (const place of [2, 1]) if (L.top[place] && t > at[place]) L.top[place].forEach((look, i, all) => put(walkOn(t, place, at[place], all.length > 1 ? i - 0.5 : 0), look));
    if (t > T.walk) L.top[0].forEach((look, i, all) => put(climb(t - i * 0.12, all.length > 1 ? i - 0.5 : 0), look));
    if (t > T.up && t < LEN - 0.4) { // focos que se juntan en la copa mientras baja despacio
      const u = 1 - (1 - part(t, T.up + 0.1, CATCH)) ** 2, y = mix(ground - H * 0.98, ground - (STEP[0] + 60) * k, u), a = part(t, T.up, T.up + 0.3) * (1 - part(t, CATCH + 0.6, CATCH + 1.4)), dx = L.top[0].length > 1 ? -19 * k : 3 * k;
      if (a > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; for (const s of [-1, 0, 1]) { const x0 = cx + s * 300 * k, x1 = cx + dx, b = c.createLinearGradient(x0, 0, x1, ground); b.addColorStop(0, 'rgba(255,236,170,.5)'); b.addColorStop(1, 'rgba(255,220,120,.04)'); c.fillStyle = b; c.beginPath(); c.moveTo(x0 - 10 * k, 0); c.lineTo(x0 + 10 * k, 0); c.lineTo(x1 + 62 * k, ground - STEP[0] * k); c.lineTo(x1 - 62 * k, ground - STEP[0] * k); c.fill(); } c.restore(); }
      if (t < CATCH) R.drawCup(c, cx + dx + Math.sin(t * 3) * 4 * k * (1 - u), y, 78 * k, t);
    }
    if (t > T.pull && t < T.chest) { c.fillStyle = '#9fe8ff'; for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(cx + (i - 1) * 26 * k + q * (i - 1) * 12 * k, ground - (climb(t, 0).y + 104) * k - Math.sin(q * 3) * 14 * k + q * 20 * k, 2.4 * k, 4 * k, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; }
    c.restore();
    if (cheer) { // confeti y cohetes de luz
      for (let i = 0; i < 110; i++) { const a = t - T.up - (i % 11) * 0.12; if (a < 0) continue; const s = i % 2 ? 1 : -1, x = (s > 0 ? 0 : W) + s * (90 + (i * 53) % (W * 0.62)) * Math.min(1, a * 1.3), y = H * 0.95 - (260 + (i * 71) % (H * 0.7)) * Math.min(1, a * 1.7) + 60 * a * a + ((i * 29) % 40); if (y > H + 20) continue; c.save(); c.translate(x + Math.sin(t * 3 + i) * 12, y); c.rotate(t * 4 + i); c.fillStyle = COLORS[i % 6]; c.fillRect(-5, -2.5 * Math.abs(Math.cos(t * 5 + i)) - 1, 10, 6); c.restore(); }
    }
    const HF = 'px "Barlow Condensed",Arial', text = (s, y, size, col, a) => { if (a <= 0) return; c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.font = 'italic 900 ' + size + HF; c.lineJoin = 'round'; c.lineWidth = size * 0.16; c.strokeStyle = '#150c33'; c.strokeText(s, W / 2, y, W * 0.94); c.fillStyle = col; c.fillText(s, W / 2, y, W * 0.94); c.restore(); }, u = Math.min(W / 420, H / 440, 1.9);
    if (cheer) { text('¡CAMPEÓN!', 58 * u, 54 * u * (1 + (1 - cheer) * 1.2), '#ffd34d', cheer); text(L.names[0].toUpperCase(), H * 0.975, Math.min(34 * u, H * 0.085), '#fff', ease(part(t, T.up + 0.5, T.up + 0.9))); }
    else { text('ENTREGA DE PREMIOS', 44 * u, 30 * u, '#fff', 1); const p = t > T.walk ? 0 : t > 2.1 && L.top[1] ? 1 : 2; if (L.top[p]) text((p + 1) + '.º · ' + L.names[p], 74 * u, 24 * u, ['#ffd34d', '#dfe6f5', '#f0b27e'][p], 1); }
    const dark = Math.max(1 - part(t, 0, 0.5), part(t, LEN - 0.5, LEN)); if (dark) { c.fillStyle = 'rgba(5,5,18,' + dark + ')'; c.fillRect(0, 0, W, H); }
  }
  const CUES = [[1.7, 'jump'], [2.25, 'score', 0.6], [3.5, 'jump'], [4.05, 'score', 0.7], [T.jump, 'jump'], [T.hang, 'smack', 0.7], [T.slip, 'fake'], [T.pull, 'whoosh', 0.6], [T.chest, 'heart'], [T.push, 'heart'], [T.up, 'slam'], [T.up + 0.3, 'win'], [CATCH, 'smack', 0.9], [T.up + 1.7, 'boom', 0.6]];
  function stop() { const L = live; if (!L) return; live = null; L.el.remove(); if (L.done) L.done(); }
  // `top`: aspectos del 1.º, 2.º y 3.º (cada uno, una lista de una o dos personas); `names`: sus nombres.
  function play(o) {
    if (live) { live.done = null; stop(); } const el = document.createElement('div'); el.id = 'podium'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Podio: ' + o.names.filter(Boolean).map((n, i) => (i + 1) + '.º ' + n).join(', ')); el.innerHTML = '<canvas></canvas>'; document.body.appendChild(el);
    const L = live = { el, cv: el.firstChild, top: o.top, names: o.names, done: o.done, t0: performance.now(), cue: 0 }; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const tick = () => { if (live !== L) return; const t = (performance.now() - L.t0) / 1000; if (t >= LEN) return stop(); while (L.cue < CUES.length && t >= CUES[L.cue][0]) { const q = CUES[L.cue++]; if (t - q[0] < 0.4) R.sfx(q[1], q[2]); } try { paint(L, L.at == null ? t : L.at); } catch (e) { console.error(e); return stop(); } requestAnimationFrame(tick); };
    tick(); setTimeout(() => { if (live === L) stop(); }, LEN * 1000 + 400); // con la pestaña escondida no hay fotogramas: se cierra igual
  }
  // No se salta: ni teclas ni toques llegan a lo de debajo.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'touchstart']) window.addEventListener(type, (e) => { if (!live) return; if (type !== 'keyup') e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, passive: false });

  // ---- grupos: al terminar el torneo lo ve todo el mundo
  const seen = new Set();
  function group(was, now) {
    const a = was && was.tourney, b = now.tourney; if (!a || !b || a.status !== 'running' || b.status !== 'done' || b.champion == null) return;
    const key = now.code + Object.keys(b.names).join() + b.champion + b.rounds.length + Date.now().toString().slice(0, -4); if (seen.has(key)) return; seen.add(key);
    const places = Game.tourneyTop(b), all = new Map([...was.members, ...now.members].map((m) => [m.id, m])), looks = (id) => (Array.isArray(id) ? id.slice(0, 2) : (b.teams && b.teams[id]) || [id]).map((x) => { const m = all.get(x) || {}; return { name: m.name || b.names[x] || '', char: m.char || 0, team: m.team || 0, customization: m.customization }; });
    const name = (id) => (Array.isArray(id) ? id.slice(0, 2).map((x) => b.names[x]).join(', ') : b.names[id] || ''), ids = places.filter((id) => id != null);
    setTimeout(() => { if (app.party && !(app.mode === 'online' && app.you >= 0 && !app.ended && app.screen === 'game')) play({ top: ids.map(looks), names: ids.map(name), done: null }); }, 1600);
  }
  // Aviso de la final para quien no la juega (y para las carreras, que no tienen presentación).
  function banner(m) {
    const old = $('#finalBanner'); if (old) old.remove(); const el = document.createElement('div'); el.id = 'finalBanner'; el.innerHTML = '<b>🏆 LA GRAN FINAL</b><span>' + (m.race ? 'Una carrera. Gana quien cruce primero.' : esc(m.a) + ' <i>contra</i> ' + esc(m.b)) + '</span>' + (m.mid && !m.mine ? '<button class="btn primary" data-act="spectate" data-id="' + m.mid + '">Ver la final</button>' : '');
    document.body.appendChild(el); R.sfx('level'); el.addEventListener('click', () => el.remove()); setTimeout(() => el.remove(), m.mine ? 3200 : 9000);
  }
  window.Podium = { play, group, banner, get on() { return !!live; }, freeze(t) { if (live) live.at = t; }, LEN, T, climb };
})();
