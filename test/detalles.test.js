'use strict';
// Detalles que solo se ven: que estén enganchados y que el último tiro salte cuando toca y no antes.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'), Sim = require('../public/sim.js');
function load() { const R = { fx: { rim: [{ nv: 0 }, { nv: 0 }], joy: null }, sfx: () => {}, opts: {} }, w = { R }; vm.runInNewContext(pub('detail.js'), { window: w, Sim, document: { hidden: false, addEventListener() {} }, performance, requestAnimationFrame: () => 0, setTimeout: () => 0, Math }); return { D: w.Detail, R }; }
const shot = (o) => Object.assign({ ph: 'play', t: 0.9, sc: [10, 12], b: { h: -1, fl: 1 }, p: [{}, {}] }, o);

test('el último tiro: solo con el balón en el aire, sin tiempo y si puede decidir', () => {
  const { D } = load(); assert.ok(D.deciding(shot(), 'basketball')); assert.ok(!D.deciding(shot({ t: 9 }), 'basketball'), 'queda tiempo'); assert.ok(!D.deciding(shot({ sc: [3, 12] }), 'basketball'), 'ya está decidido');
  assert.ok(!D.deciding(shot({ b: { h: 0, fl: 0 } }), 'basketball'), 'lo lleva en la mano'); assert.ok(!D.deciding(shot({ tr: 1 }), 'basketball'), 'entrenando no'); assert.ok(D.deciding(shot({ t: 40, ot: 1 }), 'basketball'), 'canasta de oro');
  assert.ok(D.deciding({ ph: 'play', tm: 0, sc: [1, 1], b: {}, hold: 0 }, 'turbo')); assert.ok(!D.deciding({ ph: 'play', tm: 5, sc: [1, 1], b: {} }, 'turbo'));
});
test('el cansancio llega al final y nunca en los grupos grandes ni entrenando', () => {
  const { D } = load(), at = (s, n) => { D.tire(Object.assign({ ph: 'play' }, s), n || 2); return D.tired; }; assert.equal(at({ t: 60 }), 0); assert.ok(at({ t: 5 }) > 0.7); assert.equal(at({ t: 5, tr: 1 }), 0); assert.equal(at({ tm: 5 }, 32), 0); assert.equal(at({ t: 0, ot: 1 }), 1);
});
test('la red se mueve distinto con un mate y con un tiro limpio, y siempre se para', () => {
  const { D } = load(); D.net(0, 'dunk'); D.net(1, 'swish'); for (let i = 0; i < 6; i++) D.netStep(1 / 60); assert.ok(D.nets[0].s > 0.2); assert.ok(D.nets[1].s < -0.1); for (let i = 0; i < 300; i++) D.netStep(1 / 60); assert.ok(D.nets.every((n) => Math.abs(n.s) < 0.01));
  D.goalNet(1, 0.5, 0.4, 1); D.goalStep(0.1); assert.ok(D.goalPush(1, 0.5, 0.4) > D.goalPush(1, 0.05, 0.9)); assert.equal(D.goalPush(-1, 0.5, 0.4), 0); D.goalStep(3); assert.equal(D.goalPush(1, 0.5, 0.4), 0);
});
test('los detalles están enganchados', () => {
  const html = pub('index.html'); assert.ok(html.indexOf('"detail.js') > html.indexOf('"render.js') && html.indexOf('"detail.js') < html.indexOf('"client.js')); for (const [f, w] of [['client.js', 'Detail.final('], ['client.js', 'Detail.card('], ['lobby.js', 'Detail.life('], ['lobby.js', 'Detail.coins('], ['render.js', 'Detail.bench('], ['foot-art.js', 'goalPush('], ['football.js', 'FootArt'], ['volley.js', 'SandArt'], ['volley-maps.js', 'SandArt.court(']]) assert.ok(pub(f).includes(w), f + ' ' + w);
});
test('portada: todos los gestos se pueden pedir, acaban solos y no dan números raros', () => {
  const { D } = load(), at = { x: 0, y: 0 }; assert.equal(D.ACTS.length, 18); assert.ok(!D.ACTS.includes("dance"), "los bailes se compran");
  for (const act of D.ACTS) { D.do(act); let seen = 0, t = 1000; for (let i = 0; i < 700; i++, t += 1 / 60) { const o = D.life(t, 1 / 60, at, { ball: true, soccer: true }); if (o.hands) seen++; for (const v of [...(o.hands || []).flat(), ...(o.legs || []), ...(o.ball || []), o.bob || 0, o.lean || 0, o.squat || 0]) assert.ok(Number.isFinite(v), act); } assert.ok(seen > 30, act); }
});
test('portada: si le tocas mucho se enfada y luego se marea', () => {
  const { D } = load(), got = []; for (let i = 0; i < 10; i++) got.push(D.poke()); assert.equal(got[3], ''); assert.equal(got[4], 'angry'); assert.equal(got[9], 'dizzy');
});
test('portada: los adornos vuelven siempre a su sitio y el choque de manos es solo con quien entra', () => {
  let clock = 0; const sounds = [], w = { R: { sfx: (s) => sounds.push(s) }, Detail: { do() {} }, Venue: { orb(x, a, b) { assert.ok(Number.isFinite(a) && Number.isFinite(b)); }, spots: () => ({ w: 1280, h: 700, kind: 'ball', balls: [{ x: 275, y: 560, r: 17 }], goals: [{ x: 278, y: 272, floor: 483 }, { x: 1002, y: 272, floor: 483 }], man: { x: 166, y: 539, k: 1, draw() {} } }) } };
  vm.runInNewContext(pub('toys.js'), { window: w, Detail: w.Detail, Venue: w.Venue, performance: { now: () => clock }, Math }); const T = w.Toys, x = new Proxy({}, { get: () => () => {}, set: () => true });
  assert.equal(T.sync({}), ''); assert.ok(!T.tap(640, 300)); assert.ok(T.tap(275, 560)); assert.ok(T.tap(166, 500)); assert.ok(!T.tap(275, 560), 'mientras vuela no se puede volver a tirar'); assert.equal(T.sync({}), 'b0,s');
  for (let i = 0; i < 400; i++) { clock += 16; T.paint(x); } assert.ok(!T.on); assert.equal(T.sync({}), ''); assert.ok(sounds.includes('smack'));
  assert.equal(T.arrivals(null, ['me']), null); const p = { code: 'A' }; assert.equal(T.arrivals(p, [1]), null); assert.equal(T.arrivals(p, [1, 2]).id, 2); clock += 3000; assert.equal(T.arrivals(p, [1, 2]), null); assert.equal(T.arrivals(p, [1, 2, 3]).id, 3); assert.equal(T.arrivals(p, [1, 2]), null, 'si se va, se corta');
});
test('la placa del nombre reserva sitio para la racha y el título, en la portada y en la tienda', () => {
  const src = pub('gear.js'), line = src.split('\n').find((l) => l.includes('C.tagRise = ')), C = {}; vm.runInNewContext(line, { C }); assert.equal(C.tagRise({}, 1), 13); assert.equal(C.tagRise({ streak: 1, title: 'x' }, 1), 27); assert.equal(C.tagRise({ streak: 9, title: 'x' }, 2), 88);
  for (const f of ['lobby.js', 'shop-ui.js']) assert.ok(pub(f).includes('Cosmetics.tagRise('), f);
});
