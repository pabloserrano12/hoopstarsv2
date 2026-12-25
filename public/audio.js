/* Banda sonora: música hecha en el momento con el sintetizador del navegador (sin archivos) y ambiente de pabellón. */
(function () {
  'use strict';
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // Cada tema: tempo, acordes (uno por compás) y dibujo de cada instrumento en 16 pasos.
  const SONGS = {
    menu: { bpm: 94, swing: 0.16, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 65]], kick: '9.....6.9..5....', snare: '....9.......9..3', hat: '7.4.7.4.7.4.7.46', bass: '9..5..9.5...7.5.', stab: '..6.....6.....5.', lead: [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 72, 0, 0, 74, 0], leadBars: 2, wave: 'triangle' },
    match: { bpm: 122, swing: 0.04, chords: [[52, 55, 59, 62], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 60]], kick: '9...9...9...9.4.', snare: '....9.......9...', hat: '3.7.3.7.3.7.3.75', bass: '9.59.5.79.59..57', stab: '...6..6....6..6.', lead: [0, 0, 71, 0, 0, 74, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0], leadBars: 4, wave: 'square' },
    boss: { bpm: 138, swing: 0, chords: [[50, 53, 57, 60], [50, 53, 57, 60], [46, 50, 53, 57], [49, 52, 57, 61]], kick: '9..59..59..59.55', snare: '....9.......9.44', hat: '7575757575757575', bass: '9.99.99.9.99.997', stab: '9.....9.....9...', lead: [74, 0, 77, 0, 81, 0, 77, 0, 82, 0, 81, 0, 77, 0, 73, 0], leadBars: 2, wave: 'sawtooth' },
    club: { bpm: 104, swing: 0.1, chords: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]], kick: '9..5..9...9.....', snare: '....8.......8...', hat: '6.6.6.6.6.6.6.66', bass: '9.....7.9...5...', stab: '..5..5....5..5..', lead: [0, 0, 77, 0, 76, 0, 72, 0, 0, 0, 69, 0, 72, 0, 0, 0], leadBars: 4, wave: 'triangle' },
  };
  let ctx = null, bus = null, crowd = null, noiseBuf = null, volume = 0.5, name = '', step = 0, nextAt = 0, timer = 0, heat = 0, crowdLevel = 0, enabled = true;

  function setup() {
    const a = R.audio && R.audio(); if (!a || !a.ctx) return false;
    if (ctx) return true;
    ctx = a.ctx; bus = ctx.createGain(); bus.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; bus.connect(comp); comp.connect(a.out);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Murmullo del público: ruido filtrado con dos tonos de voz y un vaivén lento.
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; crowd = ctx.createGain(); crowd.gain.value = 0;
    for (const [f, q, v] of [[420, 0.9, 1], [980, 1.3, 0.5]]) { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; src.connect(b); b.connect(g); g.connect(crowd); }
    const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 0.23; depth.gain.value = 0.012; lfo.connect(depth); depth.connect(crowd.gain); lfo.start();
    crowd.connect(a.out); src.start();
    return true;
  }
  const env = (t, vol, dur, attack) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(bus); return g; };
  function osc(type, freq, t, dur, vol, cut, to) {
    const o = ctx.createOscillator(), g = env(t, vol, dur); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.4), t + dur); o.connect(f); f.connect(g); } else o.connect(g);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function hiss(t, dur, vol, type, freq) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(t, vol, dur, 0.002); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  const lv = (pat, i) => (pat[i] === '.' ? 0 : +pat[i] / 9);

  function schedule(S, n, t, len) {
    const i = n % 16, bar = Math.floor(n / 16), chord = S.chords[bar % S.chords.length], full = bar % 16 >= 4 || heat > 0.5, hot = heat > 0.5;
    let v = lv(S.kick, i); if (v) osc('sine', 150, t, 0.24, 0.55 * v, 0, 46);
    v = lv(S.snare, i); if (v && full) { hiss(t, 0.15, 0.24 * v, 'highpass', 1500); osc('triangle', 210, t, 0.09, 0.16 * v, 0, 130); }
    v = lv(S.hat, i); if (v && (full || i % 4 === 0)) hiss(t, hot && i % 4 === 2 ? 0.12 : 0.035, 0.075 * v, 'highpass', 7600);
    v = lv(S.bass, i); if (v) osc('sawtooth', NOTE(chord[i % 8 === 7 ? 2 : 0] - 12), t, len * 1.7, 0.2 * v, hot ? 900 : 520);
    v = lv(S.stab, i); if (v && full) chord.forEach((c, k) => osc(S.wave === 'triangle' ? 'triangle' : 'sawtooth', NOTE(c + 12) * (1 + k * 0.0012), t, len * 2.2, 0.034 * v, 1700));
    const l = S.lead[i]; if (l && bar % (S.leadBars * 2) >= S.leadBars && full) osc(S.wave, NOTE(l), t, len * 2.6, 0.05, 2400);
    if (hot && i % 2 === 0) osc('square', NOTE(chord[(n >> 1) % 4] + 24), t, len, 0.016, 3200);
  }
  function pump() {
    const S = SONGS[name]; if (!S || !ctx || ctx.state !== 'running') return;
    const len = 60 / (S.bpm * (heat > 0.5 ? 1.06 : 1)) / 4;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.06;
    while (nextAt < ctx.currentTime + 0.35) { schedule(S, step, nextAt + (step % 2 ? S.swing * len : 0), len); nextAt += len; step++; }
  }
  const Music = {
    SONGS,
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); },
    // Se llama en cada fotograma: elige tema, sube la tensión y baja si habla el comentarista.
    update(want) {
      enabled = !document.hidden && !R.isMuted() && volume > 0;
      if (!setup() || ctx.state !== 'running') return;
      const on = enabled && want.song, now = ctx.currentTime;
      if (on && want.song !== name) { name = want.song; step = 0; nextAt = now + 0.12; bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(0.0001, now); }
      heat = want.heat || 0;
      bus.gain.setTargetAtTime(on ? volume * 0.55 * (want.duck ? 0.35 : 1) * (want.level == null ? 1 : want.level) : 0, now, 0.18);
      const c = !document.hidden && !R.isMuted() && want.crowd ? 0.035 + want.crowd * 0.075 : 0;
      if (Math.abs(c - crowdLevel) > 0.004) { crowdLevel = c; crowd.gain.setTargetAtTime(c, now, c ? 0.5 : 0.25); }
      if (on && !timer) timer = setInterval(pump, 90); else if (!on && timer) { clearInterval(timer); timer = 0; }
    },
    now: () => ({ name, step, playing: !!timer, gain: bus ? bus.gain.value : 0 }),
  };
  window.Music = Music;
})();
