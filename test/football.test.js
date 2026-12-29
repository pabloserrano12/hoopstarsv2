'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Football = require('../public/football.js');

test('football starts with two teams and a controlled kickoff', () => {
  const game = Football.createGame({ countdown: 0, players: [{ name: 'A', team: 0 }, { name: 'B', team: 1 }] });
  assert.equal(game.sport, 'football');
  assert.equal(game.phase, 'play');
  assert.equal(game.players.length, 2);
  assert.equal(game.ball.owner, 0);
  assert.equal(Football.snapshot(game).sport, 'football');
});

test('players move in two dimensions and the ball follows the carrier', () => {
  const game = Football.createGame({ countdown: 0 });
  const player = game.players[0];
  const before = { x: player.x, y: player.y };
  Football.setInput(player.inp, { r: true, u: true });
  for (let i = 0; i < 12; i++) Football.step(game, Football.DT);
  assert.ok(player.x > before.x);
  assert.ok(player.y < before.y);
  assert.equal(game.ball.owner, 0);
  assert.ok(game.ball.x > player.x);
});

test('a ball entering the right goal awards a goal to the attacking left team', () => {
  const game = Football.createGame({ countdown: 0, duration: 30 });
  game.ball.owner = -1;
  game.ball.x = 925;
  game.ball.y = 208;
  game.ball.vx = 420;
  game.ball.vy = 0;
  Football.step(game, Football.DT);
  assert.deepEqual(game.scores, [1, 0]);
  assert.ok(game.ev.some((item) => item.e === 'score' && item.goal));
  assert.equal(game.phase, 'scored');
});

test('passing releases the ball toward a teammate', () => {
  const game = Football.createGame({ countdown: 0, players: [{ side: 0 }, { side: 0 }, { side: 1 }, { side: 1 }] });
  const player = game.players[0];
  Football.setInput(player.inp, { pass: true });
  Football.step(game, Football.DT);
  assert.equal(game.ball.owner, -1);
  assert.ok(game.ev.some((item) => item.e === 'pass' && item.p === player.i));
});

test('equipped special ability consumes the meter and launches a powered shot', () => {
  const game = Football.createGame({ countdown: 0, players: [{ customization: { special: 'soccer' } }, { team: 1 }] });
  const player = game.players[0];
  player.meter = 100;
  Football.setInput(player.inp, { z: true });
  for (let i = 0; i < 110; i++) Football.step(game, Football.DT); // cinemática del súper (1,7 s) y tiro
  assert.equal(player.meter, 0);
  assert.equal(game.ball.owner, -1);
  assert.ok(game.ev.some((item) => item.e === 'skill' && item.kind === 'soccer'));
  assert.ok(game.ev.some((item) => item.e === 'shot' && item.special === 'soccer'));
});

test('CPU decision-making emits movement or play actions without throwing', () => {
  const game = Football.createGame({ countdown: 0, players: [{}, {}, {}, {}] });
  const ai = Football.newAI(2);
  assert.doesNotThrow(() => Football.aiStep(game, 1, ai, Football.DT));
  assert.ok(game.players[1].inp);
});


test('W and S inputs manually move the controlled side goalkeeper', () => {
  const game = Football.createGame({ countdown: 0 });
  const keeper = game.keepers[0];
  const before = keeper.y;
  Football.setInput(game.players[0].inp, { keeperUp: true });
  Football.step(game, Football.DT);
  assert.ok(keeper.y < before);
  const raised = keeper.y;
  Football.setInput(game.players[0].inp, { keeperDown: true });
  Football.step(game, Football.DT);
  assert.ok(keeper.y > raised);
});

test('goalkeepers track shots and can parry a central attempt', () => {
  const game = Football.createGame({ countdown: 0 });
  game.ball.owner = -1;
  game.ball.x = 900;
  game.ball.y = 280;
  game.ball.vx = 420;
  game.ball.vy = 0;
  Football.step(game, Football.DT);
  assert.deepEqual(game.scores, [0, 0]);
  assert.ok(game.ev.some((item) => item.e === 'goal_save' && item.side === 1));
  assert.ok(game.ball.vx < 0);
});

