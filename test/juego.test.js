'use strict';
// El movimiento de la interfaz y el espectáculo del partido: que esté enganchado, que no cambie reglas y que nunca estorbe.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const Dances = (() => { const w = {}; vm.runInNewContext(pub('dances.js'), { window: w, Math }); return w.Dances; })();
function load(calm) {
  const saved = {}, clock = { t: 1000 }, heard = [], R = { fx: {}, opts: { shake: true }, sfx: (n) => heard.push(n), teamColors: () => ({ c1: '#f00', c2: '#00f' }) }, w = { R, Dances, devicePixelRatio: 1, matchMedia: () => ({ matches: !!calm }) };
  const el = () => ({ style: {}, setAttribute() {}, remove() {}, getContext: () => new Proxy({}, { get: () => () => {} }) }), document = { hidden: true, addEventListener() {}, getElementById: () => null, createElement: el, body: { appendChild() {} } };
  vm.runInNewContext(pub('show.js'), { window: w, document, matchMedia: w.matchMedia, Dances, performance: { now: () => clock.t }, localStorage: { getItem: (k) => saved[k] || null, setItem: (k, v) => { saved[k] = v; } }, requestAnimationFrame: () => 0, setTimeout: () => 0, console, innerWidth: 1000, innerHeight: 600, Math, JSON, Number, Object, Array }); return { S: w.Show, R, clock, heard };
}
test('la canasta decisiva: solo al final y solo si decide', () => {
  const { S } = load(), d = (o, sport) => S.decides(Object.assign({ sc: [12, 10], t: 2 }, o), sport || 'basketball'); assert.ok(d()); assert.ok(!d({ t: 20 })); assert.ok(!d({ sc: [20, 10] })); assert.ok(!d({ tr: 1 }), 'entrenando no'); assert.ok(d({ t: 40, gold: true })); assert.ok(!d({ sc: [3, 1], tm: 1 }, 'football'));
});
test('la cámara lenta dura menos de un segundo y luego el tiempo va igual que siempre', () => {
  const { S } = load(); assert.equal(S.pace(1 / 60), 1 / 60); S.winner(); let real = 0; while (S.slow && real < 5) { const q = S.pace(1 / 60); assert.ok(q > 0 && q <= 1 / 60 + 1e-9); real += 1 / 60; } assert.ok(real < 1, 'dura ' + real); assert.equal(S.pace(1 / 60), 1 / 60); const c = load(true).S; c.winner(); assert.equal(c.pace(0.02), 0.02, 'con menos movimiento no hay');
});
test('récord: la primera vez solo se apunta y después avisa si lo bates', () => {
  const { S } = load(), rows = [['Puntos', (s) => s.p], ['Triples', (s) => s.t]]; assert.equal(S.record('basketball', rows, { p: 10, t: 3 }), null); assert.equal(S.record('basketball', rows, { p: 10, t: 2 }), null); const r = S.record('basketball', rows, { p: 9, t: 4 }); assert.equal(r.name, 'Triples'); assert.equal(r.v, 4); assert.equal(S.record('basketball', rows, { p: 10, t: 4 }), null, 'guarda la mejor de cada una'); assert.equal(S.record('volley', rows, { p: 99, t: 1 }), null, 'cada deporte lleva las suyas');
});
test('la ola: sale al remontar, pasa por todos y se acaba', () => {
  const { S, R, clock } = load(), v = (a, b) => ({ sport: 'basketball', you: 0, info: [{}, {}], s: { ph: 'play', sc: [a, b], p: [{}, {}] } }); S.tick(v(0, 0), {}); S.tick(v(0, 3), {}); S.tick(v(0, 6), {}); S.tick(v(3, 6), {}); assert.ok(!R.fx.wave); assert.ok(S.pop(0).k >= 1, 'el número salta'); S.tick(v(6, 6), {}); assert.ok(R.fx.wave, 'empata tras ir 6 abajo');
  let top = 0; for (let i = 0; i < 40; i++) { clock.t += 50; top = Math.min(top, S.wave(480)); } assert.ok(top < -20, 'se levantan'); clock.t += 3000; S.wave(480); assert.equal(R.fx.wave, null); assert.equal(S.wave(480), 0);
});
test('al acabar: quien gana baila y quien pierde aplaude o se sienta, sin números raros', () => {
  const { S } = load(); for (let i = 0; i < 6; i++) for (const won of [true, false]) for (let t = 0; t < 30; t += 0.7) { const o = S.after(won, i, { char: i, customization: {} }, t); assert.ok(o); for (const q of [].concat(o.hands || [], o.legs || []).flat(3)) assert.ok(Number.isFinite(q)); assert.ok(Number.isFinite(o.dy)); } assert.equal(load(true).S.after(true, 0, {}, 1), null);
});
test('la cuenta atrás siempre dibuja el número', () => { const { S } = load(); for (const left of [3, 2.99, 2.9, 2.5, 1.01, 0.4, 0]) { let n = 0; S.drop({ save() {}, restore() {}, translate() {}, scale() {}, globalAlpha: 1 }, 1, 1, left, () => n++); assert.equal(n, 1); } });
test('todo está enganchado y cargado en su orden', () => {
  const html = pub('index.html'), at = (f) => html.indexOf('"' + f); assert.ok(at('detail.js') < at('juice.js') && at('juice.js') < at('show.js') && at('show.js') < at('client.js')); assert.ok(html.includes('id="bootTip"'));
  for (const [f, w] of [['client.js', 'Show.vs('], ['client.js', 'Show.tick('], ['client.js', 'Show.pace('], ['client.js', 'Show.end('], ['client.js', 'Juice.shut'], ['render.js', 'Show.flames('], ['render.js', 'Show.wave('], ['football.js', 'Show.drop('], ['volley.js', 'Show.drop('], ['turbo-art.js', 'Show.drop('], ['shop-ui.js', 'flyHome('], ['cards-ui.js', 'ck-leaf'], ['podium.js', 'CATCH'], ['race-ui.js', 'calmly()']]) assert.ok(pub(f).includes(w), f + ' ' + w);
  const css = pub('juice.css'); assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length); assert.match(pub('show.js'), /pointer|keydown/);
});
