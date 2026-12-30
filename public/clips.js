/* Clips: los últimos segundos de una partida, guardados como datos (dónde estaba cada cosa) y no como vídeo.
   Así pesan muy poco, se ven nítidos en cualquier pantalla y se pueden recortar o cambiar de cámara después.
   Solo datos (sin DOM), para poder probarlo en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./replay.js'));
  else root.Clips = factory(root.Replay);
})(typeof self !== 'undefined' ? self : this, function (Replay) {
  'use strict';
  const SECONDS = 10, STEP = 1 / 30, MAX = 30, MIN_CUT = 1, NAME = 24, MAX_BYTES = 9e6, SPORTS = ['basketball', 'football', 'volley', 'turbo', 'race'];
  const SPEEDS = { n: 'Normal', s: 'Lenta', m: 'Lenta en la jugada' }, CAMS = { wide: 'Normal', close: 'De cerca' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => (Number.isFinite(+v) ? +v : d);

  // ---- grabadora: siempre tiene los últimos segundos
  const recorder = () => ({ t: 0, last: -1, frames: [], ev: [] });
  function tap(r, dt, events, snap) {
    r.t += dt; if (events.length) r.ev.push(...events);
    if (r.t - r.last < STEP - 1e-6) return;
    r.last = r.t; r.frames.push({ t: r.t, s: snap(), ev: r.ev }); r.ev = [];
    while (r.frames.length && r.frames[0].t < r.t - SECONDS) r.frames.shift();
  }
  // La mejor jugada del trozo: da nombre al clip y es donde va la cámara lenta.
  function moment(frames) {
    let best = null; for (const f of frames) for (const e of f.ev) { const v = Replay.worth(e); if (v && (!best || v >= best.v)) best = { v, t: f.t, e }; }
    const e = best && best.e, name = !e ? 'Mi jugada' : e.e === 'block' || e.e === 'dunk_block' ? 'Tapón' : e.special ? 'Súper' : e.goal ? 'Gol' : e.volley ? (e.hot ? 'Remate' : 'Punto') : e.dunk ? 'Mate' : e.three ? 'Triple' : 'Canasta';
    return { t: best ? best.t : null, name };
  }

  // ---- comprimir: de cada fotograma solo se guarda lo que cambia
  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  function diff(a, b) {
    if (a === b) return undefined;
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length)) {
      const o = {}; let n = 0; for (const k of Object.keys(b)) { if (!(k in a)) { o[k] = [b[k]]; n++; continue; } const d = diff(a[k], b[k]); if (d !== undefined) { o[k] = d; n++; } } for (const k of Object.keys(a)) if (!(k in b)) { o['-' + k] = 0; n++; } return n ? o : undefined;
    }
    return same(a, b) ? undefined : [b];
  }
  const BAD = new Set(['__proto__', 'constructor', 'prototype', 'length']); // un clip puede venir de otra persona
  function patch(a, d) {
    if (Array.isArray(d)) return d[0]; if (!d || typeof d !== 'object') return a;
    const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    for (const k of Object.keys(d)) { if (BAD.has(k) || (Array.isArray(o) && !(+k < o.length))) continue; if (k[0] === '-') delete o[k.slice(1)]; else o[k] = patch(Object.prototype.hasOwnProperty.call(o, k) ? o[k] : {}, d[k]); }
    return o;
  }
  async function pipe(bytes, stream, max) {
    const out = [], r = new Blob([bytes]).stream().pipeThrough(stream).getReader(); let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); throw new Error('Clip demasiado grande.'); } out.push(value); }
    const all = new Uint8Array(n); let i = 0; for (const c of out) { all.set(c, i); i += c.length; } return all;
  }
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  // film: { sport, info, venue, you, map, wet }. Se trabaja a trocitos para no dar un tirón a mitad del partido.
  async function pack(film, frames) {
    const list = []; let prev = {}, t0 = frames.length ? frames[0].t : 0;
    for (let i = 0; i < frames.length; i++) { const f = frames[i], s = JSON.parse(JSON.stringify(Object.assign({}, f.s, { ev: undefined }))), d = diff(prev, s); prev = s; list.push(f.ev.length ? [Math.round((f.t - t0) * 1000), d || 0, f.ev] : [Math.round((f.t - t0) * 1000), d || 0]); if (i % 30 === 29) await breathe(); }
    const bytes = new TextEncoder().encode(JSON.stringify(Object.assign({ v: 1 }, film, { f: list })));
    return typeof CompressionStream === 'undefined' ? bytes : pipe(bytes, new CompressionStream('gzip'), Infinity);
  }
  async function unpack(bytes) {
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) { if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador no puede abrir el clip.'); bytes = await pipe(bytes, new DecompressionStream('gzip'), MAX_BYTES); }
    const c = JSON.parse(new TextDecoder().decode(bytes)); if (!c || c.v !== 1 || !SPORTS.includes(c.sport) || !Array.isArray(c.f) || !Array.isArray(c.info) || c.f.length < 2 || c.f.length > 1000 || c.info.length > 40) throw new Error('El clip está estropeado.');
    let s = {}, last = -1; const frames = c.f.map((q) => { s = patch(s, q[1] || {}); const t = num(q[0], 0) / 1000; if (!(t > last)) throw new Error('El clip está estropeado.'); last = t; return { t, s, ev: Array.isArray(q[2]) ? q[2].filter((e) => e && typeof e.e === 'string') : [] }; });
    if (c.sport === 'race' ? !frames.every((f) => Array.isArray(f.s.c) && f.s.c.length === c.info.length) : !frames.every((f) => Array.isArray(f.s.p) && f.s.p.length === c.info.length && f.s.b)) throw new Error('El clip está estropeado.');
    delete c.f; return { film: c, frames, dur: last };
  }

  // ---- ver
  // En qué fotograma cae el segundo `t`; `u` es cuánto falta para el siguiente.
  function where(frames, t) { let a = 0, b = frames.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (frames[m].t <= t) a = m; else b = m; } const A = frames[a], B = frames[Math.min(a + 1, frames.length - 1)]; return { i: a, u: clamp((t - A.t) / Math.max(1e-6, B.t - A.t), 0, 1) }; }
  const pace = (m, t) => (m.speed === 's' ? 0.45 : m.speed === 'm' && Math.abs(t - m.key) < 0.35 ? 0.28 : 1);
  // Los ajustes de un clip, siempre dentro de lo posible.
  function tidy(m, dur) {
    dur = Math.max(MIN_CUT, num(dur, MIN_CUT)); const a = clamp(num(m.in, 0), 0, dur - MIN_CUT), b = clamp(num(m.out, dur), a + MIN_CUT, dur);
    return { name: String(m.name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME) || 'Mi jugada', in: a, out: b, key: clamp(num(m.key, (a + b) / 2), 0, dur), speed: SPEEDS[m.speed] ? m.speed : 'n', cam: CAMS[m.cam] ? m.cam : 'wide' };
  }
  // Solo el trozo elegido: es lo que se manda (lo recortado no sale de aquí).
  const slice = (frames, a, b) => frames.filter((f) => f.t >= a - 1e-3 && f.t <= b + 1e-3);
  const b64 = { to(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); }, from(s) { const t = atob(s), out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out; } };
  return { SECONDS, MAX, MIN_CUT, NAME, SPORTS, SPEEDS, CAMS, recorder, tap, moment, pack, unpack, where, pace, tidy, slice, b64, diff, patch };
});
