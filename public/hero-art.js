/* Personajes de temporada: la cabeza y la espalda que los distinguen. El cuerpo, la ropa y los gestos son los de siempre.
   Coordenadas del jugador: pies en (0,0), cabeza centrada en (1,-85), mirando a la derecha. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const dot = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
  const oval = (x, a, b, rx, ry, c, rot) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, rot || 0, 0, TAU); x.fill(); };
  const poly = (x, p, c) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); };
  const box = (x, a, b, w, h, c, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r || 0); x.fill(); };
  const line = (x, p, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); };
  const curve = (x, a, b, q, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(q[0], q[1], b[0], b[1]); x.stroke(); };
  const eye = (x, a, b, r, c) => { dot(x, a, b, r, '#fff'); dot(x, a + r * 0.3, b, r * 0.56, c || '#111'); };
  const blink = (t) => Math.sin(t * 1.7) > 0.985;

  const BACK = {
    jaguar(x, t) { const w = Math.sin(t * 4) * 6; curve(x, [-6, -42], [-30, -50 + w], [-36, -20], '#f4a92c', 6); curve(x, [-27, -42 + w * 0.8], [-30, -52 + w], [-30, -47 + w], '#4a2408', 6.4); },
    shark(x, t) { poly(x, [[-8, -70], [-30, -62], [-12, -50]], '#4a7ba6'); const w = Math.sin(t * 5) * 4; poly(x, [[-6, -44], [-26, -34 + w], [-36, -46 + w], [-31, -30 + w], [-36, -18 + w], [-24, -27 + w], [-5, -36]], '#5b92bf'); },
    pumpkin(x, t) { const f = Math.sin(t * 2.6) * 5; poly(x, [[-9, -73], [8, -73], [2, -34], [-8 + f, -12], [-13 + f, -20], [-19 + f, -10], [-23 + f, -20], [-30 + f, -14], [-18, -48]], '#5b2a86'); },
    volt(x, t) { box(x, -21, -72, 12, 26, '#20234a', 4); for (let i = 0; i < 4; i++) box(x, -19, -52 - i * 5, 8, 3, Math.sin(t * 8 + i) > -0.2 ? ['#62ff8e', '#ffe14d', '#ff8a1a', '#ff3dce'][i] : '#3a3f73', 1); },
  };
  const HEAD = {
    yeti(x, t) {
      for (const d of [-1, 1]) { x.fillStyle = '#8b97ad'; x.beginPath(); x.moveTo(1 + d * 7, -97); x.quadraticCurveTo(1 + d * 18, -98, 1 + d * 17, -110); x.quadraticCurveTo(1 + d * 9, -107, 1 + d * 2, -100); x.fill(); }
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + Math.sin(t * 2 + i) * 0.03, r = 17.5 + (i % 2) * 3; poly(x, [[1 + Math.cos(a - 0.26) * 12, -85 + Math.sin(a - 0.26) * 12], [1 + Math.cos(a) * r, -85 + Math.sin(a) * r], [1 + Math.cos(a + 0.26) * 12, -85 + Math.sin(a + 0.26) * 12]], i % 3 ? '#fff' : '#d8e8fa'); }
      dot(x, 1, -85, 14, '#fff'); oval(x, 5, -84, 9.6, 9, '#79aee0'); oval(x, 5, -91, 9, 3.4, '#fff'); if (blink(t)) { line(x, [[0, -86], [4, -86]], '#1c3a5e', 1.6); line(x, [[8, -86], [12, -86]], '#1c3a5e', 1.6); } else { eye(x, 2, -86, 3); eye(x, 10, -86, 3); }
      oval(x, 7, -82, 2.4, 1.6, '#2a4d78'); curve(x, [0, -78.5], [12, -78.5], [6, -75], '#1c3a5e', 1.8); for (const a of [2.6, 9.6]) poly(x, [[a - 1.5, -77.6], [a, -81.4], [a + 1.5, -77.6]], '#fff');
    },
    volt(x, t) {
      line(x, [[1, -99], [1, -108]], '#8b93d6', 2); dot(x, 1, -110, 3.4 + Math.sin(t * 8) * 0.5, '#ffe14d'); box(x, -14, -100, 31, 27, '#8b93d6', 8); box(x, -14, -100, 31, 6, '#b9c0f2', 5); box(x, -9, -95, 24, 18, '#0a0b1c', 5);
      const c = '#25f4ff'; if (blink(t)) { line(x, [[-3, -88], [1, -88]], c, 2); line(x, [[8, -88], [12, -88]], c, 2); } else { box(x, -3, -92, 4, 7, c, 2); box(x, 8, -92, 4, 7, c, 2); } curve(x, [-1, -82.5], [10, -82.5], [4.5, -78.5], c, 2);
      x.strokeStyle = '#ff3dce'; x.lineWidth = 3.4; x.beginPath(); x.arc(-1, -88, 17, Math.PI * 1.02, Math.PI * 1.72); x.stroke(); box(x, -20, -93, 9, 15, '#ff3dce', 4); box(x, -18, -90, 4, 9, '#ffb8ef', 2);
    },
    jaguar(x, t) {
      for (const [a, k] of [[-8, 1], [9, 1]]) { dot(x, a, -98, 5.6 * k, '#f4a92c'); dot(x, a + 0.6, -97.6, 3, '#4a2408'); } dot(x, 1, -86, 14, '#f4a92c'); oval(x, 9, -79.6, 8.4, 6.2, '#fff0cf');
      for (const [a, b, r] of [[-7, -92, 2], [-9.5, -86, 1.8], [-7, -80, 1.9], [0, -96.6, 1.6], [5, -97.4, 1.5], [-3, -88, 1.5]]) { x.strokeStyle = '#4a2408'; x.lineWidth = 1.7; x.beginPath(); x.arc(a, b, r, 0.4, 5); x.stroke(); }
      if (blink(t)) { line(x, [[1, -88], [5.4, -87]], '#4a2408', 1.7); line(x, [[10, -87], [13.6, -88]], '#4a2408', 1.7); } else for (const a of [3.4, 11]) { oval(x, a, -88, 2.9, 3, '#d9ff7a'); oval(x, a + 0.5, -88, 1, 2.6, '#111'); }
      line(x, [[0.4, -92.4], [5.8, -91]], '#4a2408', 1.8); line(x, [[9, -91], [13.6, -92.4]], '#4a2408', 1.8); poly(x, [[8, -83.4], [14, -83.4], [11, -80.4]], '#c9414f'); curve(x, [5, -78], [15.6, -78.6], [10.6, -74.4], '#4a2408', 1.5); poly(x, [[12.6, -77.4], [13.6, -74], [14.6, -77.8]], '#fff'); for (const s of [0, 1]) line(x, [[4, -80 + s * 2.4], [-5, -80.6 + s * 4.4]], 'rgba(255,255,255,.8)', 0.8);
    },
    shark(x, t) {
      poly(x, [[-8, -96], [-15, -115], [5, -99]], '#4a7ba6'); x.fillStyle = '#6aa3cf'; x.beginPath(); x.moveTo(-13, -76); x.bezierCurveTo(-19, -104, 6, -106, 25, -92); x.quadraticCurveTo(22, -86, 14, -84); x.lineTo(10, -73); x.closePath(); x.fill();
      x.fillStyle = '#f3f9ff'; x.beginPath(); x.moveTo(23, -89); x.quadraticCurveTo(14, -83, -2, -84); x.quadraticCurveTo(-7, -76, 1, -72); x.quadraticCurveTo(12, -72, 16, -79); x.closePath(); x.fill(); poly(x, [[0, -83], [20, -87], [14, -78.6], [3, -78]], '#7a1f38'); for (let i = 0; i < 5; i++) poly(x, [[1.4 + i * 3.6, -83.4 - i * 0.7], [3.1 + i * 3.6, -79.8 - i * 0.6], [4.8 + i * 3.6, -84 - i * 0.7]], '#fff');
      if (blink(t)) line(x, [[4, -92], [10, -92.6]], '#1b3148', 2); else { eye(x, 7, -92, 3.6); line(x, [[2.6, -97], [11, -94.6]], '#3c6690', 2.2); } for (let i = 0; i < 3; i++) line(x, [[-9 + i * 3, -89], [-9.8 + i * 3, -83]], '#4a7ba6', 1.4);
    },
    alien(x, t) {
      for (const d of [-1, 1]) { const a = 1 + d * 10 + Math.sin(t * 3 + d) * 1.6; curve(x, [1 + d * 4, -101], [a, -116], [1 + d * 4, -112], '#58b83f', 2.4); dot(x, a, -117, 3.2, '#ffe14d'); }
      x.fillStyle = '#7be05a'; x.beginPath(); x.moveTo(1, -71.6); x.bezierCurveTo(-9, -73, -19, -90, -14, -99); x.bezierCurveTo(-9, -108, 13, -108, 18, -99); x.bezierCurveTo(22, -90, 12, -73, 1, -71.6); x.fill(); oval(x, -6, -100, 5, 3, 'rgba(255,255,255,.4)', -0.5);
      if (blink(t)) { line(x, [[-3, -88], [3, -86]], '#1d4a12', 2); line(x, [[9, -86], [15, -88]], '#1d4a12', 2); } else { oval(x, 0, -88, 4.4, 6.6, '#0d1226', -0.42); oval(x, 12, -88, 4.4, 6.6, '#0d1226', 0.42); dot(x, 1.6, -90.6, 1.6, '#fff'); dot(x, 12.6, -90.6, 1.6, '#fff'); } curve(x, [3, -77.6], [10, -78], [7, -75], '#1d4a12', 1.6);
    },
    pumpkin(x, t) {
      const f = 0.72 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.1, L = 'rgba(255,226,90,' + f + ')'; for (const [a, r, c] of [[-10, 8, '#d96a0c'], [12, 8, '#d96a0c'], [-5, 9.4, '#f08318'], [7, 9.4, '#f08318'], [1, 9, '#ff9a2e']]) oval(x, a, -85, r, 13.4, c); box(x, -1.6, -106, 5.4, 10, '#3f7d32', 2); curve(x, [3, -101], [13, -104], [9, -109], '#4f9a3f', 1.8); box(x, -8, -94, 22, 19, 'rgba(90,30,0,.18)', 8);
      poly(x, [[-4, -86], [0, -94], [5, -86.6]], L); poly(x, [[8, -86.6], [12.4, -94], [16, -86]], L); poly(x, [[5.6, -83.4], [7.4, -86], [9, -83.4]], L); poly(x, [[-5, -81], [-1, -79.4], [0.6, -81.4], [3, -78.6], [6, -80.6], [8.6, -78.6], [11, -81.4], [13, -79.4], [16, -81.4], [12, -74.6], [6, -73], [0, -74.6]], L);
    },
  };
  // La nuca de cada uno: lo mismo sin cara, para verlos de espaldas.
  const NAPE = {
    yeti(x, t) { HEAD.yeti(x, t); dot(x, 1.5, -85, 13.4, '#fff'); for (let i = 0; i < 6; i++) curve(x, [-6 + (i % 3) * 6, -92 + (i > 2 ? 9 : 0)], [-3 + (i % 3) * 6, -89 + (i > 2 ? 9 : 0)], [-6 + (i % 3) * 6, -89 + (i > 2 ? 9 : 0)], '#d3e2f4', 1.4); },
    volt(x, t) { HEAD.volt(x, t); box(x, -11, -96, 27, 21, '#8b93d6', 6); for (let i = 0; i < 3; i++) box(x, -5, -90 + i * 4, 14, 1.8, '#5d66b0', 1); box(x, 14, -93, 7, 15, '#ff3dce', 3); },
    jaguar(x) { for (const a of [-8, 10]) dot(x, a, -98, 5.6, '#f4a92c'); dot(x, 1, -86, 14, '#f4a92c'); for (const [a, b, r] of [[-7, -92, 2], [-9, -85, 1.8], [-5, -78, 1.9], [0, -96, 1.7], [7, -95, 1.8], [1, -88, 2.1], [9, -88, 1.8], [6, -80, 2], [-2, -82, 1.5]]) { x.strokeStyle = '#4a2408'; x.lineWidth = 1.7; x.beginPath(); x.arc(a, b, r, 0.4, 5); x.stroke(); } },
    shark(x) { x.fillStyle = '#6aa3cf'; x.beginPath(); x.moveTo(-12, -76); x.bezierCurveTo(-18, -106, 20, -106, 14, -76); x.quadraticCurveTo(1, -69, -12, -76); x.fill(); poly(x, [[-3, -94], [1, -118], [5, -94], [1, -82]], '#4a7ba6'); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) line(x, [[1 + d * (6 + i * 2.4), -84], [1 + d * (6.6 + i * 2.2), -78]], '#4a7ba6', 1.3); },
    alien(x, t) { HEAD.alien(x, t); x.fillStyle = '#7be05a'; x.beginPath(); x.moveTo(1, -72); x.bezierCurveTo(-8, -73, -18, -90, -13, -98); x.bezierCurveTo(-7, -106, 12, -106, 17, -98); x.bezierCurveTo(21, -90, 11, -73, 1, -72); x.fill(); curve(x, [1, -102], [1, -80], [3, -91], 'rgba(40,110,30,.28)', 1.6); },
    pumpkin(x) { for (const [a, r, c] of [[-10, 8, '#d96a0c'], [12, 8, '#d96a0c'], [-5, 9.4, '#f08318'], [7, 9.4, '#f08318'], [1, 7, '#ff9a2e']]) oval(x, a, -85, r, 13.4, c); box(x, -1.6, -106, 5.4, 10, '#3f7d32', 2); curve(x, [3, -101], [13, -104], [9, -109], '#4f9a3f', 1.8); },
  };
  const call = (set) => (x, id, t) => { if (!set[id]) return; x.save(); set[id](x, t); x.restore(); };
  window.HeroArt = { back: call(BACK), head: call(HEAD), nape: call(NAPE) };
})();
