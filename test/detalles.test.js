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
  const html = pub('index.html'); assert.ok(html.indexOf('"detail.js') > html.indexOf('"render.js') && html.indexOf('"detail.js') < html.indexOf('"client.js')); for (const [f, w] of [['client.js', 'Detail.final('], ['client.js', 'Detail.card('], ['lobby.js', 'Detail.life('], ['lobby.js', 'Detail.coins('], ['render.js', 'Detail.bench('], ['football.js', 'goalPush(']]) assert.ok(pub(f).includes(w), f + ' ' + w);
});
