'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../public/sim.js');

global.Sim = Sim;
global.window = {};
require('../public/render.js');
const R = global.window.R;

test('2-point, 3-point, and dunk scores trigger distinct celebrations', () => {
  const cases = [
    { event: { e: 'score', p: 0 }, kind: 'two', title: '¡CANASTA!' },
    { event: { e: 'score', p: 1, three: 1 }, kind: 'three', title: '¡TRIPLE!' },
    { event: { e: 'score', p: 0, dunk: 1 }, kind: 'dunk', title: '¡BOOM!' },
  ];

  for (const { event, kind, title } of cases) {
    R.resetFx();
    R.onEvent(event, { color: () => '#fff' });
    assert.equal(R.fx.celebration.kind, kind);
    assert.equal(R.fx.celebration.title, title);
    assert.equal(R.fx.particles.length, R.scoreStyles[kind].particles);
    assert.ok(R.fx.particles.every((particle) => R.scoreStyles[kind].colors.includes(particle.color)));
  }
});

test('score celebration particles and banner expire cleanly', () => {
  R.resetFx();
  R.onEvent({ e: 'score', p: 1, three: 1 }, { color: () => '#fff' });
  R.updateFx(1.6);
  assert.equal(R.fx.celebration, null);
  assert.equal(R.fx.particles.length, 0);
});