test('after conceding a goal, kickoff possession goes to the team that conceded', () => {
  const game = Football.createGame({ countdown: 0, players: [{ side: 0 }, { side: 1 }] });
  game.ball.owner = -1;
  game.ball.x = 925;
  game.ball.y = 208;
  game.ball.vx = 420;
  game.ball.vy = 0;
  Football.step(game, Football.DT);
  assert.deepEqual(game.scores, [1, 0]);
  for (let i = 0; i < 160 && game.phase === 'scored'; i++) Football.step(game, Football.DT);
  assert.equal(game.phase, 'play');
  assert.equal(game.players[game.ball.owner].side, 1);
});

test('each equipped football special produces its own powered kick', () => {
  for (const special of ['stick', 'bird', 'catapult-bomb', 'guillermo', 'gonzalo', 'serrano', 'mikel', 'herrer', 'alex', 'nico', 'antman', 'soccer']) {
    const game = Football.createGame({ countdown: 0, players: [{ customization: { special } }, { team: 1 }] });
    const player = game.players[0];
    player.meter = 100;
    Football.setInput(player.inp, { z: true });
    for (let i = 0; i < 110; i++) Football.step(game, Football.DT);
    assert.ok(game.ev.some((item) => item.e === 'skill' && item.kind === special), special + ' skill event');
    assert.ok(game.ev.some((item) => item.e === 'shot' && item.special === special), special + ' kick event');
    assert.equal(game.ball.owner, -1, special + ' should release the ball');
    assert.equal(player.meter, 0, special + ' should spend the meter');
  }
});

test('football overtime finishes on the next goal', () => {
  const game = Football.createGame({ countdown: 0, duration: 10 });
  game.remaining = Football.DT / 2;
  game.scores = [2, 2];
  Football.step(game, Football.DT);
  assert.equal(game.overtime, true);
  assert.equal(game.phase, 'play');
  game.ball.owner = -1;
  game.ball.x = 925;
  game.ball.y = 208;
  game.ball.vx = 420;
  game.ball.vy = 0;
  Football.step(game, Football.DT);
  assert.equal(game.phase, 'over');
  assert.equal(game.winner, 0);
});


test('training difficulty zero keeps football CPU players idle', () => {
  const game = Football.createGame({ countdown: 0 });
  const ai = Football.newAI(0);
  assert.equal(ai.difficulty, 0);
  Football.aiStep(game, 1, ai, Football.DT);
  assert.ok(Object.values(game.players[1].inp).every((value) => !value));
});

test('football snapshots deliver events once, then clear the event buffer', () => {
  const game = Football.createGame({ countdown: 0 });
  game.ev.push({ e: 'goal_save', side: 1 });
  const first = Football.snapshot(game);
  const second = Football.snapshot(game);
  assert.equal(first.ev.length, 1);
  assert.deepEqual(second.ev, []);
});


test('X steals from a nearby opposing ball carrier', () => {
  const game = Football.createGame({ countdown: 0 });
  const thief = game.players[1];
  thief.x = game.players[0].x + 30;
  thief.y = game.players[0].y;
  Football.setInput(thief.inp, { x: true });
  Football.step(game, Football.DT);
  assert.equal(game.ball.owner, thief.i);
  assert.ok(game.ev.some((item) => item.e === 'steal' && item.p === thief.i));
});

test('X performs a stealing entry', () => {
  const game = Football.createGame({ countdown: 0 });
  const thief = game.players[1];
  const carrier = game.players[0];
  thief.x = carrier.x + 60;
  thief.y = carrier.y;
  Football.setInput(thief.inp, { x: true });
  Football.step(game, Football.DT);
  assert.equal(game.ball.owner, thief.i);
  assert.ok(game.ev.some((item) => item.e === 'steal' && item.p === thief.i));
});

