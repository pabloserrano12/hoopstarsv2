'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../public/sim.js');

global.Sim = Sim;
global.window = {};
require('../public/render.js');
const R = global.window.R;

test('la presentación hace entrar a todos por la puerta y luego sube la cámara por cada jugador', () => {
  for (const count of [2, 4]) {
    const g = Sim.createGame({ players: Array.from({ length: count }, () => ({})), countdown: Sim.introSeconds(count), intro: true });
    let state = R.getIntroState(Sim.snapshot(g), count);
    assert.equal(state.entering, true); assert.equal(state.entryProgress, 0);
    Sim.step(g, Sim.INTRO_ENTRY_SECONDS + 0.1);
    state = R.getIntroState(Sim.snapshot(g), count);
    assert.equal(state.entering, false); assert.equal(state.playerIndex, 0); assert.ok(state.pan > 0 && state.pan < 0.1);
    Sim.step(g, (count - 1) * Sim.INTRO_PLAYER_SECONDS);
    assert.equal(R.getIntroState(Sim.snapshot(g), count).playerIndex, count - 1);
  }
});

test('un mate congela el juego un instante y sacude solo su aro', () => {
  R.resetFx();
  R.onEvent({ e: 'score', p: 1, scorer: 3, dunk: 1, fxIndex: 0 }, { color: () => '#fff' });
  assert.ok(R.fx.stop > 0 && R.fx.stop < 0.2); R.updateFx(0.03);
  assert.notEqual(R.fx.rim[1].a, 0); assert.equal(R.fx.rim[0].a, 0);
  for (let i = 0; i < 180; i++) R.updateFx(1 / 60);
  assert.ok(Math.abs(R.fx.rim[1].a) < 0.002, 'el aro se queda quieto');
});

test('every animation pack references a supported full-screen effect', () => {
  for (const pack of Sim.ANIMATION_PACKS) {
    for (const styles of Object.values(pack.effects)) {
      assert.ok(styles.length > 0);
      assert.ok(styles.every((style) => R.scoreLooks[style]), pack.id);
    }
  }
});

test('2, 3 point and dunk scores only create a small hoop animation; powers keep the big ones', () => {
  const ctx = { color: () => '#fff', animation: () => 'arcade', moment: () => 0, accent: () => '#36c9ff', hoopStyle: () => 'ripple' };
  for (const [event, kind] of [[{ e: 'score', p: 0, scorer: 2, fxIndex: 1 }, 'two'], [{ e: 'score', p: 1, scorer: 3, three: 1, fxIndex: 2 }, 'three']]) {
    R.resetFx();
    R.onEvent(event, ctx);
    assert.equal(R.fx.celebration, null);
    assert.equal(R.fx.particles.length, 0);
    assert.equal(R.fx.shake, 0); assert.equal(R.fx.flash, 0);
    assert.equal(R.fx.hoopFx.length, 1);
    assert.equal(R.fx.hoopFx[0].kind, kind); assert.equal(R.fx.hoopFx[0].style, 'ripple'); assert.equal(R.fx.hoopFx[0].color, '#36c9ff');
    R.updateFx(1);
    assert.equal(R.fx.hoopFx.length, 0);
  }
  R.resetFx();
  R.onEvent({ e: 'score', p: 0, scorer: 2, dunk: 1, fxIndex: 0 }, ctx);
  assert.equal(R.fx.celebration, null); assert.equal(R.fx.hoopFx[0].kind, 'dunk'); assert.equal(R.fx.particles.length, 0);
  R.resetFx();
  R.onEvent({ e: 'score', p: 0, scorer: 2, special: 'stick', fxIndex: 0 }, ctx);
  assert.equal(R.fx.celebration.kind, 'two'); // un tiro con poder sí conserva la celebración grande
  R.resetFx();
  R.onEvent({ e: 'special_start', p: 0, kind: 'stick', x: 100, y: 200 }, ctx);
  assert.ok(R.fx.powerIntro); assert.equal(R.fx.hoopFx.length, 0);
});

test('every pack has a distinct hoop style', () => {
  const styles = Sim.ANIMATION_PACKS.map((p) => p.hoopStyle);
  assert.equal(new Set(styles).size, Sim.ANIMATION_PACKS.length);
});

test('all supplied commentary lines map to distinct visual moments', () => {
  assert.deepEqual(Object.keys(R.narratorMoments).sort(), ['dunk', 'three', 'two']);
  assert.deepEqual(Sim.COMMENTARY_CALLS.block, ['REJECTED!', 'GET THAT OUTTA HERE!', 'NOT IN MY HOUSE!', 'DENIED!', 'GIMME THAT SHIT!']);
  for (const [kind, moments] of Object.entries(R.narratorMoments)) {
    const count = Sim.COMMENTARY_CALLS[kind].length;
    assert.equal(moments.length, count);
    assert.equal(new Set(moments.map((moment) => moment.line)).size, count);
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
  assert.ok(R.fx.texts.some((text) => text.txt === 'ANDRÉS'));

  R.onEvent({ e: 'board_break', id: 7, side: 0, x: 900, y: 230 }, {});
  assert.equal(R.fx.boardBreak.side, 0);
  assert.equal(R.fx.boardBreak.shards.length, 48);
  const firstLayout = R.fx.boardBreak.shards.map((shard) => [shard.vx, shard.vy, shard.rotation]);
  R.resetFx();
  R.onEvent({ e: 'board_break', id: 7, side: 0, x: 900, y: 230 }, {});
  assert.deepEqual(R.fx.boardBreak.shards.map((shard) => [shard.vx, shard.vy, shard.rotation]), firstLayout);
  for (let i = 0; i < 40; i++) R.updateFx(0.1);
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
    assert.ok(spoken.every((utterance) => utterance.voice === maleVoice && utterance.volume === 1 && utterance.pitch < 0.9 && utterance.pitch > 0.5 && utterance.rate > 1));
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

test('una celebración dura menos de un segundo y se corta en cuanto se vuelve a jugar', () => {
  const ctx = { color: () => '#fff', animation: () => 'arcade', moment: () => 0, accent: () => '#36c9ff', hoopStyle: () => 'ripple' };
  const start = () => { R.resetFx(); R.onEvent({ e: 'score', p: 0, scorer: 2, special: 'stick', fxIndex: 0 }, ctx); assert.ok(R.fx.celebration); };
  start(); let s = 0; while (R.fx.celebration && s < 3) { R.updateFx(1 / 60); s += 1 / 60; } assert.ok(s > 0.7 && s < 0.85, 'dura ' + s);
  start(); R.updateFx(0.3); R.endCelebrations(); assert.equal(R.fx.celebration, null);
  assert.ok(Object.values(R.HOOP_DUR).every((d) => d <= 0.5));
});
