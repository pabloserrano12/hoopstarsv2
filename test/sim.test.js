'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../public/sim.js');

function prepareDunk(side) {
  const players = side === 0
    ? [{ name: 'Attacker', side: 0 }, { name: 'Defender', side: 1 }]
    : [{ name: 'Teammate', side: 0 }, { name: 'Attacker', side: 1 }];
  const game = Sim.createGame({ countdown: 0, players });
  game.phase = 'play';
  game.tip = false;
  const index = side === 0 ? 0 : 1;
  const player = game.players[index];
  player.x = side === 0 ? Sim.HOOPS[0].cx - 100 : Sim.HOOPS[1].cx + 100;
  player.y = Sim.FLOOR;
  player.ground = true;
  player.ball = true;
  game.ball.held = index;
  Sim.setInput(player.inp, { u: true });
  return game;
}

test('training mode fills every player super meter without throwing', () => {
  const game = Sim.createGame({ training: true, players: [{}, {}, {}, {}] });
  game.phase = 'play';
  Sim.step(game, Sim.DT);
  assert.deepEqual(game.players.map((player) => player.meter), [100, 100, 100, 100]);
});

test('keeps 1v1 games and snapshots at two players', () => {
  const game = Sim.createGame();
  assert.equal(game.players.length, 2);
  assert.equal(Sim.snapshot(game).p.length, 2);
});

test('supports four-player rosters split into two sides', () => {
  const game = Sim.createGame({ players: [{}, {}, {}, {}] });
  assert.deepEqual(game.players.map((player) => player.side), [0, 0, 1, 1]);
  assert.deepEqual(game.players.map((player) => player.x), [330, 420, 630, 540]);
  assert.equal(Sim.snapshot(game).p.length, 4);
});

test('dunk input scores two points for either attacking side', () => {
  for (const side of [0, 1]) {
    const game = prepareDunk(side);
    for (let i = 0; i < 24 && game.phase === 'play'; i++) Sim.step(game, Sim.DT);
    assert.deepEqual(game.scores, side === 0 ? [2, 0] : [0, 2]);
    assert.ok(game.ev.some((event) => event.e === 'dunk'));
  }
});

test('normalizes and applies supported animation selections', () => {
  const animations = Sim.normalizeAnimations({ general: 'flow', dunk: 'windmill', pack: 'ruby', shoot: 'invalid' });
  assert.equal(animations.general, 'flow');
  assert.equal(animations.dunk, 'windmill');
  assert.equal(animations.pack, 'ruby');
  assert.equal(animations.shoot, Sim.DEFAULT_ANIMATIONS.shoot);
  assert.equal(Sim.createGame({ players: [{ animations }, {}] }).players[0].animations.dunk, 'windmill');
});

test('renamed shop packs replace legacy ids and keep the neon free pack', () => {
  assert.equal(Sim.normalizeAnimations({ pack: 'inferno' }).pack, 'ruby');
  assert.equal(Sim.normalizeAnimations({ pack: 'cosmic' }).pack, 'violet');
  assert.equal(Sim.normalizeAnimations({ pack: 'party' }).pack, 'volt');
  assert.equal(Sim.ANIMATION_PACKS.length, 6);
  assert.equal(Sim.ANIMATION_PACKS[0].price, 0);
});

