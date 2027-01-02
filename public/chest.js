/* Abrir un cofre o un regalo: tiembla, se abre de golpe y sale lo que hay dentro. Un toque lo adelanta. */
(function () {
  'use strict';
  const { app, $, esc, R } = Game, TAU = Math.PI * 2, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, BURST = 1.25, OUT = 1.9;
  // Colores de cada caja: cuerpo, tapa, borde y luz.
  const SKIN = { small: ['#7a3fc4', '#a96cf0', '#ffd34d', '#c79bff'], epic: ['#a81440', '#f0486f', '#ffd34d', '#ffd34d'], day: ['#1a5fc0', '#4b9bff', '#ffe27a', '#7fd0ff'], gift: ['#d81f3f', '#ff4d6a', '#ffffff', '#ffb0bd'] };
  // La luz avisa de lo que viene: azul normal, verde bueno, morado muy bueno y dorado de lo mejor.
  const GLOW = ['#7fc4ff', '#62f08a', '#c77bff', '#ffd02e'], tier = (o) => { const it = o.item, n = it ? it.price || 0 : o.coins || 0; return it ? (!n ? 2 : n >= 1200 ? 3 : n >= 600 ? 2 : n >= 280 ? 1 : 0) : n >= 800 ? 3 : n >= 400 ? 2 : n >= 150 ? 1 : 0; };
  const CRACKS = [[[-60, 72], [-48, 44], [-66, 20], [-40, -4], [-52, -22]], [[18, 72], [30, 50], [12, 30], [34, 8], [22, -20]], [[104, 30], [78, 22], [66, 40], [44, 26]], [[-104, 8], [-84, 2], [-74, 18], [-58, 8]]], HOLD = 0.66, WAIT = 4.5;
  let S = null, el = null, queue = [];
  function open(o) { queue.push(o); if (!S) next(); }
  function next() {
    const o = queue.shift(); if (!o) { S = null; if (el) { el.remove(); el = null; } const f = open.after; open.after = null; if (f) f(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'chest'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); el.addEventListener('click', tap); }
    const it = o.item, what = it ? it.name : o.coins ? o.coins + ' monedas' : o.text; S = { o, t: calm ? OUT : 0, at: performance.now(), bang: false, art: null, dust: [], shown: false, glow: GLOW[tier(o)], tie: o.skin === 'gift' && !calm ? 0 : -1, free: 0, pay: 0 };
    el.setAttribute('aria-label', o.title); el.className = ''; el.innerHTML = '<canvas aria-hidden="true"></canvas><p class="ch-top"><b>' + esc(o.title) + '</b>' + (queue.length ? '<small>Quedan ' + (queue.length + 1) + '</small>' : '') + '</p>' + (o.skin === 'gift' ? '<p class="ch-tie">Toca el lazo para desatarlo</p>' : '') + '<div class="ch-got" aria-live="polite"><small>' + esc(it ? (Shop.CATS[it.cat || it.slot] || {}).one || '' : '') + '</small><h2>' + esc(what) + '</h2>' + (o.note ? '<p>' + esc(o.note) + '</p>' : '') + '<div>' + (o.wear ? '<button type="button" class="btn" data-ch="wear">Ponérmelo</button>' : '') + '<button type="button" class="btn primary" data-ch="ok">' + (queue.length ? 'Siguiente' : '¡Genial!') + '</button></div></div>';
    const cv = document.createElement('canvas'); cv.width = cv.height = 220; if (it) { cv.className = 'pass-ico'; cv.dataset.art = it.key; if (it.cat && it.cat !== 'title' && Game.shop) try { Game.shop.thumb(cv); } catch (e) { Cosmetics.icon(cv, it); } else Cosmetics.icon(cv, Object.assign({ slot: it.cat }, it)); } else Cosmetics.icon(cv, { coins: 1 }); S.art = cv;
    if (!calm) R.sfx('ui'); requestAnimationFrame(frame);
  }
  function tap(e) {
    if (!S) return; if (loosen()) return; const b = e.target.closest('[data-ch]'); if (b) { if (b.dataset.ch === 'wear') { S.o.wear(); } next(); return; } if (S.t < BURST) S.t = BURST; else if (S.t < OUT) S.t = OUT;
  }
  // Un regalo no se abre solo: el lazo lo desatas tú (si no lo tocas, se suelta al rato).
  function loosen() { if (!S || S.tie < 0 || S.free) return false; S.free = 0.001; S.t = Math.max(S.t, HOLD); el.classList.remove('tied'); R.sfx('whoosh', 0.9); return true; }
  document.addEventListener('keydown', (e) => { if (!S || (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'Escape')) return; if (S.t >= OUT && e.target.closest && e.target.closest('[data-ch]') && e.code !== 'Escape') return; e.preventDefault(); e.stopPropagation(); if (loosen()) return; if (S.t < BURST) S.t = BURST; else next(); }, true);
  function box(x, k, lid, gift, bow) { // bow: cuánto se ha desatado el lazo // cuerpo y tapa; `lid` 0 cerrada, 1 abierta del todo
    const [a, b, c] = k; const body = x.createLinearGradient(0, -70, 0, 70); body.addColorStop(0, b); body.addColorStop(1, a);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 74, 122, 15, 0, 0, TAU); x.fill();
    if (lid > 0) { x.fillStyle = '#fff6cf'; x.fillRect(-92, -34, 184, 20); }
    x.fillStyle = body; x.beginPath(); x.roundRect(-104, -22, 208, 94, 10); x.fill(); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(-104, 40, 208, 32);
    x.fillStyle = c; if (gift) x.fillRect(-17, -22, 34, 94); else { x.fillRect(-104, -22, 208, 11); for (const g of [-88, 70]) x.fillRect(g, -22, 18, 94); }
    x.save(); x.translate(0, -22 - lid * 96); x.rotate(lid * (gift ? 0.5 : -0.35)); x.translate(lid * (gift ? 90 : -40), 0); const top = x.createLinearGradient(0, -62, 0, 0); top.addColorStop(0, '#ffffff'); top.addColorStop(0.12, b); top.addColorStop(1, a); x.fillStyle = top;
    x.beginPath(); if (gift) x.roundRect(-112, -34, 224, 38, 8); else { x.moveTo(-108, 3); x.lineTo(-108, -18); x.quadraticCurveTo(-104, -66, -52, -66); x.lineTo(52, -66); x.quadraticCurveTo(104, -66, 108, -18); x.lineTo(108, 3); x.closePath(); } x.fill(); x.fillStyle = c;
    if (gift) { const u = bow || 0; x.globalAlpha = 1 - u; x.fillRect(-17, -34, 34, 38); x.translate(0, -u * 120); for (const g of [-1, 1]) { x.save(); x.translate(g * u * 70, 0); x.rotate(g * u * 1.5); x.beginPath(); x.moveTo(0, -36); x.quadraticCurveTo(g * 18, -84, g * 52, -70); x.quadraticCurveTo(g * 60, -40, 0, -36); x.fill(); x.restore(); } x.beginPath(); x.arc(0, -40, 11, 0, TAU); x.fill(); }
    else { x.fillRect(-108, -8, 216, 11); for (const g of [-88, 70]) x.fillRect(g, -64, 18, 66); x.beginPath(); x.roundRect(-19, -16, 38, 42, 7); x.fill(); x.fillStyle = '#5a3200'; x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.fill(); x.fillRect(-2.5, 0, 5, 14); } x.restore();
  }
  // Grietas de luz que crecen mientras tiembla.
  function crack(x, u) { x.save(); x.beginPath(); x.roundRect(-104, -22, 208, 94, 10); x.clip(); x.lineJoin = x.lineCap = 'round'; for (const [w, c, a] of [[13, S.glow, 0.45], [4, '#fffbe6', 1]]) { x.strokeStyle = c; x.globalAlpha = a; x.lineWidth = w * (0.4 + u * 0.6); x.beginPath(); CRACKS.forEach((p, i) => { const n = Math.min(1, Math.max(0, u * 1.9 - i * 0.28)) * (p.length - 1); if (n <= 0) return; x.moveTo(p[0][0], p[0][1]); for (let j = 1; j <= Math.ceil(n); j++) { const q = Math.min(1, n - j + 1), a0 = p[j - 1], b0 = p[j]; x.lineTo(a0[0] + (b0[0] - a0[0]) * q, a0[1] + (b0[1] - a0[1]) * q); } }); x.stroke(); } x.restore(); }
  function frame(now) {
    if (!S || !el) return; const dt = Math.min(0.05, (now - S.at) / 1000); S.at = now; S.t += dt;
    if (S.tie >= 0) { if (!S.free) { if (S.t > HOLD) { S.t = HOLD; S.tie += dt; if (!S.told) { S.told = true; el.classList.add('tied'); } if (S.tie > WAIT) loosen(); } } else S.free = Math.min(1, S.free + dt * 2.6); }
    const t = S.t, cv = el.firstChild, w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const x = cv.getContext('2d'), k = SKIN[S.o.skin] || SKIN.small, z = Math.min(w / 520, h / 620), cy = h * (h < 520 ? 0.37 : 0.43); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    const up = Math.max(0, Math.min(1, (t - BURST) / 0.5)), ease = 1 - Math.pow(1 - up, 3);
    if (t >= BURST && !S.bang) { S.bang = true; R.sfx(S.o.skin === 'epic' ? 'level' : 'win'); if (!calm) for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 260 + Math.random() * 560; S.dust.push({ x: 0, y: -30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 9, c: [S.glow, '#ffd34d', S.glow, '#fff', '#ff4d8d'][i % 5], s: 5 + Math.random() * 7 }); } if (navigator.vibrate && !calm) try { navigator.vibrate(40); } catch (e) { /* da igual */ } }
    x.save(); x.translate(w / 2, cy); x.scale(z, z);
    if (up > 0) { x.save(); x.translate(0, -95 * ease); x.rotate(calm ? 0.2 : t * 0.35); for (let i = 0; i < 14; i++) { x.rotate(TAU / 14); const g = x.createLinearGradient(0, 0, 0, -430); g.addColorStop(0, S.glow); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = 0.42 * ease; x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(-44, -430); x.lineTo(44, -430); x.fill(); } x.restore(); }
    else { const g = x.createRadialGradient(0, 0, 20, 0, 0, 260); g.addColorStop(0, t > 0.5 ? S.glow : k[3]); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = Math.min(0.95, 0.16 + 0.75 * (t / BURST)); x.fillStyle = g; x.fillRect(-300, -300, 600, 600); x.globalAlpha = 1; }
    // Cae, rebota y tiembla cada vez más hasta que se abre.
    const fall = Math.min(1, t / 0.32), hop = t < 0.32 ? -(1 - fall * fall) * 420 : -Math.abs(Math.sin((t - 0.32) * 9)) * Math.max(0, 26 - (t - 0.32) * 60), shiver = t > 0.6 && t < BURST ? (t - 0.6) / (BURST - 0.6) : 0;
    x.save(); x.translate(Math.sin(t * 62) * 7 * shiver, 80 + hop + ease * 40); x.rotate(Math.sin(t * 48) * 0.05 * shiver); const q = t < BURST ? 1 + shiver * 0.08 : 1; x.scale(q, q * (t < 0.42 && t > 0.3 ? 0.9 : 1)); x.globalAlpha = 1 - ease * 0.0; box(x, k, ease, S.o.skin === 'gift', S.free); if (!ease && shiver > 0) crack(x, shiver); x.restore();
    if (up > 0) { const b = Math.sin(Math.min(1, up) * Math.PI * 0.5), pop = 1 + Math.sin(up * Math.PI) * 0.28, y = 40 - 150 * ease + (calm || up < 1 ? 0 : Math.sin(t * 2.6) * 6); x.save(); x.translate(0, y); x.scale(b * pop * (calm || up >= 1 && t > BURST + 1.5 ? 1 : Math.cos(Math.min(1, (t - BURST) / 1.5) ** 0.6 * TAU * 2)), b * pop); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 18; x.drawImage(S.art, -92, -92, 184, 184); x.restore(); }
    // Las monedas salen en chorro y cada una suena un poco más aguda.
    if (S.o.coins && !calm && t > BURST + 0.1 && S.pay < 16 && t > BURST + 0.1 + S.pay * 0.055) { const a = -Math.PI / 2 + Math.sin(S.pay * 2.4) * 0.55, v = 620 + (S.pay * 97) % 260; S.dust.push({ x: 0, y: -40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: S.pay, s: 24, coin: 1 }); if (S.pay % 2 === 0) R.sfx('coin', { force: 0.9, step: S.pay }); S.pay++; }
    for (const p of S.dust) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 8; x.save(); x.translate(p.x, p.y); if (p.coin) { x.scale(Math.cos(p.r), 1); x.fillStyle = '#b36b00'; x.beginPath(); x.arc(0, 2, p.s / 2, 0, TAU); x.fill(); x.fillStyle = '#ffcf33'; x.beginPath(); x.arc(0, 0, p.s / 2, 0, TAU); x.fill(); x.fillStyle = '#fff0a8'; x.beginPath(); x.arc(0, 0, p.s / 3.4, 0, TAU); x.fill(); } else { x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); } x.restore(); } S.dust = S.dust.filter((p) => p.y < 500); x.restore();
    if (t >= BURST && t < BURST + 0.16 && !calm) { x.fillStyle = 'rgba(255,255,255,' + 0.6 * (1 - (t - BURST) / 0.16) + ')'; x.fillRect(0, 0, w, h); }
    if (t >= OUT && !S.shown) { S.shown = true; el.classList.add('done'); const b = el.querySelector('[data-ch="ok"]'); if (b) b.focus({ preventScroll: true }); }
    if (!(calm && S.shown)) requestAnimationFrame(frame); else setTimeout(() => S && requestAnimationFrame(frame), 250);
  }
  window.Chest = { box, SKIN, open, tier, get busy() { return !!S; } };
})();
