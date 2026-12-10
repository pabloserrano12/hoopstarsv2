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
  const animations = Sim.normalizeAnimations({ general: 'flow', dunk: 'windmill', score2: 'rainbow', score3: 'invalid', shoot: 'invalid' });
  assert.equal(animations.general, 'flow');
  assert.equal(animations.dunk, 'windmill');
  assert.equal(animations.score2, 'rainbow');
  assert.equal(animations.score3, Sim.DEFAULT_ANIMATIONS.score3);
  assert.equal(animations.shoot, Sim.DEFAULT_ANIMATIONS.shoot);
  assert.equal(Sim.createGame({ players: [{ animations }, {}] }).players[0].animations.dunk, 'windmill');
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
