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
    { event: { e: 'score', p: 0, scorer: 2 }, kind: 'two', title: '¡CANASTA!', key: 'score2', animation: 'arcade' },
    { event: { e: 'score', p: 1, scorer: 3, three: 1 }, kind: 'three', title: '¡TRIPLE!', key: 'score3', animation: 'lightning' },
    { event: { e: 'score', p: 0, scorer: 2, dunk: 1 }, kind: 'dunk', title: '¡BOOM!', key: 'scoreDunk', animation: 'meteor' },
  ];

  for (const { event, kind, title, key, animation } of cases) {
    R.resetFx();
    let selectedFor = null;
    R.onEvent(event, { color: () => '#fff', animation: (player, category) => { selectedFor = [player, category]; return animation; } });
    assert.equal(R.fx.celebration.kind, kind);
    assert.equal(R.fx.celebration.title, title);
    assert.deepEqual(selectedFor, [event.scorer, key]);
    assert.equal(R.fx.celebration.animation, animation);
    assert.equal(R.fx.particles.length, R.scoreLooks[animation].particles);
    assert.ok(R.fx.particles.every((particle) => R.scoreLooks[animation].colors.includes(particle.color)));
  }
});

test('score celebration particles and banner expire cleanly', () => {
  R.resetFx();
  R.onEvent({ e: 'score', p: 1, three: 1 }, { color: () => '#fff' });
  R.updateFx(1.6);
  assert.equal(R.fx.celebration, null);
  assert.equal(R.fx.particles.length, 0);
});

test('dunks and 3-pointers get a synthesized narrator line while 2-pointers stay silent', () => {
  const spoken = [];
  const previous = {
    utterance: global.window.SpeechSynthesisUtterance,
    synthesis: global.window.speechSynthesis,
  };
  global.window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  global.window.speechSynthesis = { cancel() {}, speak(utterance) { spoken.push(utterance.text); } };
  R.setMuted(false);
  R.narrate('two');
  R.narrate('three');
  R.narrate('dunk');
  assert.equal(spoken.length, 2);
  assert.ok(spoken.every((line) => /From downtown|Nothing but net|Splash|In your face|Posterized|Straight through the rim/.test(line)));
  global.window.SpeechSynthesisUtterance = previous.utterance;
  global.window.speechSynthesis = previous.synthesis;
});
