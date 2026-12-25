/* Dibujo de los objetos exclusivos del Hoop Pass. */
(function () {
  const TAU = Math.PI * 2;
  const dot = (ctx, x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const poly = (ctx, pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); };
  const now = () => performance.now() / 1000;

  // Balón centrado en (0, 0).
  function ball(ctx, id, r, t) {
    const skins = { snow: ['#ffffff', '#bfe4ff'], lava: ['#ff7a1a', '#3a0d05'], galaxy: ['#8b5cf6', '#0b1038'], gold: ['#fff3a6', '#c48a00'], eight: ['#4a4a55', '#050507'], ice: ['#f2fdff', '#49b6ee'], planet: ['#7ff0c0', '#0b5a78'] };
    const c = skins[id]; if (!c) return false;
    if (id !== 'eight') { ctx.globalAlpha = 0.28; dot(ctx, 0, 0, r * 1.6, id === 'lava' ? '#ff4d00' : c[0]); ctx.globalAlpha = 1; }
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
    dot(ctx, 0, 0, r, g);
    if (id === 'snow') { ctx.strokeStyle = '#4fa8e8'; ctx.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75); ctx.stroke(); } }
    else if (id === 'lava') { ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(-r * 0.3, -r * 0.35); ctx.lineTo(r * 0.1, r * 0.2); ctx.lineTo(r, -r * 0.2); ctx.moveTo(-r * 0.3, -r * 0.35); ctx.lineTo(-r * 0.1, -r); ctx.moveTo(r * 0.1, r * 0.2); ctx.lineTo(-r * 0.2, r); ctx.stroke(); }
    else if (id === 'galaxy') { for (let i = 0; i < 9; i++) dot(ctx, Math.cos(i * 2.4) * r * (i % 4) / 4.5, Math.sin(i * 2.4) * r * (i % 5) / 5.5, 0.7 + (i % 2) * 0.6, i % 3 ? '#fff' : '#7ef3ff'); }
    else if (id === 'ice') { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.2); ctx.lineTo(0, -r * 0.7); ctx.lineTo(r * 0.2, r * 0.1); ctx.lineTo(r * 0.85, r * 0.3); ctx.moveTo(r * 0.2, r * 0.1); ctx.lineTo(-r * 0.3, r * 0.8); ctx.stroke(); }
    else if (id === 'planet') { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-r * 0.85, -r * 0.45, r * 1.7, r * 0.22); ctx.fillRect(-r * 0.95, r * 0.1, r * 1.9, r * 0.28); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.5, -0.35 + Math.sin(t) * 0.1, -0.5, Math.PI + 0.5); ctx.stroke(); }
    else if (id === 'gold') { ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); dot(ctx, -r * 0.4, -r * 0.45, r * 0.18 * (1 + Math.sin(t * 5) * 0.3), '#fff'); }
    else { dot(ctx, 0, 0, r * 0.52, '#fff'); ctx.fillStyle = '#111'; ctx.font = '900 ' + Math.round(r * 0.8) + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('8', 0, 0.5); ctx.textBaseline = 'alphabetic'; }
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    return true;
  }

  function heart(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s); ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.3); ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s); ctx.fill(); }
  // pts: posiciones de la más antigua a la más reciente.
  function trail(ctx, id, pts, k) {
    ctx.save();
    pts.forEach((p, i) => {
      const f = (i + 1) / pts.length, r = (2 + f * 7) * k; ctx.globalAlpha = f * 0.85;
      if (id === 'fire') { dot(ctx, p.x, p.y, r * 1.2, '#ff4d00'); dot(ctx, p.x, p.y + Math.sin(i * 7) * 3, r * 0.6, '#ffd34d'); }
      else if (id === 'frost') { dot(ctx, p.x, p.y, r, '#8fd8ff'); dot(ctx, p.x + Math.sin(i * 5) * 7 * k, p.y + Math.cos(i * 3) * 7 * k, 1.8 * k, '#fff'); }
      else if (id === 'rainbow') dot(ctx, p.x, p.y, r * 1.1, 'hsl(' + (i * 26) + ',95%,60%)');
      else if (id === 'springs') { ctx.strokeStyle = i % 2 ? '#ff7a3d' : '#ffd34d'; ctx.lineWidth = 2.6 * k; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.2, r * 0.55, 0.5, 0, TAU); ctx.stroke(); }
      else if (id === 'shadow') { dot(ctx, p.x + Math.sin(i * 4) * 3, p.y, r * 1.5, '#1a1440'); dot(ctx, p.x, p.y, r * 0.6, '#8f73ff'); }
      else if (id === 'hearts') heart(ctx, p.x, p.y, r * 0.8, i % 2 ? '#ff4d7d' : '#ff9bbb');
    });
    ctx.restore();
  }

  // Sobre la cabeza del jugador (coordenadas locales del dibujo: cabeza centrada en 1,-86).
  function hat(ctx, id, t) {
    if (id === 'crown') { poly(ctx, [[-9, -95], [-11, -111], [-4, -103], [1, -114], [6, -103], [13, -111], [11, -95]], '#ffd34d'); ctx.fillStyle = '#e8a400'; ctx.fillRect(-9, -97, 20, 4); dot(ctx, 1, -101, 2.2, '#e0243d'); dot(ctx, -6, -99, 1.5, '#1b86ff'); dot(ctx, 8, -99, 1.5, '#1b86ff'); }
    else if (id === 'robot') { ctx.fillStyle = '#8fa7c4'; ctx.beginPath(); ctx.arc(1, -90, 14, Math.PI, TAU); ctx.fill(); ctx.fillRect(-13, -91, 28, 5); ctx.fillStyle = '#c9d8ea'; ctx.fillRect(-13, -91, 28, 2); ctx.fillStyle = '#0d1b33'; ctx.fillRect(1, -88, 15, 6); dot(ctx, 8 + Math.sin(t * 4) * 4, -85, 1.8, '#ff3b3b'); ctx.fillStyle = '#5c708f'; ctx.fillRect(0, -112, 2, 9); dot(ctx, 1, -113, 2.8, '#ff3b3b'); }
    else if (id === 'tophat') { ctx.save(); ctx.translate(1, -94); ctx.rotate(-0.12); ctx.fillStyle = '#22114b'; ctx.fillRect(-17, -3, 34, 4.5); ctx.fillRect(-11, -25, 22, 23); ctx.fillStyle = '#d8315b'; ctx.fillRect(-11, -8, 22, 5); ctx.restore(); }
    else if (id === 'laurel') { ctx.fillStyle = '#ffd34d'; for (const d of [-1, 1]) for (let i = 0; i < 5; i++) { ctx.save(); ctx.translate(1 + d * (13 - i * 1.6), -88 - i * 4.2); ctx.rotate(d * (0.5 - i * 0.28)); ctx.beginPath(); ctx.ellipse(0, 0, 2.4, 5.2, 0, 0, TAU); ctx.fill(); ctx.restore(); } dot(ctx, 1, -107 + Math.sin(t * 3), 3.2, '#e0243d'); }
    else if (id === 'halo') { const y = -110 + Math.sin(t * 3) * 1.5; ctx.strokeStyle = 'rgba(255,230,120,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(1, y, 13, 4, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ffe56b'; ctx.lineWidth = 2.6; ctx.stroke(); }
    else if (id === 'elf') { poly(ctx, [[-11, -93], [-7, -108], [-19, -118], [13, -93]], '#22a35c'); ctx.fillStyle = '#e0243d'; ctx.fillRect(-11, -95, 24, 5); dot(ctx, -19, -118, 3.4, '#ffd34d'); }
    else if (id === 'antlers') { ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const d of [-1, 1]) { const x = 1 + d * 6; ctx.beginPath(); ctx.moveTo(x, -96); ctx.lineTo(x + d * 7, -112); ctx.moveTo(x + d * 3, -103); ctx.lineTo(x + d * 11, -104); ctx.moveTo(x + d * 5, -108); ctx.lineTo(x + d * 1, -116); ctx.stroke(); } }
  }

  // Mascota con los pies en (x, y); mira hacia `face`.
  function pet(ctx, id, x, y, t, face, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale((face || 1) * (k || 1), k || 1);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 4, 0, 0, TAU); ctx.fill();
    const hop = -Math.abs(Math.sin(t * 4)) * 5; ctx.translate(0, hop);
    const eye = (ex, ey) => { dot(ctx, ex, ey, 2.4, '#fff'); dot(ctx, ex + 0.6, ey, 1.3, '#111'); };
    const oval = (ex, ey, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU); ctx.fill(); };
    if (id === 'penguin') { oval(0, -18, 13, 18, '#1c2740'); oval(3, -14, 8, 13, '#fff'); oval(-12, -17, 4, 10, '#1c2740'); eye(3, -27); eye(9, -27); poly(ctx, [[6, -23], [16, -21], [6, -19]], '#ff9d1a'); oval(-4, -1, 6, 3, '#ff9d1a'); oval(7, -1, 6, 3, '#ff9d1a'); }
    else if (id === 'reindeer') { ctx.fillStyle = '#7a4a22'; for (const lx of [-12, -6, 6, 11]) ctx.fillRect(lx, -12, 4, 12); oval(0, -17, 16, 10, '#9a6230'); oval(14, -31, 9, 9, '#9a6230'); ctx.strokeStyle = '#d8b37a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(11, -38); ctx.lineTo(6, -50); ctx.moveTo(8, -44); ctx.lineTo(2, -45); ctx.moveTo(17, -38); ctx.lineTo(20, -50); ctx.moveTo(19, -44); ctx.lineTo(25, -46); ctx.stroke(); eye(15, -33); dot(ctx, 23, -29, 3.6, '#ff3048'); }
    else if (id === 'dragon') { const flap = Math.sin(t * 8) * 6; poly(ctx, [[-4, -22], [-24, -40 + flap], [-16, -22 + flap * 0.4], [-22, -14]], '#8b5cf6'); oval(0, -15, 12, 13, '#35c46a'); oval(3, -12, 7, 9, '#d8f58a'); oval(10, -31, 11, 9, '#35c46a'); poly(ctx, [[4, -37], [3, -47], [10, -39]], '#ffd34d'); poly(ctx, [[-10, -10], [-24, -6], [-12, -3]], '#35c46a'); eye(12, -33); dot(ctx, 19, -29, 1.2, '#145c30'); if (Math.sin(t * 2) > 0.8) poly(ctx, [[20, -28], [34, -32], [30, -27], [36, -23]], '#ff7a1a'); oval(-4, -2, 5, 3, '#2a9a52'); oval(7, -2, 5, 3, '#2a9a52'); }
    else if (id === 'octopus') { for (let i = 0; i < 5; i++) { ctx.strokeStyle = i % 2 ? '#8f3fc4' : '#a953dd'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8 + i * 4, -14); ctx.quadraticCurveTo(-14 + i * 7, -6, -16 + i * 8 + Math.sin(t * 6 + i) * 3, -1); ctx.stroke(); } oval(0, -26, 14, 15, '#a953dd'); eye(1, -27); eye(8, -27); dot(ctx, -7, -35, 2, '#cf8bf2'); }
    else if (id === 'golem') { poly(ctx, [[-14, 0], [-15, -20], [-5, -30], [9, -29], [15, -17], [13, 0]], '#4a3a3a'); poly(ctx, [[-15, -20], [-5, -30], [1, -20], [-6, -12]], '#665050'); for (const x of [0, 8]) dot(ctx, x, -20, 2.6, '#ffd34d'); ctx.strokeStyle = '#ff8a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-2, -12); ctx.lineTo(4, -7); ctx.lineTo(10, -10); ctx.stroke(); }
    else if (id === 'bee') { ctx.translate(0, -18 + Math.sin(t * 5) * 4); ctx.save(); ctx.globalAlpha = 0.8; ctx.rotate(Math.sin(t * 50) * 0.35 - 0.3); oval(-3, -14, 6, 12, '#dff6ff'); ctx.restore(); oval(0, 0, 16, 11, '#f6b51e'); ctx.fillStyle = '#1b1b1b'; ctx.fillRect(-9, -8, 5, 16); ctx.fillRect(0, -10, 5, 20); poly(ctx, [[-14, -3], [-22, 0], [-14, 3]], '#1b1b1b'); eye(10, -3); }
    else if (id === 'snowman') { oval(0, -11, 13, 11, '#f4faff'); oval(0, -28, 9, 9, '#fff'); ctx.fillStyle = '#e0243d'; ctx.fillRect(-9, -22, 18, 4); ctx.fillRect(3, -21, 4, 11); ctx.fillStyle = '#1c2740'; ctx.fillRect(-9, -37, 18, 3); ctx.fillRect(-6, -48, 12, 11); eye(-2, -30); eye(4, -30); poly(ctx, [[4, -27], [15, -25], [4, -24]], '#ff8a1a'); dot(ctx, 1, -13, 1.5, '#333'); dot(ctx, 1, -7, 1.5, '#333'); }
    ctx.restore();
  }

  // Placa del nombre con marco y título.
  function nameTag(ctx, name, x, y, look, k) {
    k = k || 1;
    ctx.save(); ctx.textAlign = 'center';
    ctx.font = '800 ' + 13 * k + 'px Arial';
    const w = ctx.measureText(name).width + 14 * k, h = 17 * k, top = y - 12 * k;
    ctx.fillStyle = 'rgba(5,8,22,.66)'; ctx.fillRect(x - w / 2, top, w, h);
    const frames = { ice: ['#bff0ff', '#35a8e8'], gold: ['#fff3a6', '#e39b00'] }, f = frames[look.frame];
    if (f) { ctx.strokeStyle = f[1]; ctx.lineWidth = 3.4 * k; ctx.strokeRect(x - w / 2, top, w, h); ctx.strokeStyle = f[0]; ctx.lineWidth = 1.2 * k; ctx.strokeRect(x - w / 2, top, w, h); for (const d of [-1, 1]) poly(ctx, [[x + d * w / 2, top - 2 * k], [x + d * (w / 2 + 6 * k), top + h / 2], [x + d * w / 2, top + h + 2 * k]], f[1]); }
    ctx.fillStyle = '#fff'; ctx.fillText(name, x, y + 1 * k);
    const item = look.title && window.Pass && window.Pass.BY_KEY['title:' + look.title];
    if (item) { ctx.font = 'italic 900 ' + 11 * k + 'px Arial'; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineWidth = 3; const label = item.name.toUpperCase(); ctx.strokeText(label, x, top - 3 * k); ctx.fillStyle = '#ffe27a'; ctx.fillText(label, x, top - 3 * k); }
    ctx.restore();
  }

  // Celebraciones: duran 1,6 s desde que el jugador anota.
  const cel = new Map();
  const celebrate = (i, look) => { if (look && look.celebration) cel.set(i, { id: look.celebration, at: now() }); };
  const running = (i) => { const c = cel.get(i); if (!c) return null; const u = (now() - c.at) / 1.6; if (u >= 1) { cel.delete(i); return null; } return { id: c.id, u }; };
  // Se llama antes de dibujar al jugador, con (x, y) = sus pies; devuelve true si ha transformado el lienzo.
  function celebrationBefore(ctx, i, x, y, k) {
    const c = running(i); if (!c) return false;
    ctx.save(); ctx.translate(x, y);
    if (c.id === 'croquette') { ctx.translate(Math.sin(c.u * TAU) * 60 * k, -22 * k); ctx.rotate(c.u * TAU * 3); ctx.translate(0, 45 * k); }
    else if (c.id === 'angel') {
      ctx.fillStyle = 'rgba(255,255,255,.85)'; const open = 0.5 + Math.abs(Math.sin(c.u * TAU * 3)) * 0.8;
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -12 * k); ctx.arc(0, -12 * k, 62 * k, d < 0 ? Math.PI : -open, d < 0 ? Math.PI + open : 0); ctx.closePath(); ctx.fill(); }
      ctx.translate(45 * k, -14 * k); ctx.rotate(-Math.PI / 2);
    } else ctx.translate(0, -Math.abs(Math.sin(c.u * TAU * 2)) * 18 * k);
    ctx.translate(-x, -y);
    return true;
  }
  function celebrationAfter(ctx, i, x, y, k, transformed) {
    if (transformed) ctx.restore();
    const c = running(i); if (!c || c.id !== 'cash') return;
    for (let n = 0; n < 14; n++) {
      const u = (c.u * 1.8 + n * 0.137) % 1;
      ctx.save(); ctx.translate(x + (((n * 37) % 110) - 55) * k + Math.sin(u * 9 + n) * 8 * k, y - (170 - u * 170) * k); ctx.rotate(Math.sin(u * 8 + n));
      ctx.fillStyle = '#3fbf6a'; ctx.fillRect(-9 * k, -5 * k, 18 * k, 10 * k); ctx.strokeStyle = '#e9ffe9'; ctx.lineWidth = k; ctx.strokeRect(-7 * k, -3 * k, 14 * k, 6 * k); dot(ctx, 0, 0, 2 * k, '#e9ffe9'); ctx.restore();
    }
  }

  function aurora(ctx, t, w, y0, y1) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [['70,255,170', 0], ['80,190,255', 2.1], ['190,110,255', 4.2]].forEach(([rgb, ph], n) => {
      const base = y0 + 20 + n * 22, g = ctx.createLinearGradient(0, base - 30, 0, base + 90);
      g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(0.35, 'rgba(' + rgb + ',.34)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g; ctx.beginPath();
      const wave = (x) => Math.sin(x * 0.009 + t * 0.7 + ph) * 26 + Math.sin(x * 0.023 - t * 0.45 + ph) * 11;
      for (let x = 0; x <= w; x += 24) ctx.lineTo(x, base + wave(x) - 30);
      for (let x = w; x >= 0; x -= 24) ctx.lineTo(x, Math.min(y1, base + wave(x) + 80));
      ctx.closePath(); ctx.fill();
    });
    for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i)); dot(ctx, (i * 173) % w, y0 + (i * 47) % (y1 - y0), 1.3, '#fff'); }
    ctx.restore();
  }

  // Miniatura de un objeto para las tarjetas del pase.
  function icon(cv, item) {
    const ctx = cv.getContext('2d'), w = cv.width, h = cv.height, t = 1;
    ctx.clearRect(0, 0, w, h); ctx.save(); ctx.scale(w / 80, h / 80);
    if (item.coins) { dot(ctx, 40, 40, 24, '#e8a400'); dot(ctx, 40, 40, 19, '#ffd34d'); ctx.fillStyle = '#8a5a00'; ctx.font = '900 22px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', 40, 41); }
    else if (item.xp) { ctx.fillStyle = '#1b86ff'; ctx.font = 'italic 900 34px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('XP', 40, 42); }
    else if (item.chest) { ctx.fillStyle = '#8a4bd6'; ctx.fillRect(16, 34, 48, 32); ctx.fillStyle = '#a96cf0'; ctx.beginPath(); ctx.moveTo(16, 34); ctx.quadraticCurveTo(40, 10, 64, 34); ctx.fill(); ctx.fillStyle = '#ffd34d'; ctx.fillRect(16, 34, 48, 6); ctx.fillRect(35, 34, 10, 16); }
    else if (item.slot === 'ball') { ctx.translate(40, 40); ball(ctx, item.id, 22, t); }
    else if (item.slot === 'trail') { trail(ctx, item.id, Array.from({ length: 7 }, (_, i) => ({ x: 10 + i * 10, y: 60 - i * 6 + Math.sin(i) * 3 })), 1.4); }
    else if (item.slot === 'hat') { ctx.translate(38, 56); ctx.scale(1.4, 1.4); dot(ctx, 1, 2, 11, '#e0ac82'); ctx.translate(0, 86); hat(ctx, item.id, t); }
    else if (item.slot === 'pet') pet(ctx, item.id, 38, 70, 0, 1, 1.25);
    else if (item.slot === 'title') { ctx.fillStyle = '#10204a'; ctx.fillRect(4, 26, 72, 28); ctx.fillStyle = '#ffe27a'; ctx.font = 'italic 900 12px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.name.toUpperCase(), 40, 40, 68); }
    else if (item.slot === 'frame') nameTag(ctx, 'NOMBRE', 40, 44, { frame: item.id }, 1);
    else if (item.slot === 'court') { ctx.fillStyle = '#0a1a44'; ctx.fillRect(6, 10, 68, 60); ctx.beginPath(); ctx.rect(6, 10, 68, 60); ctx.clip(); ctx.translate(6, 0); aurora(ctx, t, 68, 0, 70); }
    else { ctx.translate(40, 44); if (item.id === 'cash') { ctx.fillStyle = '#3fbf6a'; for (const [x, y, a] of [[-16, -16, -0.4], [14, -6, 0.3], [-6, 16, 0.1]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-13, -7, 26, 14); dot(ctx, 0, 0, 3, '#e9ffe9'); ctx.fillStyle = '#3fbf6a'; ctx.restore(); } } else { ctx.strokeStyle = item.id === 'angel' ? '#7fc8ff' : '#ff8a1a'; ctx.lineWidth = 7; ctx.lineCap = 'round'; if (item.id === 'angel') { ctx.beginPath(); ctx.arc(0, 8, 24, Math.PI, TAU); ctx.moveTo(0, -18); ctx.lineTo(0, 20); ctx.stroke(); dot(ctx, 0, -24, 8, '#7fc8ff'); } else { ctx.beginPath(); ctx.arc(0, -4, 20, 0.4, TAU - 0.6); ctx.stroke(); poly(ctx, [[14, -26], [28, -14], [10, -8]], '#ff8a1a'); } } }
    ctx.restore();
  }

  window.Cosmetics = { ball, trail, hat, pet, nameTag, celebrate, celebrationBefore, celebrationAfter, aurora, icon };
})();
