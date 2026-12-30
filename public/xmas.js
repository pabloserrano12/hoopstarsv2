/* Decoración de Navidad: activa del 1 de diciembre al 31 de enero (hora del dispositivo).
   ?xmas=1 la fuerza y ?xmas=0 la quita, para probarla. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Xmas = factory();
})(this, function () {
  const TAU = Math.PI * 2;
  const COLORS = ['#ff4d5e', '#ffd34d', '#4be07a', '#4fc3ff', '#ff8ad0'];
  const inSeason = (date) => date.getMonth() === 11 || date.getMonth() === 0;
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('xmas') : null;
  const active = () => (forced === '1' ? true : forced === '0' ? false : inSeason(new Date()));

  function dot(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

  // Copos sin estado: su posición depende solo del tiempo. Se estampa siempre el mismo copo: 90 círculos sueltos por fotograma frenaban la gráfica.
  let flake = null;
  function snow(ctx, t, w, h, n, alpha) {
    if (!flake) { flake = document.createElement('canvas'); flake.width = flake.height = 256; dot(flake.getContext('2d'), 32, 32, 28, '#fff'); }
    ctx.save();
    for (let i = 0; i < n; i++) {
      const depth = (i % 3) + 1, speed = 14 + depth * 11, r = (0.7 + depth * 0.7) * 32 / 28;
      const x = ((i * 137.508 + Math.sin(t * 0.7 + i) * 14 * depth) % w + w) % w;
      const y = (i * 71.3 + t * speed) % (h + 12) - 6;
      ctx.globalAlpha = alpha * (0.45 + depth * 0.18);
      ctx.drawImage(flake, 0, 0, 64, 64, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Guirnalda de abeto con bombillas que parpadean y lazos en cada enganche.
  function garland(ctx, t, x0, x1, y, sag) {
    const spans = Math.max(1, Math.round((x1 - x0) / 190)), w = (x1 - x0) / spans;
    ctx.save(); ctx.lineCap = 'round';
    for (let s = 0; s < spans; s++) {
      const ax = x0 + s * w, at = (u) => ({ x: ax + w * u, y: y + Math.sin(u * Math.PI) * sag });
      ctx.lineWidth = 2.4;
      for (let c = 0; c < 3; c++) { // un trazo por color y tramo
        ctx.strokeStyle = ['#0f5c33', '#178048', '#22a35c'][c]; ctx.beginPath();
        for (let i = c; i <= 34; i += 3) { const p = at(i / 34); for (const [dx, dy] of [[-7, 6], [7, 6], [-5, -6], [6, -5]]) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + dx, p.y + dy); } }
        ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        const p = at(i / 6), color = COLORS[(s * 5 + i) % COLORS.length], on = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.9 + s);
        ctx.globalAlpha = on * 0.35; dot(ctx, p.x, p.y + 7, 9, color);
        ctx.globalAlpha = 1; dot(ctx, p.x, p.y + 7, 3.6, color); dot(ctx, p.x - 1, p.y + 6, 1.1, '#fff');
      }
    }
    for (let s = 0; s <= spans; s++) {
      const bx = x0 + s * w;
      ctx.fillStyle = '#e0243d';
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + d * 13, y - 8); ctx.lineTo(bx + d * 13, y + 6); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + d * 9, y + 18); ctx.lineTo(bx + d * 2, y + 17); ctx.closePath(); ctx.fill();
      }
      dot(ctx, bx, y, 4, '#ff6b7c');
    }
    ctx.restore();
  }

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  }

  // Abeto adornado; (x, y) es el centro de su base.
  function tree(ctx, t, x, y, h) {
    const w = h * 0.62;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, h * 0.045, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4020'; ctx.fillRect(x - h * 0.045, y - h * 0.13, h * 0.09, h * 0.13);
    [[0.10, 0.50, 1], [0.32, 0.70, 0.78], [0.53, 0.88, 0.55]].forEach(([b, top, k], tier) => {
      const by = y - h * b, ty = y - h * top, half = w * k / 2;
      const g = ctx.createLinearGradient(x - half, 0, x + half, 0); g.addColorStop(0, '#2bab62'); g.addColorStop(1, '#0d5531');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + half, by); ctx.quadraticCurveTo(x, by + h * 0.06, x - half, by); ctx.closePath(); ctx.fill();
      // cinta dorada y bolas
      ctx.strokeStyle = 'rgba(255,211,77,.9)'; ctx.lineWidth = Math.max(1, h * 0.012);
      ctx.beginPath(); ctx.moveTo(x - half * 0.72, by - h * 0.05); ctx.quadraticCurveTo(x, by + h * 0.01, x + half * 0.55, by - h * 0.11); ctx.stroke();
      for (let i = 0; i < 4 - tier; i++) {
        const bx = x + (i - (3 - tier) / 2) * half * 0.46, yy = by - h * (0.035 + (i % 2) * 0.05), color = COLORS[(i + tier * 2) % COLORS.length];
        ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2.5 + i + tier * 2); dot(ctx, bx, yy, h * 0.05, color);
        ctx.globalAlpha = 1; dot(ctx, bx, yy, h * 0.024, color);
      }
    });
    ctx.fillStyle = '#ffe27a'; ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 12 + Math.sin(t * 3) * 4; star(ctx, x, y - h * 0.9, h * 0.075);
    ctx.restore();
  }

  function gift(ctx, x, y, s, box, ribbon) {
    ctx.fillStyle = box; ctx.fillRect(x - s / 2, y - s * 0.8, s, s * 0.8);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + s * 0.2, y - s * 0.8, s * 0.3, s * 0.8);
    ctx.fillStyle = ribbon; ctx.fillRect(x - s * 0.08, y - s * 0.8, s * 0.16, s * 0.8); ctx.fillRect(x - s / 2, y - s * 0.86, s, s * 0.14);
    ctx.strokeStyle = ribbon; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - s * 0.14, y - s * 0.96, s * 0.14, s * 0.09, 0.4, 0, TAU); ctx.ellipse(x + s * 0.14, y - s * 0.96, s * 0.14, s * 0.09, -0.4, 0, TAU); ctx.stroke();
  }

  function santaHat(ctx, x, y, r) {
    ctx.fillStyle = '#e0243d'; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x - r * 0.2, y - r * 1.9, x + r * 1.35, y - r * 0.55); ctx.quadraticCurveTo(x + r * 0.5, y - r * 0.7, x + r, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 1.1, y - r * 0.2, r * 2.2, r * 0.42);
    dot(ctx, x + r * 1.35, y - r * 0.55, r * 0.34, '#fff');
  }

  // Montoncitos de nieve a lo largo de una línea.
  function drift(ctx, w, y, h) {
    ctx.fillStyle = '#f4faff'; ctx.beginPath(); ctx.moveTo(0, y + h);
    ctx.lineTo(0, y);
    for (let x = 0, i = 0; x < w; x += 60, i++) ctx.quadraticCurveTo(x + 30, y - 4 - (i * 7) % 9, x + 60, y);
    ctx.lineTo(w + 60, y + h); ctx.closePath(); ctx.fill();
  }

  // Los adornos de la pista se guardan dibujados y se renuevan unas ocho veces por segundo: solo parpadean las luces.
  let room = null;
  function court(ctx, t, b, k, floor, mid) {
    const y0 = 150, h = floor - 30 - y0, key = [b.X0, b.X1, k, floor, mid].join();
    if (!room) room = { c: document.createElement('canvas'), at: -1 };
    if (room.key !== key || t < room.at || t - room.at > 0.12) {
      const c = room.c, w = Math.ceil((b.X1 - b.X0) * k), hh = Math.ceil(h * k); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
      const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, hh); g.setTransform(k, 0, 0, k, -b.X0 * k, -y0 * k); room.key = key; room.at = t;
      tree(g, t, 250, floor - 56, 112); tree(g, t + 2, 710, floor - 56, 112); tree(g, t + 4, mid, floor - 56, 150);
      for (const [x, s, box, rib] of [[205, 24, '#e0243d', '#ffd34d'], [293, 18, '#1b86ff', '#ffffff'], [432, 22, '#22a35c', '#ff4d5e'], [530, 28, '#e0243d', '#ffffff'], [668, 19, '#8a4bd6', '#ffd34d'], [755, 25, '#1b86ff', '#ffd34d']]) gift(g, x, floor - 52, s, box, rib);
      garland(g, t, b.X0, b.X1, 180, 18);
    }
    ctx.drawImage(room.c, b.X0, y0, room.c.width / k, room.c.height / k);
  }

  // ---- menú y party ----
  function initPage() {
    if (!active()) return;
    document.body.classList.add('xmas');
    const logo = document.querySelector('.lb-logo');
    if (logo && logo.firstChild && logo.firstChild.nodeType === 3) {
      const text = logo.firstChild.textContent;
      const first = document.createElement('i'); first.className = 'xmas-h'; first.textContent = text.charAt(0);
      logo.firstChild.textContent = text.slice(1); logo.insertBefore(first, logo.firstChild);
      const hat = document.createElement('canvas'); hat.width = 90; hat.height = 66; first.appendChild(hat);
      santaHat(hat.getContext('2d'), 34, 56, 27);
      logo.insertAdjacentHTML('afterend', '<div class="xmas-greeting">❄ ¡Felices fiestas! ❄</div>');
    }
    const sky = document.createElement('canvas'); sky.className = 'xmas-sky'; sky.setAttribute('aria-hidden', 'true'); document.body.appendChild(sky);
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const game = document.getElementById('game');
    const size = (cv) => { if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; } };
    let shown = null;
    const frame = (ms) => {
      const t = calm ? 0 : ms / 1000, home = document.body.classList.contains('live-home') && !(game && !game.classList.contains('hidden')); // la nieve, solo en la portada
      if (home !== shown) { shown = home; sky.style.display = home ? '' : 'none'; }
      if (home) {
        size(sky);
        const ctx = sky.getContext('2d'); ctx.clearRect(0, 0, sky.width, sky.height);
        if (!calm) snow(ctx, t, sky.width, sky.height, Math.min(90, Math.round(sky.width / 12)), 0.9);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  if (typeof document !== 'undefined') initPage();

  return { inSeason, active, snow, garland, tree, gift, santaHat, drift, court };
});
