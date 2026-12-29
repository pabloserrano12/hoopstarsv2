/* Repeticiones: guarda los últimos segundos del partido y, al acabar, repite a cámara lenta las mejores jugadas.
   Solo datos (sin DOM), para poder probarla en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Replay = factory();
})(this, function () {
  const BEFORE = 2.2, AFTER = 0.9, STEP = 1 / 30, KEEP = 3, SLOW = 0.45;
  const worth = (e) => (e.e === 'dunk_block' ? 4 : e.e === 'block' ? 3 : e.e !== 'score' ? 0 : e.goal ? 3 : e.special ? 4 : e.volley ? (e.hot ? 3 : 1) : e.dunk ? 3 : e.three ? 2 : 1);
  const actor = (e) => (e.e === 'score' ? e.scorer : e.e === 'dunk_block' ? e.blocker : e.p) | 0;

  function recorder() { return { t: 0, last: -1, frames: [], waiting: [], clips: [], ev: [] }; }
  // Llamar en cada paso con el tiempo transcurrido, los sucesos y una función que da el estado.
  function record(r, dt, events, snap) {
    r.t += dt;
    for (const e of events) {
      r.ev.push(e);
      const value = worth(e); if (value) r.waiting.push({ at: r.t, value, p: actor(e) });
    }
    if (r.t - r.last >= STEP - 1e-6) {
      r.last = r.t; r.frames.push({ t: r.t, s: snap(), ev: r.ev }); r.ev = [];
      while (r.frames.length && r.frames[0].t < r.t - BEFORE - AFTER - 0.3) r.frames.shift();
    }
    while (r.waiting.length && r.t >= r.waiting[0].at + AFTER) save(r, r.waiting.shift());
  }
  function save(r, w) {
    const frames = r.frames.filter((f) => f.t >= w.at - BEFORE && f.t <= w.at + AFTER);
    if (frames.length < 10) return;
    r.clips.push({ at: w.at, value: w.value, p: w.p, frames });
    if (r.clips.length > KEEP + 1) { // fuera la peor (y, a igualdad, la más antigua), nunca la última
      let worst = 0; for (let i = 1; i < r.clips.length - 1; i++) if (r.clips[i].value < r.clips[worst].value) worst = i;
      r.clips.splice(worst, 1);
    }
  }
  // Mejores jugadas en orden; la que decide el partido siempre cierra.
  function finish(r) {
    while (r.waiting.length) save(r, r.waiting.shift());
    const best = r.clips.slice(-1).concat(r.clips.slice(0, -1).sort((a, b) => b.value - a.value)).slice(0, KEEP);
    return best.sort((a, b) => a.at - b.at);
  }
  // Estado entre dos fotogramas: se mueve todo menos lo que da un salto (un cambio de sitio).
  function blend(a, b, u) {
    const mix = (x, y, far) => (Math.abs(y - x) > far ? y : x + (y - x) * u), move = (x, y, far) => Object.assign({}, x, { x: mix(x.x, y.x, far), y: mix(x.y, y.y, far) });
    return Object.assign({}, a, { p: a.p.map((q, i) => (b.p[i] ? move(q, b.p[i], 140) : q)), b: move(a.b, b.b, 200), ev: [], cn: null, bt: 0 });
  }
  function player(clips) { return clips.length ? { clips, i: 0, t: clips[0].frames[0].t, n: 0 } : null; }
  // Avanza y devuelve { s, p, ev, cut }: estado interpolado, protagonista y sucesos que acaban de pasar.
  function play(pl, dt) {
    let clip = pl.clips[pl.i], cut = false;
    const near = Math.abs(pl.t - clip.at) < 0.35;
    pl.t += dt * (near ? SLOW * 0.55 : SLOW);
    if (pl.t >= clip.frames[clip.frames.length - 1].t) { pl.i = (pl.i + 1) % pl.clips.length; clip = pl.clips[pl.i]; pl.t = clip.frames[0].t; pl.n = 0; cut = true; }
    const ev = [], from = pl.n;
    while (pl.n < clip.frames.length - 2 && clip.frames[pl.n + 1].t <= pl.t) pl.n++;
    for (let i = from + 1; i <= pl.n; i++) ev.push(...clip.frames[i].ev);
    const a = clip.frames[pl.n], b = clip.frames[pl.n + 1], u = Math.max(0, Math.min(1, (pl.t - a.t) / (b.t - a.t)));
    const s = Object.assign(blend(a.s, b.s, u), { sp: null, ph: a.s.ph === 'scored' ? 'scored' : 'play' });
    return { s, p: clip.p, ev, cut };
  }
  return { worth, blend, recorder, record, finish, player, play };
});
