/* El espectáculo del partido: el «VS», la cuenta atrás que cae con peso, el marcador que salta, la ola del público, la canasta decisiva
   a cámara lenta y todo lo que pasa en la tarjeta del final. No cambia ninguna regla y nunca hace esperar: un toque lo quita. */
(function () {
  'use strict';
  const R = window.R, calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), TAU = Math.PI * 2, { sin, cos, abs, min, max, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), ease = (u) => u * u * (3 - 2 * u), now = () => performance.now() / 1000;
  const J = () => (window.Juice && Juice.on ? Juice : null), clean = (p) => String((p && p.name) || '').replace(/\s*\(CPU\)/, ''), FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', light = () => calm || (window.Light && Light.level === 0);

  // ---- un lienzo por encima de todo, solo mientras hace falta
  let top = null;
  function layer(life, paint, z) {
    if (top) top.stop(); const cv = document.createElement('canvas'); cv.className = 'sh-top'; cv.setAttribute('aria-hidden', 'true'); if (z) cv.style.zIndex = z; document.body.appendChild(cv); const k = min(1.5, window.devicePixelRatio || 1), t0 = now(), me = top = { stop() { if (top === me) top = null; cv.remove(); } }; let w = 0, h = 0;
    const step = () => { if (top !== me) return; const t = now() - t0; if (t > life || t < 0) return me.stop(); if (w !== innerWidth || h !== innerHeight) { w = innerWidth; h = innerHeight; cv.width = w * k; cv.height = h * k; } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); try { paint(x, t, w, h); } catch (e) { console.error(e); return me.stop(); } requestAnimationFrame(step); };
    step(); return me;
  }
  const quit = () => { if (top && top.skip) top.stop(); };
  for (const n of ['pointerdown', 'keydown']) document.addEventListener(n, quit, { passive: true, capture: true });

  // ---- VS: los dos personajes entran de golpe, chocan y la pantalla se parte para dejar ver la pista
  const VS = 1.45, HIT = 0.34, OPEN = 1.05;
  function card(info, flip, sport, h) { // cada lado se dibuja una sola vez
    const n = info.length, w = Math.ceil(h * (n > 1 ? 1.15 : 0.95)), c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(h * 1.2); const x = c.getContext('2d'); info.slice(0, 2).forEach((p, i) => R.drawFigure(x, w * (n > 1 ? (i ? 0.3 : 0.64) : 0.5), h * 1.16 - (n > 1 && i ? h * 0.05 : 0), h * (i ? 0.9 : 0.98), 0.5, p, i * 1.3, { flip, football: sport === 'football', air: true, hands: [[30, -72], [-26, -56]], legs: [0.45, -0.4], lean: 0.07 })); return c;
  }
  function vs(info, sport, you) {
    if (calm || !info || info.length < 2 || document.hidden) return; const half = info.length >> 1, H = min(innerHeight * 0.66, innerWidth * (innerWidth < innerHeight ? 0.84 : 0.42)), sides = [info.slice(0, half), info.slice(half)], cols = sides.map((s) => R.teamColors(s[0])), art = sides.map((s, k) => card(s, !!k, sport, H)), T = window.Shop && Shop.titleName;
    const names = sides.map((s) => (s.length > 2 ? I18n.t('Equipo de ' + clean(s[0])) : s.map(clean).join(' + ')).toUpperCase()), under = sides.map((s) => { const c = s[0].customization || {}; return s.length > 1 ? '' : String(I18n.t((T && c.title && T(c.title)) || (c.streak > 1 ? c.streak + ' victorias seguidas' : Sim.resolveTeam(s[0]).name || ''))).toUpperCase(); }); let hit = false;
    R.sfx('whoosh');
    const L = layer(VS, (x, t, w, h) => {
      const inn = clamp(t / HIT, 0, 1), open = ease(clamp((t - OPEN) / (VS - OPEN), 0, 1)), tall = h > w, back = t > HIT ? Math.exp(-(t - HIT) * 9) * sin((t - HIT) * 26) : 0, u = inn * inn; if (t >= HIT && !hit) { hit = true; R.sfx('slam'); R.sfx('boom', 0.5); }
      const sx = back * 9 * (R.opts.shake ? 1 : 0), tilt = tall ? 0 : w * 0.07;
      for (const k of [0, 1]) { // media pantalla de cada equipo
        const d = k ? 1 : -1; x.save(); x.translate(tall ? 0 : d * open * w * 0.62 + sx, tall ? d * open * h * 0.62 : 0); x.beginPath();
        if (tall) { const m = h / 2; x.moveTo(0, k ? h : 0); x.lineTo(w, k ? h : 0); x.lineTo(w, m - h * 0.035); x.lineTo(0, m + h * 0.035); } else { const m = w / 2; x.moveTo(k ? w : 0, 0); x.lineTo(m + tilt, 0); x.lineTo(m - tilt, h); x.lineTo(k ? w : 0, h); } x.closePath(); x.save(); x.clip();
        const g = tall ? x.createLinearGradient(0, k ? h : 0, 0, h / 2) : x.createLinearGradient(k ? w : 0, 0, w / 2, h); g.addColorStop(0, '#0a1030'); g.addColorStop(1, cols[k].c1); x.fillStyle = g; x.fillRect(0, 0, w, h);
        x.globalAlpha = 0.14; x.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = ((i * 0.137 + t * (1.5 + i % 3) * 0.5) % 1.2 - 0.1) * w, b = (i * 0.29 % 1) * h; x.fillRect(k ? w - a : a, b, w * 0.22, 3); } x.globalAlpha = 1;
        const im = art[k], bx = tall ? w * (k ? 0.68 : 0.32) : w * (k ? 0.5 + 0.17 : 0.5 - 0.17), by = tall ? h * (k ? 0.995 : 0.5) : h * 0.97, slide = (1 - u) * w * 0.8 - back * 16; x.drawImage(im, bx - im.width / 2 + d * slide, by - im.height);
        const fs = tall ? w * 0.105 : min(h * 0.12, w * 0.05), tx = tall ? w * (k ? 0.04 : 0.96) : w * (k ? 0.97 : 0.03), ty = tall ? h * (k ? 0.93 : 0.09) : h * 0.16, slam = clamp((t - 0.12 - (k ? 0.06 : 0)) / 0.16, 0, 1); // la ficha entra de golpe
        x.textAlign = tall ? (k ? 'left' : 'right') : k ? 'right' : 'left'; x.translate(tx + d * (1 - slam) * w * 0.5, ty); const z = 1 + (1 - slam) * 0.8; x.scale(z, z); x.lineJoin = 'round'; x.font = 'italic 900 ' + fs + 'px ' + FONT; x.lineWidth = fs * 0.16; x.strokeStyle = 'rgba(4,8,30,.85)'; const room = w * (tall ? 0.6 : 0.4); x.strokeText(names[k], 0, 0, room); x.fillStyle = '#fff'; x.fillText(names[k], 0, 0, room); if (under[k]) { x.font = '800 ' + fs * 0.42 + 'px ' + FONT; x.lineWidth = fs * 0.1; x.strokeText(under[k], 0, fs * 0.52, room); x.fillStyle = '#ffe48a'; x.fillText(under[k], 0, fs * 0.52, room); }
        x.restore(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); if (tall) { x.moveTo(0, h / 2 + h * 0.035); x.lineTo(w, h / 2 - h * 0.035); } else { x.moveTo(w / 2 + tilt, 0); x.lineTo(w / 2 - tilt, h); } x.stroke(); x.restore();
      }
      if (t > HIT) { // el choque
        const a = t - HIT, cx = w / 2, cy = h / 2, r = min(w, h); if (a < 0.5) { const q = a / 0.5; x.save(); x.translate(cx, cy); x.strokeStyle = '#fff'; x.lineCap = 'round'; x.globalAlpha = 1 - q; for (let i = 0; i < 16; i++) { const b = i * TAU / 16 + 0.1, r0 = r * (0.12 + q * 0.3), r1 = r0 + r * 0.16 * (1 - q); x.lineWidth = 7 * (1 - q) + 1; x.strokeStyle = i % 2 ? '#ffd34d' : '#fff'; x.beginPath(); x.moveTo(cos(b) * r0, sin(b) * r0); x.lineTo(cos(b) * r1, sin(b) * r1); x.stroke(); } x.restore(); }
        const z = (1 + Math.exp(-a * 11) * 1.5) * (1 - open * 0.3), fs = r * 0.3; x.save(); x.translate(cx, cy); x.scale(z, z); x.rotate(-0.06); x.globalAlpha = 1 - open; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = 'italic 900 ' + fs + 'px ' + FONT; x.lineWidth = fs * 0.2; x.strokeStyle = '#0a1030'; x.strokeText('VS', 0, 0); const g = x.createLinearGradient(0, -fs / 2, 0, fs / 2); g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#ffac1a'); x.fillStyle = g; x.fillText('VS', 0, 0); x.restore();
        if (a < 0.14 && R.opts.flash) { x.fillStyle = 'rgba(255,255,255,' + 0.5 * (1 - a / 0.14) + ')'; x.fillRect(0, 0, w, h); }
      }
    }); L.skip = true; void you;
  }

  // ---- cuenta atrás: el número cae desde arriba, se aplasta al llegar y la pantalla tiembla un poco
  let landed = '';
  function drop(x, cx, cy, left, draw) {
    const n = Math.ceil(left), age = n - left; if (calm || n < 1) return draw(); const u = min(1, age / 0.15), a = age - 0.15, squash = a > 0 ? Math.exp(-a * 13) * 0.24 : 0, z = 1 + (1 - u * u) * 1.7;
    if (a > 0 && a < 0.2 && landed !== n + '') { landed = n + ''; shake(7); } else if (a <= 0) landed = ''; x.save(); x.translate(cx, cy - (1 - u * u) * 150); x.scale(z * (1 + squash), z * (1 - squash)); x.translate(-cx, -cy); x.globalAlpha *= 0.3 + 0.7 * u; draw(); x.restore();
  }
  function shake(px) { const c = document.getElementById('cv'), j = J(); if (c && j && R.opts.shake) j.play(c, { translate: ['0 0', '0 ' + px + 'px', '0 ' + -px * 0.5 + 'px', '0 ' + px * 0.25 + 'px', '0 0'] }, 200); }

  // ---- marcador: el número salta y la placa coge el color de quien anota
  const pops = [-9, -9]; let was = null, gap = [0, 0], over = false;
  const pop = (side) => { const u = (now() - pops[side]) / 0.6; return u >= 0 && u < 1 && !calm ? { k: 1 + sin(min(1, u * 1.5) * PI) * 0.75, a: 1 - u } : null; };
  // Súper llena: la barra arde.
  function flames(x, x0, w, y, t) { if (light()) return; for (const [c, k, o] of [['rgba(255,77,20,.9)', 1, 0], ['rgba(255,196,46,.95)', 0.58, 1.3]]) { x.fillStyle = c; x.beginPath(); x.moveTo(x0, y); const n = 9; for (let i = 0; i < n; i++) { const a = x0 + i * w / n, h = (7 + 6 * sin(t * 11 + i * 2.3 + o) + 4 * sin(t * 17 + i * 4.1)) * k; x.quadraticCurveTo(a + w / n * 0.15, y - h * 0.5, a + w / n * 0.5, y - max(2, h)); x.quadraticCurveTo(a + w / n * 0.8, y - h * 0.4, a + w / n, y); } x.fill(); } }

  // ---- se llama en cada fotograma con lo que se está viendo
  const BACK = { basketball: 5, volley: 4, football: 2, turbo: 2 };
  function tick(v, app) {
    const s = v.s, sc = s.sc; if (!sc) return; if (!was || sc[0] < was[0] || sc[1] < was[1]) { was = sc.slice(); gap = [0, 0]; over = s.ph === 'over'; return; }
    for (const k of [0, 1]) if (sc[k] > was[k]) {
      const before = was[1 - k] - was[k], after = sc[1 - k] - sc[k]; pops[k] = now(); gap[k] = max(gap[k], before); // remontada: ibas perdiendo de bastante y ya no
      if (!s.tr && gap[k] >= (BACK[v.sport] || 3) && after <= 0) { gap[k] = 0; if (!calm) R.fx.wave = { t: now() + 0.2, side: k }; R.sfx('level', 0.8); }
      if (app && app.mode === 'online' && s.ph !== 'over' && decides({ sc, t: s.t, tm: s.tm, tr: s.tr, gold: !!(s.ot || s.overtime) }, v.sport)) winner(true);
    }
    for (const k of [0, 1]) if (sc[1 - k] - sc[k] > gap[k]) gap[k] = sc[1 - k] - sc[k];
    was = [sc[0], sc[1]]; const end = s.ph === 'over'; if (end && !over && s.w != null && !s.tr) finish(v, app); over = end;
  }
  // La ola: sube a cada aficionado cuando le pasa por encima.
  const wave = (x) => { const w = R.fx.wave; if (!w) return 0; const u = (now() - w.t) / 2.6; if (u > 1) { R.fx.wave = null; return 0; } if (u < 0) return 0; const at = -260 + ((u * 2) % 1) * 1480, d = (x - at) / 78; return -30 * Math.exp(-d * d); };

  // ---- confeti con los colores de quien gana
  function confetti(cols, secs) {
    if (light() || document.hidden) return; const N = innerWidth < 700 ? 60 : 110, C = cols.concat('#ffffff'), b = Array.from({ length: N }, (_, i) => ({ s: i % 2 ? 1 : -1, a: 0.5 + (i * 0.618 % 1) * 0.75, v: 0.75 + (i * 0.377 % 1) * 0.75, d: (i % 12) * 0.035, c: C[i % C.length], r: i * 1.7, z: 7 + i % 5 }));
    layer(secs || 2.8, (x, t, w, h) => { const P = min(1.15, max(0.75, h / 800)) * 760; for (const q of b) { const u = t - q.d; if (u < 0) continue; const k = (1 - Math.exp(-u * 2)) / 2, px = (q.s > 0 ? -10 : w + 10) + q.s * cos(q.a) * P * q.v * k * (w > h ? 1.9 : 1.05), py = h * 0.96 - sin(q.a) * P * q.v * k * 2.4 + 210 * u * u * 0.9; if (py > h + 20) continue; x.save(); x.translate(px + sin(u * 4 + q.r) * 10, py); x.rotate(q.r + u * 5); x.scale(1, cos(u * 8 + q.r)); x.fillStyle = q.c; x.fillRect(-q.z / 2, -q.z / 3, q.z, q.z * 0.66); x.restore(); } }, 40);
  }
  function finish(v, app) { const n = v.info.length, half = Math.ceil(n / 2), you = v.you, won = you < 0 || v.two != null || (you >= half ? 1 : 0) === s2(v, you); if (!won || (app && app.party && n > 8)) return; const c = R.teamColors(v.info[v.s.w ? half : 0] || {}); confetti([c.c1, c.c2 || '#ffd34d', c.c1, '#ffd34d']); }
  const s2 = (v, you) => { const p = v.s.p[you]; return p && p.side != null ? (v.s.w === p.side ? (you >= Math.ceil(v.info.length / 2) ? 1 : 0) : -1) : v.s.w; };
  // Al acabar: quien gana baila (su baile, si tiene) y quien pierde aplaude o se sienta.
  function after(won, i, info, t) {
    if (calm || !window.Dances) return null; const own = info && info.customization && info.customization.dance, list = ['pasito', 'molino', 'palmas', 'disco']; if (won) { const d = Dances.pose(own && Dances.IDS.includes(own) ? own : list[((info && info.char) || i) % list.length], t); return d && { apose: true, hands: d.hands, legs: d.legs, squat: d.squat, armsBack: d.armsBack, mood: 'joy', dy: d.bob || 0 }; }
    if (i % 2) return { apose: true, squat: 1, legs: [1.05, 0.7], hands: [[22, -47], [8, -46]], mood: 'sad', dy: 0 }; const c = abs(sin(t * 5)); return { apose: true, hands: [[8 + c * 14, -74], [8 - c * 12, -74]], legs: [0.25, -0.25], mood: '', dy: 0 };
  }

  // ---- la canasta (o el gol) que decide: un instante a cámara lenta
  let slowT = 0;
  function decides(s, sport) { // `s`: marcador y tiempo justo después de anotar
    const left = s.tm !== undefined ? s.tm : s.t, d = abs(s.sc[0] - s.sc[1]); return !s.tr && (s.gold || (Number.isFinite(left) && left <= 3 && d > 0 && d <= (sport === 'basketball' ? 3 : 1)));
  }
  function winner(live) { if (calm) return; if (!live) slowT = 0.85; // en línea el tiempo es de todos: solo se acerca la cámara
    const c = document.getElementById('cv'), j = J(); if (c && j) j.play(c, { scale: [1, 1.07, 1.07, 1] }, { duration: 950, easing: 'ease-in-out' }); R.sfx('heart', 1.3); }
  const pace = (dt) => { if (slowT <= 0) return dt; slowT -= dt; return dt * (slowT > 0.2 ? 0.3 : 0.3 + (0.2 - max(0, slowT)) * 3.5); };

  // ------------------------------------------------ la tarjeta del final
  const REC = 'hoopstars.records'; const records = () => { try { return JSON.parse(localStorage.getItem(REC) || '{}') || {}; } catch (e) { return {}; } };
  // ¿Has batido tu mejor marca en algo? La primera vez solo se apunta. Devuelve el nombre y el número.
  function record(sport, rows, stats) {
    if (!stats) return null; const all = records(), old = all[sport], mine = {}; let best = null; rows.forEach(([name, f]) => { const v = Math.round(f(stats) || 0), b = old ? old[name] || 0 : 0; mine[name] = max(v, b); if (old && !best && b >= 2 && v > b) best = { name, v }; }); all[sport] = mine; try { localStorage.setItem(REC, JSON.stringify(all)); } catch (e) { /* sin guardar */ } return best;
  }
  const late = (root, f, ms) => { const go = (n) => { if (!root.isConnected) return; if (n < 160 && window.Ending && Ending.on) return setTimeout(go, 250, n + 1); f(); }; setTimeout(go, ms || 120, 0); };
  const arrow = (a, b) => (b > a ? '▲' : b < a ? '▼' : '=');
  // Lo que se añade a la tarjeta (texto ya montado) y, debajo, cómo se mueve.
  function extras(o, app) {
    if (o.you < 0) return ''; const m = app.xpMove, L = Pass.LEVEL_XP, r = app.rateMove; let h = ''; if (o.reward && m && m.to > m.from) { const a = Math.floor(m.from / L), b = Math.floor(m.to / L), full = a >= Pass.LEVELS; if (!full) h += '<div class="sh-xp" data-a="' + a + '" data-b="' + b + '"><b>' + (calm ? b : a) + '</b><i><u style="transform:scaleX(' + ((calm ? m.to : m.from) % L) / L + ')"></u></i><small>' + (b > a ? '¡Subes de nivel!' : 'Nivel') + '</small></div>'; }
    if (o.reward && r && r.to) h += '<div class="sh-rate ' + (r.to > r.from ? 'up' : r.to < r.from ? 'down' : 'same') + '"><span>Tu cromo</span><b>' + (calm ? r.to : r.from) + '</b><em>' + arrow(r.from, r.to) + '</em></div>'; return h ? '<div class="sh-extra">' + h + '</div>' : '';
  }
  function end(root, o, app) {
    if (!root) return; const rec = o.you >= 0 && o.stats && !(app.local && app.local.training) ? record(o.sport, o.rows, o.stats[o.you]) : null;
    if (rec) { const el = document.createElement('div'); el.className = 'sh-stamp'; el.innerHTML = '<b>¡NUEVO RÉCORD!</b><small>' + rec.name + ': ' + rec.v + '</small>'; const at = root.querySelector('.end-banner'); if (at) { at.appendChild(el); late(root, () => { el.classList.add('on'); if (!calm) setTimeout(() => { R.sfx('slam'); const j = J(); if (j) j.play(root, { translate: ['0 0', '0 5px', '0 -3px', '0 0'] }, 200); }, 300); }, 500); } }
    const xp = root.querySelector('.sh-xp'), m = app.xpMove, L = window.Pass ? Pass.LEVEL_XP : 1, rate = root.querySelector('.sh-rate'), r = app.rateMove; app.xpMove = app.rateMove = null;
    if (calm) return; root.querySelectorAll('.st-row, .tbl tr').forEach((el, i) => { el.style.setProperty('--i', i); el.classList.add('sh-row'); }); late(root, () => root.classList.add('sh-go')); if (rate && r) late(root, () => { const b = rate.querySelector('b'); Detail.roll(b, r.from, r.to, 700); rate.classList.add('on'); }, 700);
    if (xp && m) late(root, () => fill(xp, m, L), 500);
    tv(root, app);
  }
  // La barra de nivel se llena; si llega al final revienta y sale el número nuevo en grande.
  function fill(el, m, L) {
    const u = el.querySelector('u'), b = el.querySelector('b'), a = Math.floor(m.from / L), z = Math.floor(m.to / L), up = z > a, j = J(); if (!j) { u.style.transform = 'scaleX(' + (m.to % L) / L + ')'; b.textContent = z; return; }
    const go = (f, t, ms, then) => { const an = u.animate([{ transform: 'scaleX(' + f + ')' }, { transform: 'scaleX(' + t + ')' }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); an.onfinish = then || null; }; go((m.from % L) / L, up ? 1 : (m.to % L) / L, 750, () => { if (!up || !el.isConnected) return; j.burst(u.parentNode, ['#ffd34d', '#1b86ff', '#fff'], 18); R.sfx('level'); el.classList.add('boom'); b.textContent = z; j.play(b, { scale: [0.4, 2.3, 1] }, 620); go(0, (m.to % L) / L, 500); });
  }
  // Mejor jugada en una tele pequeña: es lo mismo que se está repitiendo detrás, así que no cuesta otro dibujo.
  function tv(root, app) {
    const src = document.getElementById('cv'); if (!app.replay || !src || light() || innerWidth <= innerHeight || innerHeight < 620) return; const box = document.createElement('div'); box.className = 'sh-tv'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = '<canvas width="384" height="216"></canvas><span>REPETICIÓN</span>'; const at = root.querySelector('.end-score'); if (!at) return; at.after(box); const o = document.getElementById('overlay'); o.classList.add('with-tv');
    const c = box.firstChild, x = c.getContext('2d'); let n = 0; const step = () => { if (!c.isConnected || !app.replay) { o.classList.remove('with-tv'); return; } if (n++ % 2 === 0) { const r = min(src.width / 16, src.height / 9); x.drawImage(src, (src.width - r * 16) / 2, (src.height - r * 9) / 2, r * 16, r * 9, 0, 0, 384, 216); } requestAnimationFrame(step); }; requestAnimationFrame(step);
  }

  // ---- mientras se busca rival, tu personaje calienta
  function warm(cv, look, sport) {
    if (!cv) return; const x = cv.getContext('2d'), acts = sport === 'football' ? ['juggle', 'stretch', 'runin'] : sport === 'race' || sport === 'turbo' ? ['keys', 'stretch', 'runin'] : sport === 'volley' ? ['set', 'stretch', 'runin'] : ['dribble', 'stretch', 'runin', 'spin'], t0 = now();
    const step = () => { if (!cv.isConnected) return; const t = now() - t0, k = Math.floor(t / 2.6), a = acts[k % acts.length], u = t % 2.6; let o = {}; if (!calm) { o = a === 'runin' ? { hands: [[-sin(t * 13) * 24, -58], [sin(t * 13) * 24, -58]], legs: [sin(t * 13) * 0.8, -sin(t * 13) * 0.8], bob: -abs(sin(t * 13)) * 7 } : Detail.pose(a, u + 0.5, sport); } x.clearRect(0, 0, cv.width, cv.height); const h = cv.height * 0.76; R.drawFigure(x, cv.width / 2, cv.height * 0.95, h, 0.4, look, t, Object.assign({ football: sport === 'football' }, o)); if (o.keys != null) Detail.over(x, { x: cv.width / 2, y: cv.height * 0.95, h }, o); if (calm) return; requestAnimationFrame(step); }; step();
  }

  window.Show = { vs, drop, shake, pop, flames, tick, wave, confetti, after, decides, winner, pace, record, extras, end, warm, get slow() { return slowT > 0; }, reset() { slowT = 0; was = null; } };
})();