test('V passes the ball to a teammate', () => {
  const game = Football.createGame({ countdown: 0, players: [{ side: 0 }, { side: 0 }, { side: 1 }, { side: 1 }] });
  const passer = game.players[0];
  Football.setInput(passer.inp, { pass: true });
  Football.step(game, Football.DT);
  assert.equal(game.ball.owner, -1);
  assert.ok(game.ev.some((item) => item.e === 'pass' && item.p === passer.i));
});

test('C shoots a normal football shot while Z SUPER guarantees a goal', () => {
  const normal = Football.createGame({ countdown: 0 });
  Football.setInput(normal.players[0].inp, { c: true });
  Football.step(normal, Football.DT);
  assert.equal(normal.ball.owner, -1);
  assert.equal(normal.ball.guaranteedGoal, false);
  assert.ok(normal.ev.some((item) => item.e === 'shot' && item.special === null));

  const special = Football.createGame({ countdown: 0 });
  special.players[0].x = 700;
  special.players[0].y = 300;
  special.ball.owner = 0;
  special.players[0].meter = 100;
  Football.setInput(special.players[0].inp, { z: true });
  for (let i = 0; i < 110; i++) Football.step(special, Football.DT);
  assert.equal(special.ball.guaranteedGoal, true);
  for (let i = 0; i < 160 && special.phase === 'play'; i++) Football.step(special, Football.DT);
  assert.equal(special.scores[0], 1);
  assert.ok(['scored', 'over'].includes(special.phase));

  const otherSide = Football.createGame({ countdown: 0 });
  otherSide.players[1].x = 250;
  otherSide.players[1].y = 300;
  otherSide.ball.owner = 1;
  otherSide.players[1].meter = 100;
  Football.setInput(otherSide.players[1].inp, { z: true });
  Football.step(otherSide, Football.DT);
  for (let i = 0; i < 200 && otherSide.phase === 'play'; i++) Football.step(otherSide, Football.DT);
  assert.equal(otherSide.scores[1], 1);
  assert.ok(['scored', 'over'].includes(otherSide.phase));
});

test('mixed tournament rounds alternate and always finish with basketball', () => {
  assert.deepEqual(
    [0, 1, 2].map((round) => Football.tournamentRoundSport(round, 3)),
    ['basketball', 'football', 'basketball']
  );
  assert.deepEqual(
    [0, 1].map((round) => Football.tournamentRoundSport(round, 2)),
    ['football', 'basketball']
  );
  assert.equal(Football.tournamentRoundSport(0, 1), 'basketball');
});

test('partidos por equipos: de 6 a 32 jugadores colocados sin pisarse, con goles y final', () => {
  for (const n of [6, 8, 14, 32]) {
    const game = Football.createGame({ countdown: 0, duration: 40, players: Array.from({ length: n }, (_, i) => ({ name: 'J' + i, team: i < n / 2 ? 0 : 1 })) }), ais = game.players.map(() => Football.newAI(3));
    assert.equal(game.players.length, n); assert.equal(game.players.filter((p) => p.side === 0).length, n / 2);
    for (const p of game.players) for (const q of game.players) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 18, n + ' jugadores: ' + p.i + ' y ' + q.i);
    for (const p of game.players) assert.ok(p.x > 34 && p.x < 926 && p.y > 76 && p.y < 484 && (p.side ? p.x > 480 : p.x < 480));
    let goals = 0, steps = 0; while (game.phase !== 'over' && steps++ < 60 * 240) { ais.forEach((ai, i) => Football.aiStep(game, i, ai, Football.DT)); Football.step(game, Football.DT); for (const e of Football.snapshot(game).ev) if (e.e === 'score') { goals++; assert.equal(game.players[e.scorer].side, e.side); } }
    assert.equal(game.phase, 'over', n + ' jugadores'); assert.ok(game.winner === 0 || game.winner === 1); assert.ok(goals > 0, 'con ' + n + ' nadie marca');
  }
});
