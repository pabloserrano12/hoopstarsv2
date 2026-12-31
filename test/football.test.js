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

const tieIntoPens = (players) => { const game = Football.createGame({ countdown: 0, duration: 10, players }); game.remaining = Football.DT / 2; game.scores = [2, 2]; Football.step(game, Football.DT); return game; };
const untilState = (game, st) => { for (let i = 0; i < 900 && game.phase !== 'over' && game.pens.st !== st; i++) Football.step(game, Football.DT); };

test('un empate se decide en una tanda de penaltis', () => {
  const game = tieIntoPens();
  assert.ok(game.pens); assert.equal(game.phase, 'play'); assert.equal(Football.snapshot(game).hold, 1);
  for (let i = 0; i < 60 * 240 && game.phase !== 'over'; i++) Football.step(game, Football.DT);
  assert.equal(game.phase, 'over'); assert.ok(game.winner === 0 || game.winner === 1);
  assert.equal(game.scores[game.winner], 3); assert.equal(game.scores[1 - game.winner], 2);
});

test('la tanda acaba en cuanto ya no se puede remontar y, si sigue igual, hay muerte súbita', () => {
  const w = Football.penWinner;
  assert.equal(w([[1], []]), -1); assert.equal(w([[1, 1], [0, 0]]), 0); assert.equal(w([[1, 1, 1], [1, 0]]), 0); assert.equal(w([[1, 0], [1, 1]]), -1);
  assert.equal(w([[1, 0, 1], [1, 1, 0]]), -1); assert.equal(w([[1, 0, 1, 1], [1, 1, 0]]), -1); assert.equal(w([[1, 0, 1, 0], [1, 1, 0, 1]]), 1);
});

test('en un penalti, el portero que adivina el lado la para y el que no, no', () => {
  for (const guess of ['u', 'd']) {
    const game = tieIntoPens(); untilState(game, 'aim'); const n = game.pens, shooter = game.players[n.who], keeper = game.players[n.kp];
    for (let i = 0; i < 70; i++) { Football.setInput(shooter.inp, { u: n.aim > 242 }); Football.step(game, Football.DT); }
    Football.setInput(keeper.inp, { [guess]: true }); Football.setInput(shooter.inp, { c: true }); untilState(game, 'done');
    assert.equal(n.last, guess === 'u' ? 'save' : 'goal');
  }
});

test('la chilena solo sale si el balón viene de un pase de tu equipo', () => {
  const game = Football.createGame({ countdown: 0, players: [{}, {}, { team: 1 }, { team: 1 }] }), [a, b, c] = game.players;
  Object.assign(a, { x: 400, y: 280 }); Object.assign(b, { x: 640, y: 280 }); Object.assign(c, { x: 100, y: 100 }); Object.assign(game.players[3], { x: 100, y: 460 }); game.ball.owner = 0;
  Object.assign(game.ball, { owner: -1, x: 600, y: 280, vx: 0, vy: 0 }); Football.setInput(b.inp, { f: true }); Football.step(game, Football.DT); assert.ok(!game.ev.some((e) => e.bike));
  Football.setInput(b.inp, {}); Football.step(game, Football.DT); Object.assign(game.ball, { owner: 0 }); Football.setInput(a.inp, { pass: true }); let done = false;
  for (let i = 0; i < 120 && !done; i++) { Football.setInput(b.inp, { f: game.ball.owner < 0 && Math.abs(game.ball.x - b.x) < 80 }); Football.step(game, Football.DT); done = game.ev.some((e) => e.e === 'shot' && e.bike && e.p === 1); }
  assert.ok(done); assert.equal(b.kickKind, 3); assert.ok(game.ball.vx > 500);
});

test('si juegas solo, el pase te la pica a ti y también puedes rematar de chilena', () => {
  const game = Football.createGame({ countdown: 0 }), a = game.players[0]; Object.assign(a, { x: 600, y: 280 }); game.players[1].x = 100; game.ball.owner = 0; Football.setInput(a.inp, { pass: true }); Football.step(game, Football.DT);
  assert.equal(game.ball.owner, -1); assert.equal(game.ball.air.from, 0); for (let i = 0; i < 18; i++) { Football.setInput(a.inp, { r: true }); Football.step(game, Football.DT); }
  Football.setInput(a.inp, { r: true, f: true }); for (let i = 0; i < 6; i++) Football.step(game, Football.DT); assert.ok(game.ev.some((e) => e.bike));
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

test('partidos por equipos: de 6 a 32 jugadores colocados sin pisarse, con goles y final', () => {
  // Con 32, uno de cada 57 partidos acaba sin goles: se juegan hasta tres antes de decir que nadie marca.
  for (const n of [6, 8, 14, 32]) for (let goals = 0, tries = 1; !goals; tries++) {
    const game = Football.createGame({ countdown: 0, duration: 40, players: Array.from({ length: n }, (_, i) => ({ name: 'J' + i, team: i < n / 2 ? 0 : 1 })) }), ais = game.players.map(() => Football.newAI(3));
    assert.equal(game.players.length, n); assert.equal(game.players.filter((p) => p.side === 0).length, n / 2);
    for (const p of game.players) for (const q of game.players) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 18, n + ' jugadores: ' + p.i + ' y ' + q.i);
    for (const p of game.players) assert.ok(p.x > 34 && p.x < 926 && p.y > 76 && p.y < 484 && (p.side ? p.x > 480 : p.x < 480));
    let steps = 0; while (game.phase !== 'over' && steps++ < 60 * 240) { ais.forEach((ai, i) => Football.aiStep(game, i, ai, Football.DT)); Football.step(game, Football.DT); for (const e of Football.snapshot(game).ev) if (e.e === 'score') { goals++; assert.equal(game.players[e.scorer].side, e.side); } }
    assert.equal(game.phase, 'over', n + ' jugadores'); assert.ok(game.winner === 0 || game.winner === 1); assert.ok(goals > 0 || tries < 3, 'con ' + n + ' nadie marca');
  }
});
