/* Portada: cosas escondidas que reaccionan al tocarlas (los balones del suelo y el muñeco de nieve) y el choque de manos
   cuando entra un amigo. Los adornos viven en el fondo guardado de Venue: mientras uno se mueve, se quita de allí y se pinta aquí. */
(function () {
  'use strict';
  const R = window.R, TAU = Math.PI * 2, { sin, cos, abs, min, max, hypot, PI } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (u) => u * u * (3 - 2 * u);
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), now = () => performance.now() / 1000;
  const app = () => window.Game.app.customization;
  const FLY = 1, DROP = 0.42, BACK = 1.5, THROW = 0.28, SNOW = 0.42, LIE = 3, UP = 0.6;
  const busy = new Map(); let map = null, made = [], hand = { x: 0, y: 0 };

  // ------------------------------------------------ balones: al aro (o a la portería) de enfrente y de vuelta a su sitio
  function shoot(i) {
    const b = map.balls[i], far = b.x < map.w / 2 ? 1 : 0, aim = map.kind === 'beach' ? { x: map.w - b.x, y: b.y } : map.goals[far]; busy.set('b' + i, { t0: now(), b, aim, kind: map.kind, good: map.kind !== 'ball' || Math.random() < 0.8, step: 0 }); R.sfx('whoosh');
  }
  function arrive(o) {
    if (o.kind === 'beach') { R.sfx('bounce'); return; } if (!o.good) { R.sfx('rim_clank'); made = []; return; }
    R.sfx(o.kind === 'soccer' ? 'goal_horn' : 'swish'); const n = now(); made = made.filter((t) => n - t < 9).concat(n); if (made.length >= 3) { made = []; R.sfx('win'); if (!window.Dances || Dances.own() || !app().dance) Detail.do('wave'); else Dances.toggle(); } // tres seguidas: tu personaje lo celebra
  }
  function ballAt(o, t) { // dónde está el balón a los `t` segundos: [x, y, giro, terminado]
    const { b, aim } = o, side = aim.x > b.x ? 1 : -1, high = min(b.y, aim.y) - (o.kind === 'soccer' ? 20 : map.h * 0.16), drop = o.kind === 'beach' ? 0 : DROP;
    if (t < FLY) { const u = t / FLY, top = mix(b.y, aim.y, u), lift = (mix(b.y, aim.y, 0.5) - high) * 4 * u * (1 - u); return [mix(b.x, aim.x, u), top - lift, side * t * 9]; }
    if (o.step < 1) { o.step = 1; arrive(o); } t -= FLY; const low = o.kind === 'beach' ? b.y : aim.floor - b.r, out = o.good ? 0 : -side * 46;
    if (t < drop) { const u = t / drop; return [aim.x + out * u, o.good ? mix(aim.y, low, u * u) : aim.y - sin(u * PI * 0.75) * 34 + (low - aim.y) * u * u, side * (FLY * 9 + t * 3)]; }
    if (o.step < 2) { o.step = 2; R.sfx('bounce'); } t -= drop; if (t >= BACK) return null; const u = ease(t / BACK), hop = abs(cos(t * 5.2)) * 46 * Math.exp(-t * 2.8) * (t < 0.3 ? sin(t / 0.3 * PI / 2) : 1);
    return [mix(aim.x + out, b.x, u), mix(low, b.y, u) - hop, side * (FLY * 9 - t * 10)];
  }

  // ------------------------------------------------ muñeco de nieve: le tiras una bola, se le cae la cabeza y se la vuelve a poner
  function snowball() { busy.set('s', { t0: now(), from: null, step: 0 }); Detail.do('throw', hand.x > map.man.x); }
  function man(x, o, t) {
    const m = map.man, k = m.k, hit = t - THROW - SNOW, side = 1; if (hit > LIE + UP) return false; if (hit > 0 && !o.step) { o.step = 1; R.sfx('smack'); }
    if (hit > LIE && o.step < 2) { o.step = 2; R.sfx('boing'); } const cut = (rects) => { x.beginPath(); for (const r of rects) x.rect(...r); x.clip(); };
    x.save(); x.translate(m.x, m.y); x.scale(k, k); x.save(); cut([[-90, -79, 180, 100], [-90, -140, 70, 61], [20, -140, 70, 61]]); m.draw(x); x.restore();
    let a = 0, b = 0, r = 0; if (hit > 0) { const u = clamp(hit / 0.55, 0, 1), lie = side * 58; a = lie * u; b = 78 * u * u - sin(u * PI) * 26; r = side * 1.75 * u; if (u === 1) { const q = min(1, (hit - 0.55) * 2.4); a += side * 14 * ease(q); r += side * 0.5 * ease(q); } if (hit > LIE) { const q = ease(min(1, (hit - LIE) / UP)); a = mix(a, 0, q); b = mix(b, 0, q) - sin(q * PI) * 40; r = mix(r, 0, q); } }
    x.save(); x.translate(a, b - 92); x.rotate(r); x.translate(0, 92); cut([[-20, -150, 40, 71]]); m.draw(x); x.restore();
    if (hit > 0 && hit < 0.6) { x.fillStyle = '#fff'; x.globalAlpha = 1 - hit / 0.6; for (let i = 0; i < 12; i++) { const q = i * 2.4, v = 50 + (i * 37) % 60; x.beginPath(); x.arc(cos(q) * v * hit, -92 + sin(q) * v * hit + 190 * hit * hit, 3.6 - (i % 3), 0, TAU); x.fill(); } x.globalAlpha = 1; } x.restore();
    if (hit <= 0 && t > THROW) { if (!o.from) { o.from = { x: hand.x, y: hand.y }; R.sfx('whoosh'); } const u = (t - THROW) / SNOW, px = mix(o.from.x, m.x, u), py = mix(o.from.y, m.y - 92 * k, u) - sin(u * PI) * 46; x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 7.5 * k + 1, 0, TAU); x.fill(); x.fillStyle = 'rgba(90,140,205,.3)'; x.beginPath(); x.arc(px + 1.5, py + 2, 5 * k, 0, TAU); x.fill(); }
    return true;
  }

  // ------------------------------------------------ qué hay en cada punto y qué está fuera de su sitio
  function at(px, py) { if (calm || !map) return null; for (let i = 0; i < map.balls.length; i++) { const b = map.balls[i]; if (hypot(px - b.x, py - b.y) < max(24, b.r * 1.5) && !busy.has('b' + i)) return 'b' + i; } const m = map.man; if (m && !busy.has('s') && abs(px - m.x) < 34 * m.k && py < m.y + 6 && py > m.y - 114 * m.k) return 's'; return null; }
  function tap(px, py) { const k = at(px, py); if (!k) return false; if (k === 's') snowball(); else shoot(+k[1]); return true; }
  // `key` entra en la clave del fondo: si cambia, Venue lo vuelve a pintar sin lo que está en movimiento.
  function sync(o) { map = window.Venue && Venue.spots(o); if (!map) { busy.clear(); return ''; } /* en pantalla estrecha no hay adornos */ for (const [k, q] of busy) if ((k !== 's' && !map.balls[+k[1]]) || (k === 's' && !map.man) || (q.kind && q.kind !== map.kind)) busy.delete(k); return [...busy.keys()].join(); }
  function paint(x) { const n = now(); for (const [k, o] of busy) { if (k === 's') { if (!man(x, o, n - o.t0)) busy.delete(k); continue; } const p = ballAt(o, n - o.t0); if (!p) busy.delete(k); else Venue.orb(x, p[0], p[1], o.b.r, o.kind, p[2]); } }

  // ------------------------------------------------ choque de manos: al entrar alguien nuevo en tu grupo
  let code = null, seen = new Set(), five = null;
  function arrivals(party, ids) { // ids: yo primero
    const c = party ? party.code : null; let who = null; if (c && c === code) who = ids.slice(1).find((id) => !seen.has(id)); else if (c && ids.length > 1) who = ids[1]; code = c; seen = new Set(ids);
    if (who != null && ids.length < 6 && !calm) five = { id: who, t0: now() + 0.35, hit: false }; if (five && (!c || !seen.has(five.id) || now() - five.t0 > 1.6)) five = null; return five;
  }
  function meet(a, b) { // cuánto se acercan los dos y hacia dónde mira cada uno
    const t = now() - five.t0; if (t < 0) return null; const on = ease(clamp(min(t, 1.6 - t) / 0.35, 0, 1)), side = b.x > a.x ? 1 : -1, gap = max(0, abs(b.x - a.x) - (a.h + b.h) * 0.31) * side; if (t > 0.42 && !five.hit) { five.hit = true; R.sfx('smack'); }
    return { on, me: gap * 0.4 * on, you: -gap * 0.6 * on, side, flash: t > 0.42 && t < 0.8 ? (t - 0.42) / 0.38 : -1 };
  }
  function flash(x, px, py, r, u) { x.save(); x.translate(px, py); x.globalAlpha = 1 - u; x.strokeStyle = '#ffe14d'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + 0.2, a = r * (0.3 + u * 0.5), b = r * (0.55 + u * 0.75); x.moveTo(cos(q) * a, sin(q) * a); x.lineTo(cos(q) * b, sin(q) * b); } x.stroke(); x.restore(); }

  window.Toys = { sync, paint, at, tap, arrivals, meet, flash, hand: (x, y) => { hand.x = x; hand.y = y; }, get on() { return busy.size > 0; }, get map() { return map; }, away: (k) => busy.has(k) };
})();
