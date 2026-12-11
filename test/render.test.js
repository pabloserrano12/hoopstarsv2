'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../public/sim.js');

global.Sim = Sim;
global.window = {};
require('../public/render.js');
const R = global.window.R;

test('fit scan stages every player together before scanning each player upward', () => {
  const twoPlayers = Sim.createGame({ players: [{}, {}], countdown: Sim.FIT_ENTRY_SECONDS + 2 * Sim.FIT_PLAYER_SECONDS, intro: true });
  let state = R.getFitCheckState(Sim.snapshot(twoPlayers), 2);
  assert.equal(state.entering, true);
  assert.equal(state.entryProgress, 0);

  Sim.step(twoPlayers, Sim.FIT_ENTRY_SECONDS + 0.1);
  state = R.getFitCheckState(Sim.snapshot(twoPlayers), 2);
  assert.equal(state.entering, false);
  assert.equal(state.playerIndex, 0);
  assert.ok(state.scanProgress > 0 && state.scanProgress < 0.1);

  const fourPlayers = Sim.createGame({ players: [{}, {}, {}, {}], countdown: Sim.FIT_ENTRY_SECONDS + 4 * Sim.FIT_PLAYER_SECONDS, intro: true });
  Sim.step(fourPlayers, Sim.FIT_ENTRY_SECONDS + 2 * Sim.FIT_PLAYER_SECONDS + 0.5);
  state = R.getFitCheckState(Sim.snapshot(fourPlayers), 4);
  assert.equal(state.playerIndex, 2);
  assert.equal(state.entering, false);
});

test('every animation pack references a supported full-screen effect', () => {
  for (const pack of Sim.ANIMATION_PACKS) {
    for (const styles of Object.values(pack.effects)) {
      assert.ok(styles.length > 0);
      assert.ok(styles.every((style) => R.scoreLooks[style]), pack.id);
    }
  }
});

test('2-point, 3-point, and dunk scores trigger the selected commentary moment', () => {
  const cases = [
    { event: { e: 'score', p: 0, scorer: 2, fxIndex: 1 }, kind: 'two', animation: 'arcade' },
    { event: { e: 'score', p: 1, scorer: 3, three: 1, fxIndex: 2 }, kind: 'three', animation: 'lightning' },
    { event: { e: 'score', p: 0, scorer: 2, dunk: 1, fxIndex: 0 }, kind: 'dunk', animation: 'meteor' },
  ];

  for (const { event, kind, animation } of cases) {
    R.resetFx();
    let selectedFor = null;
    R.onEvent(event, {
      color: () => '#fff',
      animation: (player, category, index) => { selectedFor = [player, category, index]; return animation; },
      moment: () => 0,
      accent: () => '#36c9ff',
    });
    assert.equal(R.fx.celebration.kind, kind);
    assert.equal(R.fx.celebration.title, R.narratorMoments[kind][0].line);
    assert.equal(R.fx.celebration.accent, '#36c9ff');
    assert.deepEqual(selectedFor, [event.scorer, kind, event.fxIndex]);
    assert.equal(R.fx.celebration.animation, animation);
    assert.equal(R.fx.particles.length, R.scoreLooks[animation].particles);
    assert.ok(R.fx.particles.every((particle) => R.fx.celebration.colors.includes(particle.color)));
  }
});

test('all supplied commentary lines map to distinct visual moments', () => {
  assert.deepEqual(Object.keys(R.narratorMoments).sort(), ['dunk', 'three', 'two']);
  assert.deepEqual(Sim.COMMENTARY_CALLS.block, ['REJECTED!', 'GET THAT OUTTA HERE!', 'NOT IN MY HOUSE!', 'DENIED!', 'GIMME THAT SHIT!']);
  for (const moments of Object.values(R.narratorMoments)) {
    assert.equal(moments.length, 10);
    assert.equal(new Set(moments.map((moment) => moment.line)).size, 10);
    assert.equal(new Set(moments.map((moment) => moment.visual)).size, 10);
  }
});

test('score celebration particles and banner expire cleanly', () => {
  R.resetFx();
  R.onEvent({ e: 'score', p: 1, three: 1 }, { color: () => '#fff' });
  R.updateFx(1.6);
  assert.equal(R.fx.celebration, null);
  assert.equal(R.fx.particles.length, 0);
});

test('legacy score cinematics no longer replace normal score celebrations', () => {
  R.resetFx();
  R.onEvent({ e: 'score', p: 0, scorer: 0, three: 1, cinematic: 'downtown' }, { color: () => '#fff' });
  assert.equal(R.fx.cinematic, undefined);
  R.updateFx(1.6);
  assert.equal(R.fx.celebration, null);
});

test('special abilities and catapult impacts create temporary synchronized effects', () => {
  R.resetFx();
  R.onEvent({ e: 'special_start', kind: 'bird', x: 320, y: 360 }, {});
  assert.equal(R.fx.flashCol, '#8cf5ff');
  assert.ok(R.fx.texts.some((text) => text.txt === 'BIRD'));

  R.onEvent({ e: 'board_break', id: 7, side: 0, x: 900, y: 230 }, {});
  assert.equal(R.fx.boardBreak.side, 0);
  assert.equal(R.fx.boardBreak.shards.length, 28);
  const firstLayout = R.fx.boardBreak.shards.map((shard) => [shard.vx, shard.vy, shard.rotation]);
  R.resetFx();
  R.onEvent({ e: 'board_break', id: 7, side: 0, x: 900, y: 230 }, {});
  assert.deepEqual(R.fx.boardBreak.shards.map((shard) => [shard.vx, shard.vy, shard.rotation]), firstLayout);
  R.updateFx(1.4);
  assert.equal(R.fx.boardBreak, null);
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
    for (const kind of ['two', 'three', 'dunk', 'block']) R.narrate(kind, 0);
    assert.equal(spoken.length, 4);
    assert.ok(spoken.every((utterance) => utterance.voice === maleVoice && utterance.volume === 1 && utterance.pitch > 0.9 && utterance.rate > 1));
    assert.ok(spoken.some((utterance) => utterance.text === 'POSTERIZED!!'));
    assert.ok(spoken.some((utterance) => utterance.text === 'REJECTED!'));
  } finally {
    global.window.SpeechSynthesisUtterance = previous.utterance;
    global.window.speechSynthesis = previous.synthesis;
    Math.random = previous.random;
  }
});

test('garage-selected commentary is used for each scoring and block event', () => {
  const spoken = [];
  const previous = {
    utterance: global.window.SpeechSynthesisUtterance,
    synthesis: global.window.speechSynthesis,
  };
  global.window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  global.window.speechSynthesis = { getVoices: () => [{ name: 'Microsoft David', lang: 'en-US' }], cancel() {}, speak(utterance) { spoken.push(utterance); } };
  try {
    R.setMuted(false);
    for (const [kind, index] of [['two', 3], ['three', 6], ['dunk', 8], ['block', 2]]) R.narrate(kind, index);
    assert.deepEqual(spoken.map((utterance) => utterance.text), [
      Sim.COMMENTARY_CALLS.two[3], Sim.COMMENTARY_CALLS.three[6],
      Sim.COMMENTARY_CALLS.dunk[8], Sim.COMMENTARY_CALLS.block[2],
    ]);
  } finally {
    global.window.SpeechSynthesisUtterance = previous.utterance;
    global.window.speechSynthesis = previous.synthesis;
  }
});