test('shop catalog starts with basic items and covers every customization category', () => {
  assert.equal(Sim.SHOP_CATALOG.packs, undefined);
  for (const category of ['uniforms', 'shorts', 'colors', 'characters', 'shoes', 'calls', 'hair', 'faces', 'skin', 'crowd']) {
    assert.ok(Sim.SHOP_CATALOG[category].length >= 3, category);
  }
  assert.equal(Sim.SHOP_CATALOG.calls.length, 34);
  assert.deepEqual(Sim.COMMENTARY_CALLS, {
    two: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'two').map((item) => item.name),
    three: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'three').map((item) => item.name),
    dunk: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'dunk').map((item) => item.name),
    block: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'block').map((item) => item.name),
  });
  assert.deepEqual(Sim.normalizeCustomization({ calls: { two: 3, three: 99, dunk: 2, block: -1 }, commentator: 'street' }).calls,
    { two: 3, three: 0, dunk: 2, block: 0 });
  assert.equal(Sim.SHOP_CATALOG.builds.length, 1);
  assert.equal(Sim.SHOP_CATALOG.builds[0].id, 'my-build');
  assert.equal(Sim.normalizeCustomization({ skin: 'bad', hair: '#123456' }).skin, Sim.DEFAULT_CUSTOMIZATION.skin);
  assert.equal(Sim.normalizeCustomization({ hair: '#123456' }).hair, '#123456');
  assert.equal(Sim.normalizeCustomization({ hairStyle: 'afro', face: 'shades', crowd: 'ultras' }).hairStyle, 'afro');
  assert.equal(Sim.normalizeCustomization({ hairStyle: 'invalid', face: 'invalid', crowd: 'invalid' }).crowd, 'colors');
});

test('pre-game fit-check countdown includes a shared entrance and five seconds per player', () => {
  const players = [{}, {}, {}, {}];
  const countdown = Sim.FIT_ENTRY_SECONDS + players.length * Sim.FIT_PLAYER_SECONDS;
  const game = Sim.createGame({ players, countdown, intro: true });
  assert.equal(Sim.snapshot(game).intro, 1);
  assert.equal(game.phaseT, 21);
  Sim.step(game, 20.9);
  assert.equal(game.phase, 'countdown');
  assert.equal(game.intro, true);
  Sim.step(game, 0.11);
  assert.equal(game.phase, 'play');
  assert.equal(game.intro, false);
});

test('scoring presentation holds the action still until its replay ends', () => {
  const game = Sim.createGame();
  game.phase = 'scored';
  game.phaseT = 4;
  const before = game.players.map((player) => [player.x, player.y]);
  Sim.step(game, 0.2);
  assert.equal(game.phaseT, 3.8);
  assert.deepEqual(game.players.map((player) => [player.x, player.y]), before);
});

test('animation packs shuffle each event type without repeating inside a round', () => {
  for (const pack of Sim.ANIMATION_PACKS) {
    for (const kind of ['two', 'three', 'dunk', 'block']) {
      const options = pack.effects[kind];
      const round = options.map((_, index) => Sim.packAnimation(pack.id, kind, index, 2));
      assert.equal(new Set(round).size, options.length);
      assert.deepEqual(round, options.map((_, index) => Sim.packAnimation(pack.id, kind, index, 2)));
    }
  }
});

test('commentary moments are random-looking, stable across viewers, and cycle through all ten', () => {
  for (const pack of Sim.ANIMATION_PACKS) {
    const round = Array.from({ length: 10 }, (_, index) => Sim.packMoment(pack.id, 'dunk', index, 1));
    assert.equal(new Set(round).size, 10);
    assert.deepEqual(round, Array.from({ length: 10 }, (_, index) => Sim.packMoment(pack.id, 'dunk', index, 1)));
    assert.ok(round.every((index) => index >= 0 && index < 10));
  }
  assert.notEqual(Sim.animationPack('neon').accent, Sim.animationPack('ruby').accent);
});

test('custom builds respect the point cap and drive player attributes', () => {
  const build = { speed: 9, jump: 1, shoot: 5, steal: 5, block: 5 };
  assert.deepEqual(Sim.normalizeBuild(build), build);
  assert.deepEqual(Sim.normalizeBuild({ speed: 9, jump: 9, shoot: 9, steal: 9, block: 9 }), Sim.DEFAULT_BUILD);
  const game = Sim.createGame({ players: [{ customBuild: true, build }, {}] });
  assert.equal(game.players[0].stats.speed, 1.2);
  assert.equal(game.players[0].stats.jump, 0.8);
  assert.equal(game.players[1].stats.speed, Sim.CHARS[0].speed);
});

test('rejects unsupported roster sizes', () => {
  assert.throws(() => Sim.createGame({ players: [{}, {}, {}] }), RangeError);
});
