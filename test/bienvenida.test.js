'use strict';
// Quien entra por primera vez: el tutorial de Boti, a jugar sin esperas y una portada que crece con los partidos.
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

test('lo primero es el tutorial, que toca los cinco deportes; el nombre se pide con el resultado', () => {
  const intro = read('intro.js'), client = read('client.js');
  assert.ok(!/<input/.test(intro)); assert.ok(/const first = .*Tutorial\.tour\(\)/.test(intro)); assert.ok(/const first = .*!app\.invited/.test(intro), 'con una invitación se entra directo al grupo');
  const tuto = read('tutorial.js'), tour = tuto.slice(tuto.indexOf('const TOUR'), tuto.indexOf('const STUCK')); assert.deepEqual([...tour.matchAll(/\{ sport: '(\w+)'/g)].map((m) => m[1]), ['basketball', 'basketball', 'football', 'volley', 'turbo', 'race']); assert.ok(tuto.includes('data-act="tour-skip"'));
  assert.ok(/first: true, brisk: true/.test(client), 'el primer partido va sin presentación'); assert.ok(client.includes('id="endName"'));
});

test('los cinco deportes se ven con su nombre y todo lo nuevo está en inglés', () => {
  const html = read('index.html'), pick = /id="sportPick".*?<\/div>/s.exec(html)[0], names = [...pick.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(names, ['Baloncesto', 'Fútbol', 'Voleibol', 'Turbogol', 'Carreras']);
  for (const s of [...names, '¿Con qué nombre guardamos tu resultado?', 'Saltar tutorial ✕', 'Jugar con amigos', '¡Hola! Soy Boti', 'Otra vez']) assert.ok(t(s) !== s || s === 'Turbogol', 'sin inglés: ' + s);
});

test('se puede jugar con amigos desde el principio y las aventuras llegan a los cinco partidos', () => {
  const css = read('home.css'), client = read('client.js'), hidden = css.split('\n').filter((l) => /^\.lobby.*data-stage.*display: none/.test(l)).join('\n');
  assert.ok(/:not\(\[data-stage="4"\]\) \.c-adv/.test(hidden)); assert.ok(!/c-friends|lbGroup|lb-under|accountBar/.test(hidden)); assert.ok(client.includes('matches >= 5 ? 4'));
});

test('Boti explica todas las pantallas del menú, se puede saltar y todo está en inglés', () => {
  const guide = read('guide.js'), html = read('index.html'), box = {}; vm.runInNewContext(guide.slice(guide.indexOf('const acc ='), guide.indexOf('const PAGES')) + ';out.NEWS = NEWS; out.TOURS = TOURS;', { out: box });
  for (const page of Object.keys(box.TOURS)) assert.ok(html.includes('data-menu-section="' + page + '"'), page);
  for (const page of ['player', 'friends', 'modes', 'pass', 'clips', 'adventures', 'options']) assert.ok(box.TOURS[page], page);
  for (const s of [...box.NEWS, ...Object.values(box.TOURS)].flat()) for (const x of [s.title, s.text]) assert.ok(t(x) !== x || ['Clips'].includes(x), 'sin inglés: ' + x);
  assert.ok(guide.includes('data-act="boti-skip"')); assert.ok(box.NEWS[0].some((s) => s.acc), 'recomienda la cuenta desde el principio');
});

test('el deporte se elige con un botón que abre las cinco tarjetas, cada una con su dibujo', () => {
  const html = read('index.html'), scenes = read('scenes.js'), lobby = read('lobby.js'), sheet = html.slice(html.indexOf('id="sportSheet"'), html.indexOf('data-menu-subsection="local"'));
  assert.ok(html.includes('id="lbSport" data-act="sport-open"')); assert.ok(sheet.includes('data-act="sport-close"'));
  for (const id of ['basketball', 'football', 'volley', 'turbo', 'race']) { assert.ok(sheet.includes('data-sport="' + id + '"') && sheet.includes('data-scene="sport-' + id + '"'), id); assert.ok(scenes.includes("'sport-" + id + "'(") && new RegExp('MINI = .*' + id + ': \\[').test(scenes), 'sin dibujo: ' + id); }
  for (const act of ['sport-open', 'sport-close']) assert.ok(lobby.includes("Game.acts['" + act + "']"), act);
  for (const m of sheet.matchAll(/<small>([^<]+)<\/small>/g)) assert.ok(t(m[1]) !== m[1], 'sin inglés: ' + m[1]);
});

test('la pantalla de carga: mismas frases en los dos idiomas, dibujos ligeros y duración de 3 a 5 segundos', () => {
  const html = read('index.html'), m = /var ONLY='([^']*)'.*?T=l==='en'\?(\[.*?\]):(\[.*?\]),ok=/s.exec(html), en = vm.runInNewContext(m[2]), es = vm.runInNewContext(m[3]);
  assert.ok(es.length >= 20); assert.equal(es.length, en.length); assert.equal(m[1].length, es.length); assert.equal(new Set(es).size, es.length);
  const art = [...html.matchAll(/src="(carga-[\w-]+\.webp)\?v=/g)].map((a) => a[1]); assert.equal(art.length, 4);
  assert.ok(art.reduce((n, a) => n + fs.statSync(path.join(__dirname, '../public', a)).size, 0) < 250000);
  const ex = read('extras.js'), min = +/'carga'\) \? 0 : (\d+)/.exec(ex)[1], max = +/MAX = MIN \? (\d+)/.exec(ex)[1]; assert.ok(min >= 3000 && max <= 5000 && min < max);
});

test('el acabado de la interfaz no pesa: sin desenfoques ni animaciones sin fin, y la portada de la tienda no arranca el motor de coches', () => {
  const css = read('finish.css'); assert.ok(css.length < 32000, 'finish.css: ' + css.length);
  assert.ok(!/backdrop-filter\s*:/.test(css)); assert.ok(!/infinite/.test(css)); assert.ok(!/url\((?!data:|#)/.test(css), 'texturas dentro del propio archivo');
  const html = read('index.html'); assert.ok(html.indexOf('finish.css') > html.indexOf('theme.css'));
  for (const [, id] of html.matchAll(/class="gi"[^>]*><use href="#(\w+)"/g)) assert.ok(html.includes('<symbol id="' + id + '"'), id);
  for (const [, id] of (css + html.match(/<defs><linearGradient id="gSt"[\s\S]*?<\/svg>/)[0]).matchAll(/url\(#(g\w+)\)/g)) assert.ok(html.includes('id="' + id + '"'), id);
  const shop = read('shop-ui.js'); assert.equal((shop.match(/sec !== 'garage'\)/g) || []).length, 2); assert.match(read('race-ui.js'), /easy && !hot \? null : calmly\(\)/);
});
