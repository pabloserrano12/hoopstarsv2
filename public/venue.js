/* La pista de la página principal: suelo con líneas, canastas o porterías, vallas, focos y un par de adornos de la temporada.
   Venue.paint(contexto, { w, h, floor, horizon, world, football, right }) la dibuja una vez; Venue.lights(...) las bombillas, que parpadean. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, TAU); x.fill(); };
  const poly = (x, p, c) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); };
  const box = (x, a, b, w, h, c, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r || 0); x.fill(); };
  const line = (x, p, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); };
  const fade = (x, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

  // far / near: suelo al fondo y delante; paint: zona pintada; edge: borde; post: postes.
  const LOOK = {
    winter: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#8fe9ff', post: '#c9d8ee', bulbs: ['#ff5a5a', '#ffd34d', '#58e08a', '#6fc4ff'] },
    neon: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#ff3dce', post: '#5a4a9c', bulbs: ['#ff3dce', '#25f4ff'] },
    jungle: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#ffd34d', post: '#8a5f33', bulbs: ['#ffd34d', '#ff9d3c'] },
    ocean: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#7ff0e0', post: '#d7eef2', bulbs: ['#9ffcff', '#ffe3ea'] },
    space: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#ffb45a', post: '#aab4cc', bulbs: ['#ffffff', '#ffb45a'] },
    haunted: { far: '#0b0f16', near: '#2b3445', paint: '#0c2f4d', line: '#19a9ff', wall: '#06080c', trim: '#ff9f3d', post: '#6f6590', bulbs: ['#ff9f3d', '#b98bff'] },
  };

  // ------------------------------------------------ adornos: pies en (0,0), unos 100 de alto
  const PROPS = {
    winter: [
      (x) => { oval(x, 0, 0, 40, 7, 'rgba(4,10,40,.3)'); dot(x, 0, -26, 28, '#fff'); dot(x, 0, -64, 20, '#fff'); dot(x, 0, -92, 14, '#fff'); x.fillStyle = 'rgba(90,140,205,.22)'; x.beginPath(); x.arc(0, -26, 28, -0.9, 1.6); x.arc(-8, -28, 27, 1.3, -0.8, true); x.fill(); line(x, [[-18, -68], [-40, -86], [-48, -84]], '#6b4326', 3.5); line(x, [[18, -68], [40, -80], [44, -92]], '#6b4326', 3.5); box(x, -14, -82, 28, 7, '#e0243d', 3); box(x, 5, -80, 8, 24, '#c01d33', 3); dot(x, -5, -95, 2, '#1c2233'); dot(x, 5, -95, 2, '#1c2233'); poly(x, [[0, -92], [16, -89], [0, -87]], '#ff8a1a'); for (const b of [-70, -60, -30]) dot(x, 0, b, 2.2, '#1c2233'); box(x, -17, -107, 34, 5, '#1d2b55', 2); box(x, -11, -124, 22, 18, '#1d2b55', 2); box(x, -11, -111, 22, 4, '#e0243d'); },
      (x) => { oval(x, 0, 0, 58, 8, 'rgba(4,10,40,.3)'); for (const [a, w, h, c, r] of [[-52, 50, 40, '#e0243d', '#ffe08a'], [2, 46, 54, '#1b86ff', '#ffffff'], [-34, 40, 32, '#16a65a', '#ffe08a']]) { const b = c === '#16a65a' ? -40 : 0; box(x, a, b - h, w, h, c, 3); box(x, a + w - 12, b - h, 12, h, 'rgba(0,0,40,.14)', 3); box(x, a + w / 2 - 4, b - h, 8, h, r); box(x, a, b - h, w, 7, 'rgba(255,255,255,.25)', 3); for (const d of [-1, 1]) { x.fillStyle = r; x.beginPath(); x.ellipse(a + w / 2 + d * 8, b - h - 5, 9, 5, d * 0.5, 0, TAU); x.fill(); } } },
    ],
    neon: [
      (x) => { oval(x, 0, 0, 36, 6, 'rgba(0,0,20,.45)'); box(x, -30, -112, 60, 112, '#25114f', 6); box(x, -30, -112, 60, 20, '#ff3dce', 6); x.fillStyle = '#fff'; x.font = 'italic 800 15px ' + FONT; x.textAlign = 'center'; x.fillText('HOOPS', 0, -97); box(x, -23, -86, 46, 34, '#061238', 3); dot(x, 8, -74, 5, '#ff8a1a'); line(x, [[-16, -60], [-6, -74], [6, -70]], '#25f4ff', 2); poly(x, [[-30, -44], [30, -44], [36, -32], [-36, -32]], '#3c1d7a'); for (const [a, c] of [[-12, '#ffe14d'], [2, '#25f4ff'], [14, '#ff3dce']]) dot(x, a, -38, 3.5, c); },
      (x) => { oval(x, 0, 0, 40, 6, 'rgba(0,0,20,.45)'); box(x, -36, -62, 72, 62, '#170b38', 8); for (const a of [-18, 18]) { dot(x, a, -28, 15, '#3c1d7a'); dot(x, a, -28, 7, '#ff3dce'); } box(x, -28, -56, 56, 8, '#25f4ff', 4); },
    ],
    jungle: [
      (x) => { oval(x, 0, 0, 34, 6, 'rgba(20,10,0,.35)'); for (const [b, c] of [[0, '#8a4f22'], [-38, '#a8642c'], [-76, '#8a4f22']]) { box(x, -24, b - 37, 48, 37, c, 5); dot(x, -9, b - 24, 5, '#ffe14d'); dot(x, 9, b - 24, 5, '#ffe14d'); dot(x, -9, b - 24, 2, '#2a1505'); dot(x, 9, b - 24, 2, '#2a1505'); box(x, -12, b - 13, 24, 6, '#3a1d08', 3); } poly(x, [[-24, -110], [-50, -122], [-24, -96]], '#2d9a55'); poly(x, [[24, -110], [50, -122], [24, -96]], '#2d9a55'); },
      (x) => { oval(x, 0, 0, 38, 6, 'rgba(20,10,0,.35)'); box(x, -20, -30, 40, 30, '#b5643a', 6); for (let i = -3; i < 4; i++) { x.fillStyle = i % 2 ? '#2f9d55' : '#1f7d40'; x.beginPath(); x.ellipse(i * 11, -60 + Math.abs(i) * 5, 7, 34, i * 0.36, 0, TAU); x.fill(); } dot(x, 0, -58, 8, '#ff5fb0'); dot(x, 0, -58, 3, '#ffe14d'); },
    ],
    ocean: [
      (x) => { oval(x, 0, 0, 46, 7, 'rgba(0,20,50,.35)'); box(x, -40, -36, 80, 36, '#9a5a2a', 5); x.fillStyle = '#b56c34'; x.beginPath(); x.ellipse(0, -44, 40, 26, 0, Math.PI, TAU); x.fill(); oval(x, 0, -40, 34, 8, '#ffd34d'); for (const a of [-28, 24]) box(x, a, -66, 6, 66, '#ffd34d', 2); box(x, -7, -34, 14, 14, '#ffe88a', 3); },
      (x) => { oval(x, 0, 0, 40, 6, 'rgba(0,20,50,.35)'); for (const [a, h, c] of [[-22, 62, '#ff6a8a'], [0, 92, '#ff9d3c'], [22, 70, '#c77bff']]) { line(x, [[a * 0.4, 0], [a, -h * 0.5], [a * 1.3, -h]], c, 10); line(x, [[a, -h * 0.5], [a + 13, -h * 0.75]], c, 7); } },
    ],
    space: [
      (x) => { oval(x, 0, 0, 36, 6, 'rgba(0,0,20,.4)'); box(x, -5, -70, 10, 70, '#8893b4', 3); poly(x, [[-24, 0], [0, -34], [24, 0]], '#5c678c'); x.save(); x.translate(0, -84); x.rotate(-0.6); x.fillStyle = '#eef2fa'; x.beginPath(); x.ellipse(0, 0, 34, 15, 0, 0, TAU); x.fill(); oval(x, 0, -3, 27, 9, '#aab4cc'); line(x, [[0, -3], [0, -28]], '#dde4f1', 3); dot(x, 0, -30, 4, '#ff6a3d'); x.restore(); },
      (x) => { oval(x, 0, 0, 44, 7, 'rgba(0,0,20,.4)'); box(x, -42, -44, 50, 44, '#4a5498', 5); box(x, -36, -38, 38, 32, '#38408a', 4); box(x, -30, -76, 38, 32, '#ffb45a', 4); box(x, -22, -66, 22, 5, '#7a4310'); box(x, 12, -30, 30, 30, '#7b86b4', 4); },
    ],
    haunted: [
      (x) => { for (const [a, k] of [[-20, 1.15], [22, 0.8]]) { x.save(); x.translate(a, 0); x.scale(k, k); oval(x, 0, 0, 28, 5, 'rgba(0,0,20,.45)'); for (const [d, w] of [[-13, 15], [13, 15], [0, 17]]) oval(x, d, -20, w, 21, d ? '#dd6b0d' : '#ff8a1a'); box(x, -3, -48, 6, 11, '#3f7d32', 2); poly(x, [[-15, -22], [-9, -31], [-3, -22]], '#ffe66e'); poly(x, [[3, -22], [9, -31], [15, -22]], '#ffe66e'); poly(x, [[-15, -14], [15, -14], [9, -6], [4, -10], [-1, -5], [-6, -10]], '#ffe66e'); x.restore(); } },
      (x) => { oval(x, 0, 0, 30, 6, 'rgba(0,0,20,.45)'); box(x, -18, -8, 36, 8, '#2a1d45', 3); box(x, -4, -92, 8, 86, '#2a1d45', 2); box(x, -17, -128, 34, 38, '#ffc04a', 5); for (const a of [-17, -2, 13]) box(x, a, -128, 4, 38, '#2a1d45'); poly(x, [[-23, -128], [0, -146], [23, -128]], '#2a1d45'); },
    ],
  };

  // Canasta de pie, vista casi de frente: base en (0,0), 210 de alto. d = hacia dónde mira.
  function hoop(x, d, L) {
    x.save(); x.scale(d, 1); oval(x, -4, 0, 44, 8, 'rgba(2,3,6,.35)'); box(x, -34, -13, 56, 13, L.wall, 4); box(x, -34, -13, 56, 4, L.trim, 2);
    line(x, [[-10, -10], [-10, -146], [18, -164]], 'rgba(2,3,6,.4)', 13); line(x, [[-10, -10], [-10, -146], [18, -164]], L.post, 9); line(x, [[-10, -112], [20, -148]], L.post, 5);
    poly(x, [[14, -212], [66, -204], [66, -134], [14, -128]], 'rgba(235,246,255,.9)'); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); poly(x, [[29, -178], [53, -175], [53, -150], [29, -149]], 'rgba(255,255,255,0)'); x.strokeStyle = '#e8203f'; x.lineWidth = 3; x.stroke(); poly(x, [[14, -134], [66, -139], [66, -134], [14, -128]], L.trim);
    x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = 1.6; for (let i = 0; i <= 6; i++) { const a = -18 + i * 6; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(48 + a, -143); x.lineTo(48 + a * 0.62 + s * 3, -126); x.lineTo(48 + a * 0.5, -110); x.stroke(); } }
    x.strokeStyle = '#ff6a1a'; x.lineWidth = 5; x.beginPath(); x.ellipse(48, -144, 20, 6, 0, 0, TAU); x.stroke(); x.restore();
  }
  // Portería en escorzo: mismo tamaño que la canasta.
  function goal(x, d, L) {
    x.save(); x.scale(d, 1); oval(x, 4, 0, 74, 9, 'rgba(2,3,6,.3)'); const A = [-58, 0], B = [-58, -112], C = [46, -128], D = [46, 6], E = [-84, -4], F = [-76, -88];
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.3; for (let i = 0; i <= 10; i++) { const k = i / 10; x.beginPath(); x.moveTo(F[0] + (C[0] - 20 - F[0]) * k, F[1] - 12 * k); x.lineTo(E[0] + (D[0] - 26 - E[0]) * k, E[1] + 5 * k); x.stroke(); x.beginPath(); x.moveTo(E[0] + 8 * k, E[1] - 84 * k); x.lineTo(D[0] - 26 + 6 * k, 1 - 101 * k); x.stroke(); }
    line(x, [B, F, E], 'rgba(255,255,255,.75)', 3); line(x, [C, [26, -100], [20, 1]], 'rgba(255,255,255,.75)', 3); line(x, [A, B, C, D], 'rgba(2,3,6,.35)', 11); line(x, [A, B, C, D], '#ffffff', 7.5); box(x, -62, -8, 9, 9, L.trim, 2); box(x, 41, -2, 9, 9, L.trim, 2); x.restore();
  }
  // Semáforo de salida con su banderola: mismo tamaño que la canasta.
  function starter(x, d, L) {
    x.save(); x.scale(d, 1); oval(x, 0, 0, 40, 8, 'rgba(2,3,6,.35)'); box(x, -24, -12, 48, 12, L.wall, 4); line(x, [[0, -10], [0, -200]], 'rgba(2,3,6,.4)', 13); line(x, [[0, -10], [0, -200]], L.post, 8);
    box(x, -20, -212, 40, 104, '#141826', 8); for (const [y, c] of [[-192, '#ff3548'], [-160, '#ffc32b'], [-128, '#2fe07a']]) { x.globalAlpha = 0.3; dot(x, 0, y, 17, c); x.globalAlpha = 1; dot(x, 0, y, 11.5, c); dot(x, -3.5, y - 4, 3, 'rgba(255,255,255,.8)'); }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) box(x, 22 + i * 11, -104 + j * 11 + Math.sin(i * 1.1) * 3, 11.5, 11.5, (i + j) % 2 ? '#141826' : '#ffffff'); x.restore();
  }
  const tyres = (x, a, b, r) => { oval(x, a, b + r * 0.6, r * 1.35, r * 0.32, 'rgba(2,3,6,.4)'); for (let i = 0; i < 3; i++) { const y = b - i * r * 0.62, c = i === 1 ? '#f4f6fb' : '#e8203f'; box(x, a - r * 1.1, y - r * 0.3, r * 2.2, r * 0.62, c, r * 0.28); if (i === 2) { oval(x, a, y - r * 0.28, r * 1.05, r * 0.3, '#1b1f2b'); oval(x, a, y - r * 0.28, r * 0.5, r * 0.14, '#05070f'); } } };
  const ball = (x, a, b, r, soccer, bare) => { if (!bare) oval(x, a, b + r * 0.95, r * 1.1, r * 0.24, 'rgba(2,3,6,.35)'); const g = x.createRadialGradient(a - r * 0.35, b - r * 0.4, r * 0.1, a, b, r); g.addColorStop(0, soccer ? '#ffffff' : '#ffb25e'); g.addColorStop(1, soccer ? '#c3cee2' : '#d9620f'); dot(x, a, b, r, g); x.save(); x.beginPath(); x.arc(a, b, r, 0, TAU); x.clip(); x.strokeStyle = '#2b1608'; x.lineWidth = r * 0.1; if (soccer) { for (let i = 0; i < 6; i++) { const q = i * TAU / 5; dot(x, a + (i === 5 ? 0 : Math.cos(q) * r * 0.86), b + (i === 5 ? 0 : Math.sin(q) * r * 0.86), r * 0.29, '#1c2743'); } } else { x.beginPath(); x.moveTo(a - r, b); x.lineTo(a + r, b); x.moveTo(a, b - r); x.lineTo(a, b + r); x.stroke(); for (const s of [-1, 1]) { x.beginPath(); x.arc(a + s * r * 1.25, b, r * 0.85, 0, TAU); x.stroke(); } } x.restore(); };

  const beachBall = (x, a, b, r, _, bare) => { if (!bare) oval(x, a, b + r * 0.95, r * 1.1, r * 0.24, 'rgba(90,50,10,.35)'); x.save(); x.translate(a, b); dot(x, 0, 0, r, '#ffd83d'); x.beginPath(); x.arc(0, 0, r, 0, TAU); x.clip(); for (let i = 0; i < 3; i++) { x.rotate(TAU / 3); x.fillStyle = '#1f6fe0'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(r * 0.7, -r * 0.5, r * 1.2, -r * 0.2); x.lineTo(r * 1.1, r * 0.6); x.quadraticCurveTo(r * 0.6, 0, 0, 0); x.fill(); } x.restore(); };
  // Red de vóley de lado a lado, detrás de los jugadores.
  function beachNet(x, a, b, y, k) {
    const top = y - 150 * k, low = y - 84 * k; x.fillStyle = 'rgba(16,34,84,.2)'; x.fillRect(a, top, b - a, low - top); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = Math.max(1, 1.2 * k); x.beginPath(); const s = 15 * k; for (let i = a; i <= b; i += s) { x.moveTo(i, top); x.lineTo(i, low); } for (let j = top; j <= low; j += s) { x.moveTo(a, j); x.lineTo(b, j); } x.stroke(); box(x, a, top - 4 * k, b - a, 9 * k, '#ffd34d'); box(x, a, low, b - a, 4 * k, '#ffffff');
    for (const p of [a, b]) { oval(x, p, y, 16 * k, 4 * k, 'rgba(90,50,10,.35)'); box(x, p - 5 * k, top - 10 * k, 10 * k, y - top + 10 * k, '#e8203f', 4 * k); box(x, p - 3 * k, top - 8 * k, 3 * k, y - top + 6 * k, 'rgba(255,255,255,.4)', 1); }
  }

  // Dónde caen los adornos que se pueden tocar (mismas cuentas que `paint`). Solo en pantallas anchas, que es donde se dibujan.
  function spots(o) {
    const { w, h, floor, horizon: y0 } = o; if (w <= 700 || o.crowded) return null; const unit = Math.max(0.42, Math.min(1.25, o.tall / 470)), k = unit * 1.35, hx = Math.max(178, w * 0.165), foot = y0 + (floor - y0) * 0.42, soccer = !!(o.football || o.turbo), kind = o.race || o.turbo ? '' : o.volley ? 'beach' : soccer ? 'soccer' : 'ball';
    return { w, h, kind, balls: kind ? BALLS.map(([a, b, r]) => ({ x: w * a, y: y0 + (floor - y0) * b, r: r * unit })) : [], goals: [1, -1].map((d) => ({ x: (d > 0 ? hx : w - hx) + (soccer ? 0 : d * 48 * k), y: foot - (soccer ? 52 : 146) * k, floor: foot + 6 * k })), man: (PROPS[o.world] || PROPS.winter) === PROPS.winter ? { x: w * 0.13, y: y0 + (floor - y0) * 0.95, k: unit * 1.05, draw: PROPS.winter[0] } : null };
  }
  const BALLS = [[0.215, 1.12, 17], [0.243, 1.2, 14], [0.775, 1.2, 17]];
  const orb = (x, a, b, r, kind, turn) => { x.save(); x.translate(a, b); x.rotate(turn || 0); (kind === 'beach' ? beachBall : ball)(x, 0, 0, r, kind === 'soccer', true); x.restore(); };
  function paint(x, o) {
    const { w, h, floor, horizon: y0, world, football } = o, cars = !!o.turbo, road = !!o.race, volley = !!o.volley && !road, base = LOOK[world] || LOOK.winter, L = volley ? Object.assign({}, base, { far: '#3a2f22', near: '#b08d58', line: '#19a9ff' }) : road ? Object.assign({}, base, { far: '#11151d', near: '#363e4d', line: '#ffffff' }) : base, wide = w > 700, mid = w / 2, deep = h - y0, unit = Math.max(0.42, Math.min(1.25, o.tall / 470));
    const tilt = (a, y) => mid + (a - mid) * (0.5 + 0.5 * (y - y0) / Math.max(1, floor - y0)); // las líneas del suelo se juntan hacia el fondo
    // luz que cae sobre el horizonte, para separar el paisaje de la pista
    x.fillStyle = fade(x, 0, y0 - 130, 0, y0, ['rgba(25,169,255,0)', 'rgba(25,169,255,.07)']); x.fillRect(0, y0 - 130, w, 130);
    // vallas publicitarias
    const bh = 34 * unit + 6, bw = 190 * unit + 40; box(x, 0, y0 - bh, w, bh + 2, L.wall); x.font = 'italic 800 ' + bh * 0.62 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = -Math.ceil(mid / bw) - 1; i <= mid / bw + 1; i++) { const a = mid + i * bw, on = i % 2 === 0; if (on) { box(x, a - bw / 2 + 2, y0 - bh + 4, bw - 4, bh - 5, 'rgba(255,255,255,.07)', 3); } x.fillStyle = on ? '#fff' : L.trim; x.fillText(on ? 'HOOPSTARS' : road ? 'TURBO · NITRO' : football ? 'GOOOL' : volley ? 'SAQUE · REMATE' : cars ? 'TURBOGOL' : 'DUNK · DUNK', a, y0 - bh * 0.46); }
    box(x, 0, y0 - bh, w, 3.5, L.trim);
    // suelo
    const grass = football && !road && world !== 'space' && world !== 'neon', far = grass ? '#0c2b1a' : L.far, near = grass ? '#25643a' : L.near; x.save(); x.beginPath(); x.rect(0, y0, w, deep); x.clip();
    x.fillStyle = fade(x, 0, y0, 0, h, [far, near]); x.fillRect(0, y0, w, deep);
    if (volley) { for (let i = 0; i < 220; i++) { const a = (i * 7919 % 1000) / 1000 * w, b = y0 + (i * 104729 % 997) / 997 * deep; oval(x, a, b, 5 + i % 6, 1.7, i % 2 ? 'rgba(150,95,30,.16)' : 'rgba(255,255,255,.4)'); } }
    else if (!road) { const plank = grass ? w / 7 : wide ? 46 : 30, n = Math.ceil(w / plank); for (let i = -n; i < n; i++) { const a = mid + i * plank, tone = grass ? (i % 2 ? 0.09 : 0) : [0.05, 0, 0.09, 0.02][((i % 4) + 4) % 4]; if (tone) poly(x, [[tilt(a, y0), y0], [tilt(a + plank, y0), y0], [tilt(a + plank, h), h], [tilt(a, h), h]], 'rgba(' + (grass ? '255,255,255' : '20,8,0') + ',' + tone + ')'); if (!grass) { x.strokeStyle = 'rgba(20,8,0,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(tilt(a, y0), y0); x.lineTo(tilt(a, h), h); x.stroke(); } } }
    else { for (let i = 0; i < 260; i++) { const a = (i * 7919 % 1000) / 1000 * w, b = y0 + (i * 104729 % 997) / 997 * deep; x.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; x.fillRect(a, b, 3 + i % 9, 1.6); } const kh = Math.max(9, deep * 0.05), kw = 44 * unit; for (let i = 0; i < w / kw + 1; i++) box(x, i * kw, y0, kw + 0.5, kh, i % 2 ? '#e8203f' : '#f4f6fb'); }
    const R1 = Math.min(o.tall * 0.86, w * 0.46), sq = 0.2; // círculo central
    if (!grass && !road && !volley) oval(x, mid, floor, R1, R1 * sq, L.paint); x.save(); x.globalAlpha = grass ? 0.85 : 0.95; x.strokeStyle = grass ? '#fff' : L.line; x.lineWidth = Math.max(2.5, 4 * unit); if (world === 'neon') { x.shadowColor = L.line; x.shadowBlur = 14; }
    if (road) { // línea de meta a cuadros y huecos de la parrilla
      const c = 15 * unit, fy = floor + 26 * unit; for (let i = 0; i < w / c + 1; i++) for (let j = 0; j < 2; j++) box(x, i * c, fy + j * c * 0.6, c + 0.5, c * 0.6 + 0.5, (i + j) % 2 ? '#1b1f2b' : '#ffffff'); x.setLineDash([46 * unit, 34 * unit]); x.globalAlpha = 0.75; x.beginPath(); x.moveTo(0, y0 + (floor - y0) * 0.36); x.lineTo(w, y0 + (floor - y0) * 0.36); x.stroke(); x.setLineDash([]);
    } else {
    x.beginPath(); x.ellipse(mid, floor, R1, R1 * sq, 0, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(0, floor); x.lineTo(mid - R1, floor); x.moveTo(mid + R1, floor); x.lineTo(w, floor); x.stroke();
    const side = y0 + Math.max(7, deep * 0.05); x.beginPath(); x.moveTo(0, side); x.lineTo(w, side); x.stroke(); } x.restore();
    // brillo del suelo y sombra hacia los bordes
    x.save(); x.translate(mid, floor); x.scale(1, 0.34); const g = x.createRadialGradient(0, 0, 10, 0, 0, R1 * 1.7); g.addColorStop(0, 'rgba(120,205,255,.2)'); g.addColorStop(1, 'rgba(25,169,255,0)'); x.fillStyle = g; x.fillRect(-w, -h * 2, w * 2, h * 4); x.restore();
    x.fillStyle = fade(x, 0, y0, 0, y0 + 40 * unit, ['rgba(2,3,6,.38)', 'rgba(2,3,6,0)']); x.fillRect(0, y0, w, 40 * unit); x.fillStyle = fade(x, 0, 0, w, 0, ['rgba(2,3,6,.4)', 'rgba(2,3,6,0)', 'rgba(2,3,6,0)', 'rgba(2,3,6,.4)']); x.fillRect(0, y0, w, deep); x.restore();
    if (world === 'nunca') { x.fillStyle = '#f4f9ff'; for (const d of [-1, 1]) { x.beginPath(); const e = d < 0 ? 0 : w, s = wide ? 150 : 60; x.moveTo(e, y0 - bh * 0.5); x.quadraticCurveTo(e - d * s * 0.5, y0 - bh * 0.6, e - d * s, y0 + 8); x.quadraticCurveTo(e - d * s * 0.5, y0 + 20, e, y0 + 24); x.fill(); } x.beginPath(); x.moveTo(0, y0 - bh + 2); for (let a = 0; a <= w; a += 12) x.lineTo(a, y0 - bh - 3 - Math.abs(Math.sin(a * 0.045)) * 4 * unit); x.lineTo(w, y0 - bh + 2); x.fill(); }
    // canastas o porterías, adornos y balones
    const foot = y0 + (floor - y0) * 0.42, k = unit * (wide ? 1.35 : 1.1), hx = wide ? Math.max(178, w * 0.165) : w * 0.1; if (volley) beachNet(x, hx, w - hx, foot, k); else for (const d of [-1, 1]) { x.save(); x.translate(d < 0 ? hx : w - hx, foot); x.scale(k, k); (road ? starter : football || cars ? goal : hoop)(x, -d, L); x.restore(); }
    if (!o.crowded && wide) { const [p, q] = PROPS[world] || PROPS.winter, py = y0 + (floor - y0) * (wide ? 0.95 : 0.8), pk = unit * (wide ? 1.05 : 0.8); const out = o.away || (() => false); for (const [f, a] of [[p, wide ? w * 0.13 : w * 0.1], [q, wide ? w * 0.87 : w * 0.9]]) { if (f === p && out('s')) continue; x.save(); x.translate(a, py); x.scale(pk, pk); f(x); x.restore(); } if (wide) BALLS.forEach(([a, b, r], i) => { if (!out('b' + i)) (road || cars ? tyres : volley ? beachBall : ball)(x, w * a, y0 + (floor - y0) * b, r * unit, football); }); }
    // foco sobre el centro
    if (wide) { x.save(); x.globalCompositeOperation = 'lighter'; const c = fade(x, 0, 0, 0, floor, ['rgba(190,225,255,.07)', 'rgba(190,225,255,.01)']); for (const d of [-1, 1]) poly(x, [[mid + d * w * 0.3 - 16, 0], [mid + d * w * 0.3 + 16, 0], [mid + R1 * 0.75, floor], [mid - R1 * 0.75, floor]], c); x.restore(); }
  }
  // El pabellón a oscuras: trama inclinada, grada en penumbra, cercha con focos y el emblema del juego al fondo. Se pinta una vez.
  const H = new Path2D('M0 0H22V37H42V0H64V100H42V60H22V100H0Z'), SS = new Path2D('M15 0H64V22H27L22 27V34L27 39H49L64 54V85L49 100H0V78H37L42 73V66L37 61H15L0 46V15Z');
  function arena(x, w, y0) {
    x.fillStyle = fade(x, 0, 0, 0, y0, ['#05070a', '#0a1119', '#0c1a27']); x.fillRect(0, 0, w, y0); const mid = w / 2, u = Math.min(1.2, y0 / 400);
    x.save(); x.beginPath(); x.rect(0, 0, w, y0); x.clip(); x.fillStyle = 'rgba(150,205,255,.035)'; for (let j = 0; j < y0 / 34; j++) for (let i = -1; i < w / 46 + 1; i++) { const a = i * 46 + (j % 2) * 23, b = j * 34; poly(x, [[a + 7, b], [a + 15, b], [a + 10, b + 22], [a + 2, b + 22]], x.fillStyle); }
    const k = Math.min(y0 * 0.62 / 100, w * 0.84 / 153); x.save(); x.translate(mid - 66 * k + 10 * k, y0 * 0.16); x.transform(1, 0, -0.2126, 1, 0, 0); x.scale(k, k); for (const [p, a] of [[H, 0], [SS, 68]]) { x.save(); x.translate(a, 0); x.fillStyle = 'rgba(25,169,255,.05)'; x.fill(p, 'evenodd'); x.strokeStyle = 'rgba(90,195,255,.24)'; x.lineWidth = 0.9; x.stroke(p); x.restore(); } x.restore();
    for (let r = 0; r < 5; r++) { const b = y0 - 34 * u - (4 - r) * 20 * u, s = (9 + r) * u; box(x, 0, b, w, 40 * u, ['#0b131d', '#0a121b', '#091019', '#080e16', '#070c13'][r]); for (let i = -1; i < w / (s * 2.5) + 1; i++) { const q = (i * 7919 + r * 104729) % 11, a = i * s * 2.5 + (r % 2) * s * 1.2; if (!q) continue; const c = q > 9 ? '#1d4668' : q > 6 ? '#14283a' : '#101d2b'; dot(x, a, b - s * 0.5 - q % 3, s * 0.55, c); box(x, a - s * 0.85, b - q % 3, s * 1.7, s * 2, c, s * 0.5); } }
    box(x, 0, y0 - 142 * u, w, 2, 'rgba(25,169,255,.55)'); const ty = Math.max(10, y0 * 0.07); x.strokeStyle = '#1b2533'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, ty); x.lineTo(w, ty); x.moveTo(0, ty + 18); x.lineTo(w, ty + 18); for (let a = 0; a < w; a += 36) { x.moveTo(a, ty + 18); x.lineTo(a + 18, ty); x.lineTo(a + 36, ty + 18); } x.stroke();
    x.restore();
  }
  // Guirnalda de bombillas, de lado a lado.
  function lights(x, o, t) {
    const L = LOOK[o.world] || LOOK.winter, n = o.w > 700 ? 4 : 2, y = o.bulbs, sag = Math.min(46, o.w / n * 0.16), at = (s) => { const f = s * n % 1; return [s * o.w, y + 4 * sag * f * (1 - f)]; };
    x.strokeStyle = 'rgba(2,3,6,.65)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 80; i++) { const [a, b] = at(i / 80.001); if (i) x.lineTo(a, b); else x.moveTo(a, b); } x.stroke();
    const m = n * (o.w > 700 ? 9 : 6); for (let i = 0; i < m; i++) { const [a, b] = at((i + 0.5) / m), c = L.bulbs[i % L.bulbs.length], on = 0.62 + 0.38 * Math.sin(t * 1.8 + i * 1.9); x.globalAlpha = on * 0.32; dot(x, a, b + 7, 13, c); x.globalAlpha = 1; box(x, a - 2.5, b - 1, 5, 5, '#1a2350', 1); x.globalAlpha = 0.55 + on * 0.45; dot(x, a, b + 8, 5.5, c); dot(x, a - 1.6, b + 6.4, 1.6, 'rgba(255,255,255,.9)'); x.globalAlpha = 1; }
  }
  window.Venue = { arena, spots, orb, paint, lights, LOOK };
})();
