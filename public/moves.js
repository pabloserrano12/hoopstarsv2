/* Jugadas que se tienen que notar: el superpoder alley-oop, el auto alley-oop, el fuego de la racha, el cambio entre las piernas y lo que dice el medidor del tiro.
   La simulación (sim.js) decide lo que pasa; aquí solo se pinta. */
(function () {
  'use strict';
  const R = window.R, W = Sim.W, H = Sim.H, FLOOR = Sim.FLOOR, PH = Sim.PH, HY = Sim.HOOP_Y, TAU = Math.PI * 2, { min, max, sin, cos, abs, PI } = Math;
  const clamp = (v, a, b) => min(b, max(a, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  // El fuego y el alley-oop van del color del efecto del aro que lleve cada cual.
  const colorOf = (info) => { const c = (info && info.customization) || {}, a = info && info.animations; return c.fxColor || Sim.animationPack(a && a.pack).accent || '#ff8a1a'; };
  const rgb = (hex) => { const n = parseInt(String(hex).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (hex, to, k) => { const a = rgb(hex), b = rgb(to); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join() + ')'; };
  const rgba = (hex, o) => 'rgba(' + rgb(hex).join() + ',' + o + ')';
  const calm = () => R.opts.flash === false;

  // ------------------------------------------------ fuego
  // Una lengua de fuego es siempre el mismo dibujo, hecho una vez por color y luego estirado.
  const flames = new Map();
  function flame(col) {
    let c = flames.get(col); if (c || typeof document === 'undefined') return c; if (flames.size > 12) flames.clear(); c = document.createElement('canvas'); c.width = 256; c.height = 384; const x = c.getContext('2d');
    const tongue = (k, fill) => { x.fillStyle = fill; x.beginPath(); x.moveTo(128, 370 - 350 * k); x.bezierCurveTo(128 + 26 * k, 370 - 230 * k, 128 + 118 * k, 370 - 170 * k, 128 + 92 * k, 370 - 62 * k); x.bezierCurveTo(128 + 74 * k, 384, 128 - 74 * k, 384, 128 - 92 * k, 370 - 62 * k); x.bezierCurveTo(128 - 112 * k, 370 - 150 * k, 128 - 40 * k, 370 - 200 * k, 128, 370 - 350 * k); x.fill(); };
    x.filter = 'blur(9px)'; const g = x.createLinearGradient(0, 20, 0, 370); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.35, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0.95)); tongue(1, g); x.filter = 'blur(5px)'; tongue(0.66, mix(col, '#ffffff', 0.45)); tongue(0.36, '#ffffff');
    flames.set(col, c); return c;
  }
  function burn(ctx, col, x, y, w, h, t, n, seed) {
    const im = flame(col); if (!im) return; ctx.save();
    for (let i = 0; i < n; i++) { ctx.globalCompositeOperation = i % 3 ? 'source-over' : 'lighter'; const u = (t * (1.5 + (i % 3) * 0.35) + i * 0.618 + (seed || 0)) % 1, px = x + ((i + 0.5) / n - 0.5) * w + sin(t * 7 + i * 2.1) * 3, k = (0.55 + ((i * 37) % 10) / 16) * (1 - u * 0.45), hh = h * k, ww = w / n * 4.2 * k; ctx.globalAlpha = 0.95 * min(1, u * 5) * (1 - u); ctx.drawImage(im, px - ww / 2, y - hh - u * h * 0.5, ww, hh); }
    ctx.restore();
  }
  // Detrás de quien está en llamas; el balón que lleva también arde.
  function hotBack(ctx, p, info, t) { if (!p.ho) return; const c = colorOf(info), k = info.size || 1; ctx.save(); ctx.globalAlpha = 0.4; const g = ctx.createRadialGradient(p.x, FLOOR + 4, 2, p.x, FLOOR + 4, 62 * k); g.addColorStop(0, rgba(c, 0.9)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.fillRect(p.x - 64 * k, FLOOR - 14, 128 * k, 34); ctx.restore(); burn(ctx, c, p.x, p.y + 6, 66 * k, 128 * k, t, 10, 0); }
  function hotFront(ctx, p, info, t) { if (!p.ho) return; burn(ctx, colorOf(info), p.x, p.y + 8, 52 * (info.size || 1), 38 * (info.size || 1), t, 6, 0.4); }
  let tail = [];
  function hotBall(ctx, b, col, t) {
    if (!col) { if (tail.length) tail = []; return; } if (!tail.length || Math.hypot(tail[tail.length - 1].x - b.x, tail[tail.length - 1].y - b.y) > 5) tail.push({ x: b.x, y: b.y }); if (tail.length > 12) tail.shift();
    const im = flame(col); if (!im) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; tail.forEach((q, i) => { const k = (i + 1) / tail.length, s = 16 + 26 * k; ctx.globalAlpha = k * 0.5; ctx.drawImage(im, q.x - s / 2, q.y - s * 1.05, s, s * 1.5); }); ctx.restore(); void t;
  }

  // ------------------------------------------------ cambio entre las piernas
  // El balón pasa por debajo hacia atrás y vuelve: dos botes. Devuelve dónde está, visto desde el jugador.
  function crossPose(p) {
    const u = p.cr, two = u < 0.5 ? u * 2 : (u - 0.5) * 2, a = u < 0.5 ? [28, -40] : [-25, -36], b = u < 0.5 ? [-25, -36] : [28, -40], down = 1 - abs(two * 2 - 1), k = ease(two);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k + down * down * 29, front: u < 0.25 || u > 0.75, open: ease(min(1, min(u, 1 - u) * 6)) };
  }
  let swoosh = [];
  function crossTrail(ctx, b, on, col) { if (!on) { if (swoosh.length) swoosh.shift(); } else { swoosh.push({ x: b.x, y: b.y }); if (swoosh.length > 13) swoosh.shift(); } if (swoosh.length < 3) return; ctx.save(); ctx.lineCap = 'round'; for (let i = 1; i < swoosh.length; i++) { const k = i / swoosh.length; ctx.globalAlpha = k * 0.7; ctx.strokeStyle = i % 2 ? col : '#ffffff'; ctx.lineWidth = 2 + k * 8; ctx.beginPath(); ctx.moveTo(swoosh[i - 1].x, swoosh[i - 1].y); ctx.lineTo(swoosh[i].x, swoosh[i].y); ctx.stroke(); } ctx.restore(); }

  // ------------------------------------------------ posturas del alley-oop (las pide drawPlayer)
  function pose(p, side) {
    const ph = p.ss && p.ss.k === 'oop' ? p.ss.ph : '', u = p.ss ? p.ss.u || 0 : 0;
    if (ph === 'oop-smash') { const up = u < 0.72 ? ease(u / 0.5) : 1 - ease((u - 0.72) / 0.2); return { a1: 0.5 * up, a2: -0.5 * up, nh: [18 + 8 * (1 - up), -44 - 82 * up], fh: [6 + 10 * (1 - up), -46 - 80 * up] }; }
    if (ph === 'oop-fly') { const r = ease(u / 0.6); return { a1: 1.05 - 0.35 * r, a2: -0.95 + 0.3 * r, nh: [16 + 8 * r, -92 - 38 * r], fh: [-14 + 30 * r, -84 - 44 * r] }; }
    if (ph === 'oop-slam') return { a1: 0.95, a2: -0.75, nh: [24, -128 + 14 * u], fh: [18, -127 + 14 * u] };
    if (p.ao) { if (p.ao < 0.18 && p.gr) return { nh: [20, -112], fh: [8, -108], a1: 0.3, a2: -0.3 }; if (!p.gr) return { a1: 0.9, a2: -0.6, nh: [22, -124], fh: [8, -110] }; }
    void side; return null;
  }

  // ------------------------------------------------ la cinemática del superpoder
  let comet = [], cine = { id: 0, catchAt: -9, slamAt: -9, cx: W / 2, cy: H / 2, z: 1 }, sparks = [];
  function letters(ctx, text, x, y, size, col, u, tilt) {
    if (u <= 0) return; const pop = u < 0.16 ? 2.4 - 1.4 * out(u / 0.16) : 1 + (u - 0.16) * 0.06; ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || -0.06); ctx.scale(pop, pop); ctx.globalAlpha = min(1, u / 0.1); ctx.font = 'italic 900 ' + size + 'px "Barlow Condensed","Arial Black",Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(4,6,20,.55)'; ctx.fillText(text, 9, 11); ctx.lineWidth = size * 0.13; ctx.strokeStyle = '#070a1e'; ctx.strokeText(text, 0, 0); const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, mix(col, '#ffffff', 0.35)); g.addColorStop(1, col); ctx.fillStyle = g; ctx.fillText(text, 0, 0); ctx.restore();
  }
  function rays(ctx, x, y, col, t, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.5); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 620); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); for (let i = 0; i < 14; i++) { const q = i / 14 * TAU, w = i % 2 ? 0.09 : 0.15; ctx.moveTo(0, 0); ctx.lineTo(cos(q - w) * 640, sin(q - w) * 640); ctx.lineTo(cos(q + w) * 640, sin(q + w) * 640); } ctx.fill(); ctx.restore(); }
  function speed(ctx, b, col, t, dir, k) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const y = b.Y0 + ((i * 97.3) % 1000) / 1000 * (b.Y1 - b.Y0), len = 90 + (i * 53) % 240, w = b.X1 - b.X0 + 400, x = b.X0 - 200 + ((((i * 311 - dir * t * (1500 + (i % 5) * 420)) % w) + w) % w); ctx.globalAlpha = k * (0.18 + (i % 4) * 0.1); ctx.fillStyle = i % 3 ? col : '#ffffff'; ctx.fillRect(x, y, len, 1.5 + (i % 3)); } ctx.restore(); }
  // Pinta toda la jugada. Devuelve false cuando ya toca volver a la vista normal.
  function scene(ctx, v, dt, K) {
    const s = v.s, sp = s.sp, i = sp.p, p = s.p[i], info = v.info[i], t = v.t, hoop = Sim.HOOPS[sp.side], col = colorOf(info), ph = sp.ph, u = (p.ss && p.ss.u) || 0, dir = -hoop.dir, b = K.bounds(), f = R.fx;
    if (cine.id !== sp.id || t < cine.at - 1) { cine = { id: sp.id, at: t, catchAt: -9, slamAt: -9, smashAt: -9, jumpAt: -9, cx: W / 2, cy: H / 2, z: 1 }; comet = []; sparks = []; }
    const say = sp.sy > 0; if (ph === 'recover' && cine.slamAt < 0) cine.slamAt = t; if (ph === 'recover' && t - cine.slamAt > 0.62) return false;
    if (ph === 'oop-fly' && u >= 0.7 && cine.catchAt < 0) cine.catchAt = t;
    const flying = ph === 'oop-fly' || ph === 'oop-slam', slam = t - cine.slamAt, caught = t - cine.catchAt;
    // Cámara: cerca de quien la tira, abierta al correr, pegada en lo más alto y de golpe atrás al hundirla.
    const goal = say ? { x: p.x, y: p.y - 70, z: K.power } : ph === 'oop-smash' ? { x: p.x, y: p.y - 60, z: 1.75 } : ph === 'oop-run' ? { x: p.x + dir * 90, y: 320, z: 1.18 } : ph === 'oop-fly' ? { x: p.x + dir * 24, y: p.y - 74, z: u < 0.62 ? 1.35 : 2.05 } : ph === 'oop-slam' ? { x: hoop.cx - dir * 40, y: 270, z: 1.8 } : { x: hoop.cx - dir * 120, y: 300, z: 1.25 };
    const q = say ? 1 : 1 - Math.exp(-dt * (ph === 'recover' ? 9 : 7)); cine.cx += (goal.x - cine.cx) * q; cine.cy += (goal.y - cine.cy) * q; cine.z += (goal.z - cine.z) * q;
    ctx.save(); if (cine.z > 1.001) K.camTo(ctx, cine.cx, cine.cy, cine.z); const shake = f.shake > 0 && R.opts.shake ? f.shake : 0; if (shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    R.drawCourt(ctx, t, v.info, v.venue, s.md);
    // La pista se apaga y solo queda el color del efecto.
    const dark = say ? 0.42 : flying ? 0.78 : ph === 'recover' ? 0.5 * (1 - ease(slam / 0.6)) : 0.6; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = dark; ctx.fillStyle = mix(col, '#0b1036', 0.82); ctx.fillRect(b.X0, b.Y0, b.X1 - b.X0, b.Y1 - b.Y0); ctx.restore();
    const glow = ctx.createRadialGradient(hoop.cx, HY, 10, hoop.cx, HY, 330); glow.addColorStop(0, rgba(col, 0.42)); glow.addColorStop(1, rgba(col, 0)); ctx.fillStyle = glow; ctx.fillRect(hoop.cx - 340, HY - 340, 680, 680);
    if (ph === 'oop-run') speed(ctx, b, col, t, dir, 0.9); if (flying) rays(ctx, p.x, p.y - 74, col, t, caught >= 0 && caught < 5 ? 0.85 : 0.4);
    if (!say && ph !== 'oop-smash') letters(ctx, 'ALLEY', cine.cx - dir * 60, cine.cy - 92 / cine.z * 1.2, 132 / cine.z * 1.3, col, ph === 'oop-run' ? u * 0.8 : ph === 'oop-fly' && u < 0.6 ? 1 : 0, -0.07);
    if (ph === 'oop-fly' && u >= 0.7 || ph === 'oop-slam') letters(ctx, '¡OOP!', p.x - dir * 158, p.y - 100, 118, col, (caught >= 0 && caught < 5 ? caught : 0) + 0.02, 0.05);
    R.drawHoopBack(ctx, sp.side, f.boardBreak && f.boardBreak.side === sp.side && f.boardBreak.t < 1.05);
    // El balón es un cometa mientras va solo.
    const alone = s.b.h < 0 && ph !== 'recover' && !say; if (alone) { comet.push({ x: s.b.x, y: s.b.y }); if (comet.length > 22) comet.shift(); } else if (comet.length) comet.shift();
    const im = flame(col); if (comet.length > 1 && im) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; comet.forEach((c, n) => { const k = (n + 1) / comet.length, z = 26 + 60 * k; ctx.globalAlpha = 0.55 * k; ctx.drawImage(im, c.x - z / 2, c.y - z * 0.9, z, z * 1.3); }); ctx.restore(); }
    if (alone && s.b.y < K.top(cine) + 10) { const y = K.top(cine) + 24; ctx.save(); ctx.translate(clamp(s.b.x, b.X0 + 40, b.X1 - 40), y); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(12, 6); ctx.lineTo(-12, 6); ctx.fill(); ctx.restore(); }
    // La sombra de quien defiende, y el compañero que la tira.
    const mate = sp.mt >= 0 ? s.p[sp.mt] : null, foe = sp.d >= 0 ? s.p[sp.d] : null; if (foe) R.drawPlayer(ctx, foe, v.info[sp.d], t, { noTag: true, ball: s.b, out: {}, head: v.head });
    if (mate) { const up = ph === 'oop-run' && u < 0.45, hold = ph === 'oop-smash' && u > 0.72; R.drawPlayer(ctx, mate, v.info[sp.mt], t, { noTag: true, ball: s.b, out: {}, head: v.head, hands: up ? [[22, -122], [12, -120]] : hold ? [[18, -96], [10, -94]] : null }); }
    // El protagonista: ráfaga al correr, mortal hacia delante mientras sube y todo el fuego encima.
    if (!say && ph !== 'oop-smash') burn(ctx, col, p.x, p.y + 6, 74, flying ? 150 : 96, t, 11, 0.2);
    const spin = ph === 'oop-fly' && u < 0.68 ? ease(u / 0.68) * TAU * (p.f < 0 ? -1 : 1) : 0, hand = {}; ctx.save(); if (spin && !R.opts.group) { ctx.translate(p.x, p.y - 58); ctx.rotate(spin); ctx.translate(-p.x, -(p.y - 58)); }
    R.drawPlayer(ctx, p, info, t, { noTag: true, noShadow: flying, ball: s.b, out: hand, head: v.head }); ctx.restore();
    const ball = s.b.h === i && hand.h && !(spin && s.b.h < 0) ? Object.assign({}, s.b, { x: hand.h.x, y: hand.h.y }) : s.b; if (s.b.h === i && flying && im) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.drawImage(im, ball.x - 34, ball.y - 58, 68, 88); ctx.restore(); }
    R.drawBall(ctx, Object.assign({}, ball, { sp: 0 }), t, info && info.customization && info.customization.ball);
    R.drawHoopFront(ctx, sp.side, f.netT[sp.side] || 0); K.shards(ctx, f.boardBreak);
    // Golpe final: ondas, chispas y el fuego saliendo del aro.
    if (cine.slamAt > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let n = 0; n < 3; n++) { const k = clamp((slam - n * 0.07) / 0.5, 0, 1); if (k <= 0) continue; ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = n ? col : '#ffffff'; ctx.lineWidth = 16 * (1 - k) + 1; ctx.beginPath(); ctx.arc(hoop.cx, HY, 20 + out(k) * (300 + n * 110), 0, TAU); ctx.stroke(); } ctx.restore(); burn(ctx, col, hoop.cx, HY + 30, 150, 220 * (1 - slam), t, 12, 0.7); }
    if (!sparks.length && cine.slamAt > 0) sparks = Array.from({ length: 46 }, (_, n) => { const a = n * 2.39996, r = 180 + (n * 71) % 420; return { a, r, w: 2 + n % 4 }; });
    if (sparks.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; for (const k of sparks) { const d = out(slam / 0.55) * k.r, e = d - 26 * (1 - slam); ctx.globalAlpha = max(0, 1 - slam / 0.6); ctx.strokeStyle = k.w % 2 ? '#ffffff' : col; ctx.lineWidth = k.w; ctx.beginPath(); ctx.moveTo(hoop.cx + cos(k.a) * e, HY + sin(k.a) * e + slam * slam * 200); ctx.lineTo(hoop.cx + cos(k.a) * d, HY + sin(k.a) * d + slam * slam * 200); ctx.stroke(); } ctx.restore(); }
    if (say) R.drawPowerBubble(ctx, p, t);
    ctx.restore();
    // Fogonazo al cazarla: un instante en blanco, o más suave si se han quitado los destellos.
    if (caught >= 0 && caught < 0.12 && !calm()) { ctx.save(); ctx.globalAlpha = (1 - caught / 0.12) * 0.75; ctx.fillStyle = '#fff'; ctx.fillRect(b.X0, b.Y0, b.X1 - b.X0, b.Y1 - b.Y0); ctx.restore(); }
    K.bars(ctx, say ? 0 : 1);
    return true;
  }
  function onEvent(e, ctx, me) {
    const f = R.fx; if (e.e === 'cross') { R.sfx('dribble', 1); setTimeout(() => R.sfx('dribble', 0.9), 290); R.sfx('whoosh', 0.35); return; }
    if (e.e === 'oop_throw') { R.sfx(e.sup ? 'slam' : 'shot'); if (e.sup) { f.shake = 16; R.sfx('whoosh', 1); R.puff(e.x, FLOOR + 4, 16, 1.7); } return; }
    if (e.e === 'oop_jump') { R.sfx('boom'); R.sfx('whoosh', 1); f.shake = 9; R.puff(e.x, FLOOR + 4, 18, 1.9); return; }
    if (e.e === 'oop_catch') { if (e.sup) { f.stop = 0.16; R.sfx('smack'); R.sfx('zap'); } else { R.sfx('pick'); f.stop = 0.05; R.addText(e.x, e.y - 34, '¡ALLEY-OOP!', ctx.accent ? ctx.accent(e.p) || '#ffd34d' : '#ffd34d', 34); } return; }
    if (e.e === 'hot') { const c = (ctx.accent && ctx.accent(e.p)) || '#ff8a1a'; R.sfx('fire'); f.flash = 0.18; f.flashCol = c; R.addText(e.x, e.y - 46, '¡EN LLAMAS!', c, 46); return; }
    if (e.e === 'shot' && e.tm && me) { const c = e.tm === 'ok' ? (R.opts.cb ? '#3b9dff' : '#42d879') : R.opts.cb ? '#ffffff' : e.tm === 'soon' ? '#f4c542' : '#ff8a5a'; R.addText(e.x + 74, e.y - 150, e.tm === 'ok' ? 'PERFECTO' : e.tm === 'soon' ? 'PRONTO' : 'TARDE', c, 24); }
  }
  window.Moves = { colorOf, burn, hotBack, hotFront, hotBall, crossPose, crossTrail, pose, scene, onEvent };
})();
