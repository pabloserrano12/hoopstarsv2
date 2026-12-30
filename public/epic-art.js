/* Dibujo de los premios de los niveles 31 a 100: la colección de cada temporada (ropa, alas, estelas, cielo...)
   y las versiones de oro, diamante y arcoíris de balones, gorros y mascotas. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, C = window.Cosmetics, G = window.Gear, KINDS = window.Pass.THEMES;
  const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, Math.max(0, r), 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, c, rot) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, rot || 0, 0, TAU); x.fill(); };
  const poly = (x, pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); };
  const line = (x, pts, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); };
  const at = (x, a, b, rot, f) => { x.save(); x.translate(a, b); x.rotate(rot || 0); f(); x.restore(); };
  const theme = (id) => (/^(epic|myth)/.test(id || '') ? KINDS[id.slice(4)] : null);
  const hue = (h, l) => 'hsl(' + (h % 360) + ',95%,' + (l || 62) + '%)';

  // El símbolo de cada temporada, centrado en (0,0) y de radio s. p = [color, claro, oscuro, segundo].
  const SIGN = {
    winter: (x, s, p) => { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, u = Math.cos(a) * s, v = Math.sin(a) * s; line(x, [[-u, -v], [u, v]], p[1], s * 0.2); for (const d of [-1, 1]) { const q = a + (d < 0 ? Math.PI : 0), e = [Math.cos(q) * s * 0.55, Math.sin(q) * s * 0.55]; for (const k of [-0.7, 0.7]) line(x, [e, [e[0] + Math.cos(q + k) * s * 0.36, e[1] + Math.sin(q + k) * s * 0.36]], p[1], s * 0.13); } } },
    neon: (x, s, p) => poly(x, [[s * 0.25, -s], [-s * 0.65, s * 0.12], [-s * 0.08, s * 0.12], [-s * 0.25, s], [s * 0.65, -s * 0.2], [s * 0.08, -s * 0.2]], p[1]),
    jungle: (x, s, p) => { x.fillStyle = p[1]; x.beginPath(); x.moveTo(-s, s * 0.5); x.quadraticCurveTo(-s * 0.5, -s, s, -s * 0.7); x.quadraticCurveTo(s * 0.8, s * 0.8, -s, s * 0.5); x.fill(); line(x, [[-s * 0.8, s * 0.42], [s * 0.6, -s * 0.42]], p[0], s * 0.13); },
    ocean: (x, s, p) => { poly(x, [[-s * 0.3, 0], [-s, -s * 0.55], [-s, s * 0.55]], p[3]); oval(x, s * 0.2, 0, s * 0.75, s * 0.48, p[1]); dot(x, s * 0.55, -s * 0.1, s * 0.12, p[2]); },
    space: (x, s, p) => { dot(x, 0, 0, s * 0.56, p[3]); oval(x, -s * 0.15, -s * 0.15, s * 0.22, s * 0.14, p[1], -0.5); x.strokeStyle = p[1]; x.lineWidth = s * 0.17; x.beginPath(); x.ellipse(0, 0, s, s * 0.32, -0.4, 0, TAU); x.stroke(); },
    haunted: (x, s, p) => { for (const k of [-0.45, 0.45, 0]) oval(x, k * s, s * 0.08, s * 0.5, s * 0.7, k ? p[0] : '#ffab4d'); line(x, [[0, -s * 0.6], [s * 0.15, -s]], '#4bbf5a', s * 0.2); for (const d of [-1, 1]) poly(x, [[d * s * 0.2, 0], [d * s * 0.55, 0], [d * s * 0.4, -s * 0.32]], p[2]); poly(x, [[-s * 0.5, s * 0.25], [-s * 0.2, s * 0.4], [0, s * 0.25], [s * 0.2, s * 0.4], [s * 0.5, s * 0.25], [s * 0.2, s * 0.62], [-s * 0.2, s * 0.62]], p[2]); },
  };
  // Cada dibujo se hace una vez y luego se copia: con seis jugadores en pista se nota mucho.
  const kept = new Map();
  const keep = (key, w, h, f) => { let c = kept.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); kept.set(key, c); } return c; };
  const sign = (x, q, a, b, s, rot) => { const im = keep(q.id, 96, 96, (g) => { g.translate(48, 48); SIGN[q.id](g, 36, q.c); }), r = s * 48 / 36; if (rot) at(x, a, b, rot, () => x.drawImage(im, -r, -r, r * 2, r * 2)); else x.drawImage(im, a - r, b - r, r * 2, r * 2); };

  // ------------------------------------------------ ropa
  const fabric = (x, q, X, Y, W, H, t) => {
    x.drawImage(keep(q.id + W + 'x' + H, W * 5, H * 5, (c) => {
      const p = q.c, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p[2]); g.addColorStop(0.55, p[0]); g.addColorStop(1, p[3]); c.scale(5, 5); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalAlpha = 0.34; for (let i = 0; i < 6; i++) sign(c, q, 3 + (i % 3) * W / 2.6, 4 + Math.floor(i / 3) * H * 0.52 + (i % 2) * 5, 3.4, i);
    }), X, Y, W, H);
    const m = ((t * 0.35) % 1.8) * W * 1.5 - W * 0.4; poly(x, [[X + m, Y], [X + m + 4, Y], [X + m - 5, Y + H], [X + m - 9, Y + H]], 'rgba(255,255,255,.3)');
  };
  const old = { cloth: G.cloth, shorts: G.shorts, shoe: G.shoe, extra: G.shoeExtra, sock: G.sock, arm: G.arm, back: G.back, strap: G.strap, ball: C.ball, hat: C.hat, pet: C.pet, trail: C.trail, court: C.court };
  G.cloth = (x, id, X, Y, W, H, tm, ac, t) => { const q = theme(id); if (!q) return old.cloth(x, id, X, Y, W, H, tm, ac, t); fabric(x, q, X, Y, W, H, t); return true; };
  G.shorts = (x, id, tm, ac, t) => { const q = theme(id); if (!q) return old.shorts(x, id, tm, ac, t); fabric(x, q, -14, -48, 28, 27, t); return true; };
  G.shoe = (id, t) => { const q = theme(id); return q ? q.c[0] : old.shoe(id, t); };
  G.shoeExtra = (x, id, a, b, t) => { const q = theme(id); if (!q) return old.extra(x, id, a, b, t); x.save(); x.globalAlpha *= 0.6 + 0.4 * Math.sin(t * 5); line(x, [[a - 5, b + 3.4], [a + 9, b + 3.4]], q.c[3], 1.8); x.restore(); sign(x, q, a, b - 1.8, 2.7); };
  G.sock = (x, id, a, b, far, t) => { const q = theme(id); if (!q) return old.sock(x, id, a, b, far, t); const S = (y, h, c) => { x.fillStyle = c; x.fillRect(a - 10, y, 20, h); }; S(b - 18, 21, q.c[2]); S(b - 18, 2.4, q.c[3]); S(b - 5, 2, q.c[0]); sign(x, q, a, b - 10.5, 3.4); return true; };
  G.arm = (x, id, q) => {
    const h = theme(id); if (!h) return old.arm(x, id, q); if (q.far) return;
    const { ex, ey, hx, hy } = q, p = h.c, a = q.x0 + (ex - q.x0) * 0.3, b = q.y0 + (ey - q.y0) * 0.3, L = Math.hypot(ex - a, ey - b) || 1, nx = -(ey - b) / L, ny = (ex - a) / L, w = q.w * 0.72;
    x.fillStyle = p[2]; x.beginPath(); x.moveTo(a + nx * w, b + ny * w); x.lineTo(ex + nx * w * 0.86, ey + ny * w * 0.86); x.lineTo(ex - nx * w * 0.86, ey - ny * w * 0.86); x.lineTo(a - nx * w, b - ny * w); x.closePath(); x.fill(); q.shape(x, ex, ey, hx, hy, q.w * 1.04); x.fill();
    line(x, [[a + nx * w * 0.86, b + ny * w * 0.86], [a - nx * w * 0.86, b - ny * w * 0.86]], p[3], 1.8); line(x, [[a, b], [ex, ey], [ex + (hx - ex) * 0.86, ey + (hy - ey) * 0.86]], p[0], 1.6);
    dot(x, ex, ey, 3.8, p[0]); sign(x, h, ex, ey, 2.9);
  };
  // Alas: seis plumas; cada temporada tiene su forma.
  const blade = {
    winter: (x, L, p, i) => { poly(x, [[0, -2.6], [L * 0.7, -4.4], [L, 0], [L * 0.6, 3]], i % 2 ? p[3] : p[1]); line(x, [[2, 0], [L * 0.9, 0]], '#fff', 0.9); },
    neon: (x, L, p, i) => { const c = i % 2 ? p[0] : p[1]; x.save(); x.globalAlpha *= 0.3; line(x, [[0, 0], [L, 0]], c, 7); x.restore(); line(x, [[0, -2], [L * 0.8, -2.6], [L, 0], [L * 0.8, 2.6], [0, 2]], c, 1.7); },
    jungle: (x, L, p, i) => { x.fillStyle = i % 2 ? p[0] : '#57c94f'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, -8, L, 0); x.quadraticCurveTo(L * 0.5, 8, 0, 0); x.fill(); line(x, [[2, 0], [L * 0.85, 0]], p[1], 1); },
    ocean: (x, L, p, i) => { x.fillStyle = i % 2 ? p[0] : p[3]; x.beginPath(); x.moveTo(0, -3); x.quadraticCurveTo(L * 0.6, -9, L, -3); x.quadraticCurveTo(L * 0.8, 1, L * 0.95, 5); x.quadraticCurveTo(L * 0.5, 7, 0, 3); x.fill(); for (const k of [0.4, 0.62, 0.82]) dot(x, L * k, -0.5, 1.2, p[1]); },
    space: (x, L, p, i) => { const g = x.createLinearGradient(0, 0, L, 0); g.addColorStop(0, p[1]); g.addColorStop(0.5, i % 2 ? p[3] : p[0]); g.addColorStop(1, 'rgba(106,75,224,0)'); poly(x, [[0, -2], [L * 1.1, -4.6], [L * 1.1, 4.6], [0, 2]], g); dot(x, L * 0.7, 0, 1.3, '#fff'); },
    haunted: (x, L, p, i) => { poly(x, [[0, -3], [L, -1.6], [L * 0.8, 3], [L * 0.62, 7], [L * 0.4, 5], [0, 6]], i % 2 ? '#3a1a63' : p[2]); line(x, [[0, -2], [L, -1.2]], p[0], 1.6); },
  };
  G.back = (x, id, t, p, rear) => {
    const q = theme(id); if (!q) return old.back(x, id, t, p, rear);
    if (rear) { for (const d of [1, -1]) { x.save(); x.translate(1, 0); x.scale(d, 1); x.translate(5, 0); G.back(x, id, t, p); x.restore(); } return; }
    const flap = Math.sin(t * (p.vy ? 14 : 3.4)) * 0.13;
    at(x, -6, -63, 0, () => { x.save(); x.globalAlpha *= 0.22; dot(x, -20, -8, 27, q.c[3]); x.restore(); for (let i = 5; i >= 0; i--) at(x, 0, 0, Math.PI + 0.98 - i * 0.36 + flap * (1 + i * 0.12), () => x.drawImage(keep(q.id + 'ala' + i, 270, 100, (g) => { g.scale(5, 5); g.translate(2, 10); blade[q.id](g, 45 - Math.abs(i - 1.4) * 5.4, q.c, i); }), -2, -10, 54, 20)); dot(x, 0, 0, 3.4, q.c[0]); });
  };

  // ------------------------------------------------ estelas, celebraciones y cielo
  C.trail = (x, id, pts, k) => {
    const q = theme(id); if (!q) return old.trail(x, id, pts, k);
    x.save(); const n = pts.length, t = performance.now() / 1000;
    if (id[0] === 'e') pts.forEach((p, i) => { const f = (i + 1) / n; x.globalAlpha = f * 0.35; dot(x, p.x, p.y, (3 + f * 9) * k, q.c[0]); if (i % 2) { x.globalAlpha = f; sign(x, q, p.x + Math.sin(i * 7) * 7 * k, p.y + Math.cos(i * 5) * 7 * k, (3 + f * 4) * k, i + t * 2); } });
    else for (const [d, c] of [[1, q.c[0]], [-1, q.c[3]], [0, q.c[1]]]) for (let i = 1; i < n; i++) { const o = (j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], h = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = Math.sin(j * 0.95 - t * 9) * 9 * k * d; return [pts[j].x - (b.y - a.y) / h * w, pts[j].y + (b.x - a.x) / h * w]; }; x.globalAlpha = i / n * (d ? 0.95 : 0.55); line(x, [o(i - 1), o(i)], c, (d ? 4 : 2) * k * (0.4 + i / n * 0.6)); }
    x.restore();
  };
  for (const q of Object.values(KINDS)) {
    G.CEL_MOVE['epic' + q.id] = (x, u, k) => { x.translate(0, -Math.sin(u * Math.PI) * 34 * k); };
    G.CEL_DRAW['epic' + q.id] = (x, u, k) => {
      const f = 1 - u; x.globalAlpha *= f; x.strokeStyle = q.c[3]; x.lineWidth = 7 * f * k; x.beginPath(); x.arc(0, -55 * k, (16 + u * 92) * k, 0, TAU); x.stroke();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + (i % 2) * 0.2, r = (18 + u * (72 + (i % 3) * 24)) * k; sign(x, q, Math.cos(a) * r, -55 * k + Math.sin(a) * r + u * u * 26 * k, (5 + (i % 3) * 2) * k, a + u * 5); }
    };
    G.CEL_MOVE['myth' + q.id] = (x, u, k) => { x.translate(0, -Math.sin(u * Math.PI) * 58 * k); x.scale(Math.cos(u * TAU * 2) < 0 ? -1 : 1, 1); };
    G.CEL_DRAW['myth' + q.id] = (x, u, k) => {
      const f = Math.sin(u * Math.PI), g = x.createLinearGradient(-46 * k, 0, 46 * k, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, q.c[1]); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.globalAlpha *= 0.42 * f; x.fillStyle = g; x.fillRect(-46 * k, -250 * k, 92 * k, 250 * k); x.restore();
      for (let i = 0; i < 22; i++) { const v = (i / 22 + u * 1.3) % 1, a = v * TAU * 2.4 + u * 9, w = (46 - v * 16) * k; x.save(); x.globalAlpha *= f * (0.55 + 0.45 * Math.sin(a)); sign(x, q, Math.cos(a) * w, -v * 190 * k, (4 + 2 * Math.sin(a)) * k, a); x.restore(); }
    };
    Object.assign(G.FRAMES, { ['epic' + q.id]: [q.c[1], q.c[0]] });
    G.CORNERS['epic' + q.id] = (x, e, m, d, h, k) => { dot(x, e + d * 5 * k, m, 9 * k, q.c[2]); x.strokeStyle = q.c[3]; x.lineWidth = 1.5 * k; x.stroke(); sign(x, q, e + d * 5 * k, m, 5.6 * k); };
    G.STOPS['epic' + q.id] = [q.c[3], '#ffffff', q.c[0] === '#6a4be0' ? '#b49bff' : q.c[0], '#ffffff', q.c[3]];
  }
  C.court = (x, id, t, W, y0, y1) => {
    const q = theme(id); if (!q) return old.court(x, id, t, W, y0, y1);
    const H = y1 - y0; x.save(); x.beginPath(); x.rect(0, y0, W, H); x.clip();
    for (let n = 0; n < 3; n++) { const c = q.c[[0, 3, 1][n]], b = y0 + H * (0.1 + n * 0.13), g = x.createLinearGradient(0, b - 20, 0, b + H * 0.5); g.addColorStop(0, c + '00'); g.addColorStop(0.3, c + '66'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.beginPath(); const w = (a) => Math.sin(a * 0.008 + t * 0.6 + n * 2) * 24 + Math.sin(a * 0.021 - t * 0.4 + n) * 9; for (let a = 0; a <= W + 24; a += 24) x.lineTo(a, b + w(a) - 20); for (let a = W + 24; a >= 0; a -= 24) x.lineTo(a, b + w(a) + H * 0.5); x.closePath(); x.fill(); }
    for (let i = 0; i < 26; i++) { const a = (i * 0.618) % 1, v = (i * 0.755 + t * (0.02 + (i % 4) * 0.009)) % 1; x.globalAlpha = Math.sin(v * Math.PI) * 0.9; sign(x, q, a * W + Math.sin(t * 0.7 + i) * 14, y0 + v * H, 4 + (i % 4) * 1.8, i + t * 0.5); }
    x.restore();
  };

  // ------------------------------------------------ oro, diamante y arcoíris: el mismo dibujo, bañado
  const K = 3, cvs = [0, 1].map(() => document.createElement('canvas'));
  const COAT = { gold: ['#fff0a0', '#f0b21c', '#a86a00'], diam: ['#ffffff', '#8fe6ff', '#4f8fe8'] };
  // draw(x) pinta en unidades del objeto; caja = [x, y, ancho, alto].
  function coat(x, kind, caja, t, draw) {
    const [X, Y, W, H] = caja, w = Math.ceil(W * K), h = Math.ceil(H * K), [a, b] = cvs.map((c) => { if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); return g; });
    a.save(); a.setTransform(K, 0, 0, K, -X * K, -Y * K); draw(a); a.restore();
    const g = b.createLinearGradient(0, 0, w * 0.6, h); if (COAT[kind]) COAT[kind].forEach((c, i) => g.addColorStop(i / 2, c)); else for (let i = 0; i < 6; i++) g.addColorStop(i / 5, hue(i * 60 + t * 80));
    b.drawImage(cvs[0], 0, 0); b.globalCompositeOperation = 'color'; b.fillStyle = g; b.fillRect(0, 0, w, h); b.globalCompositeOperation = 'source-over'; b.globalAlpha = 0.42; b.fillRect(0, 0, w, h); b.globalAlpha = 1;
    const m = ((t * 0.4) % 2) * w * 1.4 - w * 0.3; poly(b, [[m, 0], [m + w * 0.12, 0], [m - w * 0.12, h], [m - w * 0.24, h]], 'rgba(255,255,255,.45)');
    b.globalCompositeOperation = 'destination-in'; b.drawImage(cvs[0], 0, 0);
    x.drawImage(cvs[1], 0, 0, w, h, X, Y, W, H);
  }
  const twinkle = (x, spots, t, s) => spots.forEach(([a, b], i) => { const f = Math.max(0, Math.sin(t * 2.6 + i * 2.1)) * s; if (f > 0.2) { poly(x, [[a, b - f], [a + f * 0.22, b - f * 0.22], [a + f, b], [a + f * 0.22, b + f * 0.22], [a, b + f], [a - f * 0.22, b + f * 0.22], [a - f, b], [a - f * 0.22, b - f * 0.22]], '#fff'); } });
  const split = (slot, id) => { const m = /^(gold|diam|prism)([a-z]+)$/.exec(id || ''); return m && window.Pass.BY_KEY[slot + ':' + id] && window.Pass.BY_KEY[slot + ':' + m[2]] ? m : null; };
  const inner = { ball: C.ball, hat: C.hat, pet: C.pet };
  C.ball = (x, id, r, t) => { const m = split('ball', id); if (!m) return inner.ball(x, id, r, t); x.save(); coat(x, m[1], [-r * 2.6, -r * 2.6, r * 5.2, r * 5.2], t, (g) => inner.ball(g, m[2], r, t)); twinkle(x, [[-r * 0.7, -r * 0.8], [r * 0.85, r * 0.1], [-r * 0.1, r * 0.85]], t, r * 0.5); x.restore(); return true; };
  C.hat = (x, id, t) => { const m = split('hat', id); if (!m) return inner.hat(x, id, t); x.save(); coat(x, m[1], [-44, -146, 90, 90], t, (g) => inner.hat(g, m[2], t)); twinkle(x, [[-11, -105], [14, -99], [3, -116]], t, 5); x.restore(); };
  C.pet = (x, id, a, b, t, f, k) => { const m = split('pet', id); if (!m) return inner.pet(x, id, a, b, t, f, k); x.save(); x.translate(a, b); x.scale((f || 1) * (k || 1) * 1.12, (k || 1) * 1.12); coat(x, m[1], [-46, -80, 92, 92], t, (g) => inner.pet(g, m[2], 0, 0, t, 1, 1)); twinkle(x, [[-15, -32], [18, -40], [10, -8]], t, 6); x.restore(); };
  window.EpicArt = { sign };
})();
