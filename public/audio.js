/* Banda sonora: synthwave hecha en el momento (sin archivos). La melodía se inventa sobre la marcha y cada 8 compases cambia
   el arreglo, así que no se repite. Suena por la salida de música de SoundFX, que tiene su propia barra de volumen. */
(function () {
  'use strict';
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // Cada tema: tempo, acordes (uno por compás), escala de la melodía y dibujo de cada instrumento en 16 pasos (0-9 = fuerza).
  const SONGS = {
    menu: { bpm: 94, swing: 0.16, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 65]], scale: [0, 2, 4, 7, 9], kick: '9.....6.9..5....', snare: '....8.......8..3', hat: '6.4.6.4.6.4.6.45', bass: '9..5..9.5...7.5.', arp: '5..4..5..4..5.4.', wave: 'triangle', pad: 1, calm: true },
    match: { bpm: 116, swing: 0.03, chords: [[52, 55, 59, 62], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 60]], scale: [4, 7, 9, 11, 2], kick: '9...9...9...9.4.', snare: '....9.......9...', hat: '3.7.3.7.3.7.3.75', bass: '9.66.96.9.66.967', arp: '6.4.6.4.6.4.6.46', wave: 'sawtooth', pad: 0.8 },
    race: { bpm: 126, swing: 0, chords: [[45, 52, 57, 60], [41, 48, 53, 57], [48, 52, 55, 60], [43, 50, 55, 59]], scale: [9, 0, 2, 4, 7], kick: '9...9...9...9...', snare: '....9.......9..4', hat: '..8...8...8...85', bass: '6966696669666967', arp: '6464646464646464', wave: 'sawtooth', pad: 1 },
    boss: { bpm: 138, swing: 0, chords: [[50, 53, 57, 60], [50, 53, 57, 60], [46, 50, 53, 57], [49, 52, 57, 61]], scale: [2, 5, 7, 9, 0], kick: '9..59..59..59.55', snare: '....9.......9.44', hat: '7575757575757575', bass: '9.99.99.9.99.997', arp: '9.6.6.9.6.6.9.6.', wave: 'square', pad: 0.7 },
    club: { bpm: 104, swing: 0.1, chords: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]], scale: [5, 7, 9, 0, 4], kick: '9..5..9...9.....', snare: '....8.......8...', hat: '6.6.6.6.6.6.6.66', bass: '9.....7.9...5...', arp: '..5..5....5..5..', wave: 'triangle', pad: 1, calm: true },
  };
  // Arreglo de cada bloque de 8 compases: qué instrumentos tocan. Con tensión (final de partido, última vuelta) tocan todos.
  const PARTS = [{ drums: 1, arp: 0, lead: 0 }, { drums: 1, arp: 1, lead: 0 }, { drums: 1, arp: 0, lead: 1 }, { drums: 1, arp: 1, lead: 1 }, { drums: 0, arp: 1, lead: 0 }, { drums: 1, arp: 1, lead: 1 }];
  const RHYTHMS = ['9..7..6.9...7...', '9...7.7...9.6...', '..9.7...9..7....', '9.7...9.....7.6.', '9.......7..6..7.'];
  let ctx = null, bus = null, pump0 = null, echo = null, noiseBuf = null, volume = 0.5, name = '', step = 0, nextAt = 0, timer = 0, heat = 0, enabled = true, melody = null;

  function setup() {
    if (ctx) return true; ctx = SoundFX.context; if (!ctx) return false;
    bus = ctx.createGain(); bus.gain.value = 0; bus.connect(SoundFX.music); pump0 = ctx.createGain(); pump0.connect(bus); // pump0 baja con cada bombo: el «bombeo» de la synthwave
    echo = ctx.createDelay(1); const back = ctx.createGain(), wet = ctx.createGain(), dull = ctx.createBiquadFilter(); echo.delayTime.value = 0.38; back.gain.value = 0.36; wet.gain.value = 0.5; dull.type = 'lowpass'; dull.frequency.value = 2200; echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(wet); wet.connect(pump0);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function env(t, vol, dur, attack, to) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(to); return g; }
  function osc(type, freq, t, dur, vol, cut, o) {
    o = o || {}; const s = ctx.createOscillator(), g = env(t, vol, dur, o.a, o.dest || pump0); s.type = type; s.frequency.setValueAtTime(freq, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur * 0.6); if (o.tune) s.detune.value = o.tune;
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * (o.close || 0.4)), t + dur); s.connect(f); f.connect(g); } else s.connect(g);
    if (o.echo) g.connect(echo); s.start(t); s.stop(t + dur + 0.03);
  }
  function hiss(t, dur, vol, type, freq) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(t, vol, dur, 0.002, bus); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  const lv = (pat, i) => (pat[i] === '.' ? 0 : +pat[i] / 9), pick = (l) => l[Math.floor(Math.random() * l.length)];

  // Frase nueva de 2 compases: pasos cortos por la escala, que cae en una nota del acorde al empezar. Se usa como A A' B A'.
  function motif(S) { const rows = [pick(RHYTHMS), pick(RHYTHMS)], out = []; let at = Math.floor(Math.random() * 5) + 3; for (let i = 0; i < 32; i++) { const v = lv(rows[i >> 4], i % 16); if (v) { at = Math.max(0, Math.min(9, at + pick([-2, -1, -1, 0, 1, 1, 2]))); out.push({ i, at, v }); } } return { S, out }; }
  function leadNote(S, bar, i, chord) {
    if (!melody || melody.S !== S || (bar % 8 === 0 && i === 0)) melody = { S, a: motif(S), b: motif(S) }; const q = (bar >> 1) % 4, m = q === 2 ? melody.b : melody.a, n = m.out.find((x) => x.i === (bar % 2) * 16 + i); if (!n) return null;
    const sorted = S.scale.slice().sort((a, b) => a - b), at = n.at + (q === 1 && n.i > 20 ? 1 : 0); let note = 60 + sorted[at % 5] + 12 * Math.floor(at / 5); if (n.i % 16 === 0) note = chord.map((c) => { while (c < note - 6) c += 12; while (c > note + 6) c -= 12; return c; }).sort((a, b) => Math.abs(a - note) - Math.abs(b - note))[0]; return { note: note + 12 * (S.calm ? 0 : 1) - (note > 74 ? 12 : 0), v: n.v };
  }

  function schedule(S, n, t, len) {
    const i = n % 16, bar = Math.floor(n / 16), chord = S.chords[bar % S.chords.length], hot = heat > 0.5, part = hot ? { drums: 1, arp: 1, lead: 1 } : PARTS[(bar >> 3) % PARTS.length], fill = bar % 8 === 7 && i >= 12, root = NOTE(chord[0] - (chord[0] > 50 ? 24 : 12));
    let v = lv(S.kick, i) * (part.drums || i === 0 ? 1 : 0); if (v && !fill) { osc('sine', 155, t, 0.26, 0.6 * v, 0, { to: 44, dest: bus }); pump0.gain.setTargetAtTime(1 - 0.55 * v, t, 0.008); pump0.gain.setTargetAtTime(1, t + 0.05, 0.09); }
    v = fill ? 0.5 + (i - 12) * 0.14 : part.drums ? lv(S.snare, i) : 0; if (v) { hiss(t, 0.17, 0.2 * v, 'highpass', 1400); osc('triangle', 205, t, 0.1, 0.15 * v, 0, { to: 125, dest: bus }); }
    v = lv(S.hat, i); if (v && (part.drums || i % 4 === 2)) hiss(t, i % 4 === 2 && !S.calm ? 0.1 : 0.035, (hot ? 0.075 : 0.06) * v, 'highpass', 7600);
    v = lv(S.bass, i); if (v) { const f = root * (!S.calm && i % 2 ? 2 : 1); osc('sawtooth', f, t, len * 1.6, 0.17 * v, hot ? 1100 : S.calm ? 480 : 720, { q: 4, close: 0.25 }); osc('sine', root, t, len * 1.6, 0.15 * v); }
    if (S.pad && i === 0) chord.forEach((c) => { for (const tune of [-8, 8]) osc('sawtooth', NOTE(c), t, len * 17, 0.021 * S.pad, (hot ? 1500 : 850) + Math.sin(bar * 0.7) * 350, { a: len * 3, tune, close: 0.7 }); });
    v = lv(S.arp, i); if (v && part.arp) osc(S.calm ? 'triangle' : 'square', NOTE(chord[(n * 3) % 4] + 12 * (1 + ((n >> 2) % 2))), t, len * 1.5, (S.calm ? 0.034 : 0.02) * v, 2600, { echo: true });
    const l = part.lead && leadNote(S, bar, i, chord); if (l) for (const tune of [-5, 5]) osc(S.wave, NOTE(l.note), t, len * 3.4, (S.wave === 'triangle' ? 0.05 : 0.026) * l.v, 2300, { a: 0.015, tune, echo: true });
  }
  function pump() {
    const S = SONGS[name]; if (!S || !ctx || ctx.state !== 'running') return;
    const len = 60 / (S.bpm * (heat > 0.5 ? 1.06 : 1)) / 4; echo.delayTime.value = len * 3;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.06;
    while (nextAt < ctx.currentTime + 0.35) { schedule(S, step, nextAt + (step % 2 ? S.swing * len : 0), len); nextAt += len; step++; }
  }
  const Music = {
    SONGS,
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); SoundFX.setMusicVolume(volume); },
    // Se llama en cada fotograma: elige tema, sube la tensión y baja si habla el comentarista.
    update(want) {
      SoundFX.crowd(want.crowd || 0); enabled = !document.hidden && !R.isMuted() && volume > 0;
      if (!setup() || ctx.state !== 'running') return;
      const on = enabled && want.song, now = ctx.currentTime;
      if (on && want.song !== name) { name = want.song; step = 0; nextAt = now + 0.12; bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(0.0001, now); }
      heat = want.heat || 0;
      bus.gain.setTargetAtTime(on ? 0.44 * (want.duck ? 0.35 : 1) * (want.level == null ? 1 : want.level) : 0, now, 0.18);
      if (on && !timer) timer = setInterval(pump, 90); else if (!on && timer) { clearInterval(timer); timer = 0; }
    },
    now: () => ({ name, step, playing: !!timer, gain: bus ? bus.gain.value : 0 }),
  };
  window.Music = Music;
})();
