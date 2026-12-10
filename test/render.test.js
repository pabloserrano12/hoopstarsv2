'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../public/sim.js');

global.Sim = Sim;
global.window = {};
require('../public/render.js');
const R = global.window.R;

test('every animation pack references a supported full-screen effect', () => {
  for (const pack of Sim.ANIMATION_PACKS) {
    for (const styles of Object.values(pack.effects)) {
      assert.ok(styles.length > 0);
      assert.ok(styles.every((style) => R.scoreLooks[style]), pack.id);
    }
  }
});

test('2-point, 3-point, and dunk scores trigger distinct celebrations', () => {
  const cases = [
    { event: { e: 'score', p: 0, scorer: 2, fxIndex: 1 }, kind: 'two', title: '¡CANASTA!', animation: 'arcade' },
    { event: { e: 'score', p: 1, scorer: 3, three: 1, fxIndex: 2 }, kind: 'three', title: '¡TRIPLE!', animation: 'lightning' },
    { event: { e: 'score', p: 0, scorer: 2, dunk: 1, fxIndex: 0 }, kind: 'dunk', title: '¡BOOM!', animation: 'meteor' },
  ];

  for (const { event, kind, title, animation } of cases) {
    R.resetFx();
    let selectedFor = null;
    R.onEvent(event, { color: () => '#fff', animation: (player, category, index) => { selectedFor = [player, category, index]; return animation; } });
    assert.equal(R.fx.celebration.kind, kind);
    assert.equal(R.fx.celebration.title, title);
    assert.deepEqual(selectedFor, [event.scorer, kind, event.fxIndex]);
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
  assert.equal(R.fx.block.t, 0);
  assert.equal(R.fx.block.x, 400);
  assert.equal(R.fx.block.y, 200);
  assert.equal(R.fx.block.animation, 'lightning');
  assert.equal(R.fx.particles.length, 36);
  R.updateFx(0.8);
  assert.equal(R.fx.block, null);
  assert.equal(R.fx.particles.length, 0);
});

test('dunk blocks use the defender animation pack', () => {
  R.resetFx();
  let selectedFor = null;
  R.onEvent({ e: 'dunk_block', p: 0, blocker: 1, fxIndex: 2, x: 400, y: 200 }, {
    animation: (player, kind, index) => { selectedFor = [player, kind, index]; return 'inferno'; },
  });
  assert.deepEqual(selectedFor, [1, 'block', 2]);
  assert.equal(R.fx.block.animation, 'inferno');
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
