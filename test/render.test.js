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

test('blocks trigger a separate impact burst and then clear', () => {
  R.resetFx();
  R.onEvent({ e: 'block', x: 400, y: 200 }, {});
  assert.deepEqual(R.fx.block, { t: 0, x: 400, y: 200 });
  assert.equal(R.fx.particles.length, 36);
  R.updateFx(0.8);
  assert.equal(R.fx.block, null);
  assert.equal(R.fx.particles.length, 0);
});

test('score and block narration prefers an English male voice with emphatic delivery', () => {
  const spoken = [];
  const maleVoice = { name: 'Microsoft David - English (United States)', lang: 'en-US' };
  const previous = {
    utterance: global.window.SpeechSynthesisUtterance,
    synthesis: global.window.speechSynthesis,
    random: Math.random,
  };
  global.window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  global.window.speechSynthesis = { getVoices: () => [{ name: 'English Voice', lang: 'en-US' }, maleVoice], cancel() {}, speak(utterance) { spoken.push(utterance); } };
  try {
    Math.random = () => 0;
    R.setMuted(false);
    for (const kind of ['two', 'three', 'dunk', 'block']) R.narrate(kind);
    assert.equal(spoken.length, 4);
    assert.ok(spoken.every((utterance) => utterance.voice === maleVoice && utterance.volume === 1 && utterance.pitch > 0.9 && utterance.rate > 1));
    assert.ok(spoken.some((utterance) => utterance.text === 'IN YOUR FACE!!!'));
    assert.ok(spoken.some((utterance) => utterance.text === 'REJECTED!!!'));
  } finally {
    global.window.SpeechSynthesisUtterance = previous.utterance;
    global.window.speechSynthesis = previous.synthesis;
    Math.random = previous.random;
  }
});
