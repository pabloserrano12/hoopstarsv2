'use strict';
// Quien entra por primera vez: un solo botón, a jugar sin esperas y una portada que crece con los partidos.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'), { words } = require('../public/en.js'), t = require('../public/i18n.js').translator(words);

test('el sonido arranca sea cual sea la frecuencia del aparato', () => {
  for (const rate of [16000, 44100, 48000, 96000]) {
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    const node = (extra) => Object.assign({ connect() {}, disconnect() {}, start() {}, stop() {}, gain: param(), frequency: param(), Q: param(), detune: param(), threshold: param(), ratio: param(), attack: param(), release: param(), playbackRate: param() }, extra); let room = null;
    class AudioContext {
      constructor() { this.sampleRate = rate; this.state = 'running'; this.currentTime = 1; this.destination = {}; }
      createBuffer(n, length, sampleRate) { const ch = Array.from({ length: n }, () => new Float32Array(length)); return { length, sampleRate, getChannelData: (i) => ch[i], copyToChannel(v, i) { ch[i].set(v); } }; }
      createConvolver() { return Object.defineProperty(node(), 'buffer', { set: (b) => { if (b.sampleRate !== rate) throw new Error('NotSupportedError'); room = b; } }); } // igual que el navegador
      createGain() { return node(); } createBiquadFilter() { return node(); } createOscillator() { return node(); } createBufferSource() { return node(); } createDynamicsCompressor() { return node(); } createStereoPanner() { return node({ pan: param() }); } createWaveShaper() { return node(); }
    }
    const box = { AudioContext, Math, Float32Array, setTimeout, clearTimeout, console }; box.window = box.self = box.globalThis = box; vm.createContext(box); vm.runInContext(read('soundfx.js'), box);
    assert.equal(box.SoundFX.unlock(), true, rate + ' Hz'); assert.equal(box.SoundFX.play('door'), true, rate + ' Hz');
    assert.ok(Math.abs(room.length / rate - 1.1) < 0.01, 'el eco dura lo mismo'); assert.ok(room.getChannelData(0).some((v) => v), 'y no está vacío');
  }
});

test('la primera pantalla tiene un botón y no pide nada; el nombre se pide con el resultado', () => {
  const intro = read('intro.js'), client = read('client.js');
  assert.ok(!/<input/.test(intro)); assert.ok(intro.includes("(back ? '<ul class=\"in-rules\">'"), 'las reglas, solo desde Ajustes');
  assert.ok(/first: true, brisk: true/.test(client), 'el primer partido va sin presentación'); assert.ok(client.includes('id="endName"'));
});

test('los cinco deportes se ven con su nombre y todo lo nuevo está en inglés', () => {
  const html = read('index.html'), pick = /id="sportPick".*?<\/div>/s.exec(html)[0], names = [...pick.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Baloncesto', 'Fútbol', 'Voleibol', 'Turbogol', 'Carreras']);
  for (const s of [...names, '¿Con qué nombre guardamos tu resultado?', 'Elegir otro deporte', 'Enséñame a jugar', 'Ya tengo cuenta', 'Otra vez']) assert.ok(t(s) !== s || s === 'Turbogol', 'sin inglés: ' + s);
});
