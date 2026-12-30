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

function playSpecial(kind, side) {
  const players = [{}, {}];
  const playerIndex = side;
  players[playerIndex] = { customization: { special: kind } };
  const game = Sim.createGame({ training: true, players });
  game.phase = 'play';
  game.tip = false;
  const player = game.players[playerIndex];
  player.x = side === 0 ? 380 : 580;
  player.y = Sim.FLOOR;
  player.ground = true;
  player.ball = true;
  player.meter = 100;
  game.ball.held = playerIndex;
  Sim.setInput(player.inp, { z: true });
  const events = [], path = [];
  for (let frame = 0; frame < 240 + 170 && game.phase === 'play'; frame++) {
    if (frame === 1) Sim.setInput(player.inp, {});
    Sim.step(game, Sim.DT);
    events.push(...game.ev);
    game.ev = [];
    if (game.ball.specialKind) path.push({ x: game.ball.x, y: game.ball.y, phase: game.ball.specialPhase });
  }
  return { game, events, path };
}

test('training mode fills every player super meter without throwing', () => {
  const game = Sim.createGame({ training: true, players: [{}, {}, {}, {}] });
  game.phase = 'play';
  Sim.step(game, Sim.DT);
  assert.deepEqual(game.players.map((player) => player.meter), [100, 100, 100, 100]);
});

test('preserves both advanced crowd tiers when loading customization', () => {
  assert.equal(Sim.normalizeCustomization({ crowd: 'packed' }).crowd, 'packed');
  assert.equal(Sim.normalizeCustomization({ crowd: 'superfans' }).crowd, 'superfans');
  // La grada es solo un adorno: viaja con la ficha del jugador, no con la simulación.
  assert.equal(Sim.createGame({ players: [{ customization: { crowd: 'packed' } }, {}] }).players[0].customization, undefined);
  assert.equal(Sim.normalizeCustomization({ crowd: 'nada' }).crowd, 'colors');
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

test('en todos los mates la mano acaba justo en el aro', () => {
  let seen = 0;
  for (const mode of ['classic', 'moon']) for (const side of [0, 1]) for (const char of [0, 2, 5, 12]) for (const size of [1, 1.35]) for (const far of [5, 60, 110, 160]) {
    const game = Sim.createGame({ mode, countdown: 0, players: [{ char, size }, { char, size }] });
    game.phase = 'play'; game.tip = false; Sim.giveBall(game, side);
    const p = game.players[side], hoop = Sim.hoopsOf(mode, 0).hoops[side], rimY = Sim.hoopsOf(mode, 0).y;
    p.x = Math.max(26, Math.min(Sim.W - 26, hoop.cx + hoop.dir * far)); game.players[1 - side].x = Sim.W / 2;
    Sim.setInput(p.inp, { u: true });
    for (let i = 0; i < 40 && !game.ev.some((e) => e.e === 'dunk'); i++) Sim.step(game, Sim.DT);
    const dunk = game.ev.find((e) => e.e === 'dunk'); assert.ok(dunk, [mode, side, char, size, far].join());
    assert.ok(Math.abs(p.x + p.face * 23 * size - dunk.x) < 3, 'x ' + (p.x + p.face * 23 * size - dunk.x));
    assert.ok(Math.abs(p.y - 127 * size - rimY) < 3, 'y ' + (p.y - 127 * size - rimY)); seen++;
    const x = p.x, y = p.y; for (let i = 0; i < 10; i++) Sim.step(game, Sim.DT); assert.ok(Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1, 'se cuelga un instante');
    for (let i = 0; i < 60; i++) Sim.step(game, Sim.DT);
  }
  assert.equal(seen, 128);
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
  for (const category of ['uniforms', 'shorts', 'colors', 'characters', 'shoes', 'calls', 'hair', 'faces', 'skin', 'crowd', 'specials']) {
    assert.ok(Sim.SHOP_CATALOG[category].length >= 3, category);
  }
  assert.deepEqual(Sim.SHOP_CATALOG.specials.map((skill) => skill.id), ['oop', 'stick', 'bird', 'catapult-bomb', 'guillermo', 'gonzalo', 'serrano', 'mikel', 'herrer', 'alex', 'nico', 'antman', 'soccer']);
  assert.deepEqual(Sim.SHOP_CATALOG.specials.map((skill) => skill.name), ['alley-oop', 'stick', 'bird', 'catapult', '180º jump', 'stepback', 'fadeaway', 'jiraffe', 'kyrie irving', 'round and round', 'elbow push', 'antman', 'soccer']);
  assert.deepEqual(Sim.SHOP_CATALOG.specials.map((skill) => skill.desc), ['ALLEY-OOP', 'PALITO', 'ANDRÉS', 'JOSE', 'GUILLERMO', 'GONZALO', 'SERRANO', 'MIKEL', 'HERRER', 'ALEX', 'NICO', 'GONZALÍN', 'HUGI']);
  assert.equal(Sim.normalizeCustomization({ special: 'bird' }).special, 'bird');
  assert.equal(Sim.normalizeCustomization({ special: 'not-a-skill' }).special, Sim.DEFAULT_CUSTOMIZATION.special);
  assert.equal(new Set(Sim.SHOP_CATALOG.calls.map((item) => item.id)).size, Sim.SHOP_CATALOG.calls.length);
  for (const kind of ['two', 'three', 'dunk', 'block']) assert.ok(Sim.COMMENTARY_CALLS[kind].length >= 5, kind);
  assert.deepEqual(Sim.COMMENTARY_CALLS, {
    two: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'two').map((item) => item.name),
    three: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'three').map((item) => item.name),
    dunk: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'dunk').map((item) => item.name),
    block: Sim.SHOP_CATALOG.calls.filter((item) => item.callKind === 'block').map((item) => item.name),
  });
  assert.deepEqual(Sim.normalizeCustomization({ calls: { two: 3, three: 99, dunk: 2, block: -1 }, commentator: 'street' }).calls,
    { two: [3], three: [], dunk: [2], block: [] }, 'se pueden elegir varias frases; las que no existen se descartan');
  assert.equal(Sim.SHOP_CATALOG.builds.length, 1);
  assert.equal(Sim.SHOP_CATALOG.builds[0].id, 'my-build');
  assert.equal(Sim.normalizeCustomization({ skin: 'bad', hair: '#123456' }).skin, Sim.DEFAULT_CUSTOMIZATION.skin);
  assert.equal(Sim.normalizeCustomization({ hair: '#123456' }).hair, '#123456');
  assert.equal(Sim.normalizeCustomization({ hairStyle: 'afro', face: 'shades', crowd: 'ultras' }).hairStyle, 'afro');
  assert.equal(Sim.normalizeCustomization({ hairStyle: 'invalid', face: 'invalid', crowd: 'invalid' }).crowd, 'colors');
});

test('la presentación dura una entrada común más un plano por jugador, y se puede saltar', () => {
  const players = [{}, {}, {}, {}];
  const countdown = Sim.introSeconds(players.length);
  const game = Sim.createGame({ players, countdown, intro: true });
  assert.equal(Sim.snapshot(game).intro, 1);
  Sim.step(game, countdown - 0.1);
  assert.equal(game.phase, 'countdown');
  assert.equal(game.intro, true);
  Sim.step(game, 0.11);
  assert.equal(game.phase, 'play');
  assert.equal(game.intro, false);
  const skipped = Sim.createGame({ players, countdown, intro: true });
  Sim.skipIntro(skipped); Sim.step(skipped, 0.7);
  assert.equal(skipped.phase, 'play');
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

test('equipped special abilities run in the shared gameplay simulation', () => {
  for (const kind of ['stick', 'bird', 'catapult-bomb']) {
    for (const side of [0, 1]) {
      const { game, events, path } = playSpecial(kind, side);
      assert.ok(events.some((event) => event.e === 'special_start' && event.kind === kind), kind);
      assert.ok(events.some((event) => event.e === 'shot' && event.special === kind), kind);
      assert.ok(events.some((event) => event.e === 'score'), kind);
      assert.ok(path.length > 10, kind);
      if (kind === 'stick') assert.ok(Math.min(...path.map((point) => point.y)) > 150);
      if (kind === 'bird') assert.ok(Math.min(...path.map((point) => point.y)) < 60);
      if (kind === 'catapult-bomb') {
        const impact = events.findIndex((event) => event.e === 'board_break');
        const score = events.findIndex((event) => event.e === 'score');
        assert.ok(impact >= 0 && score > impact);
        assert.deepEqual(game.scores, side === 0 ? [3, 0] : [0, 3]);
      }
      for (let frame = 0; frame < 320 && game.special; frame++) Sim.step(game, Sim.DT);
      assert.equal(game.special, null);
    }
  }
});

test('new named special abilities activate and finish with their signature score', () => {
  for (const kind of ['guillermo', 'gonzalo', 'serrano', 'mikel', 'herrer', 'alex', 'soccer']) {
    for (const side of [0, 1]) {
      const { game, events, path } = playSpecial(kind, side);
      assert.ok(events.some((event) => event.e === 'special_start' && event.kind === kind), kind);
      assert.ok(events.some((event) => event.e === (kind === 'mikel' || kind === 'herrer' || kind === 'nico' ? 'dunk' : 'shot')), kind);
      assert.ok(events.some((event) => event.e === 'score'), kind);
      // Vale 3 si se suelta desde fuera de la línea: Guillermo se echa atrás hasta el triple.
      const score = events.find((event) => event.e === 'score');
      assert.equal(game.scores[side], score.three ? 3 : 2, kind);
      if (kind === 'alex' || kind === 'guillermo') assert.ok(score.three, kind);
      if (kind === 'alex') {
        assert.ok(events.some((event) => event.e === 'shot' && event.special === 'alex'));
        assert.ok(path.length > 10);
      }
      if (kind === 'herrer') {
        const defender = game.players.find((player) => player.side !== side);
        assert.ok(defender.stunT > 0);
        assert.ok(defender.knockdownT > 0);
        assert.equal(Sim.snapshot(game).p[defender.i].kd, 1);
      }
    }
  }
});

test('cinematic specials expose the nearest defender and lock their controls', () => {
  const game = Sim.createGame({ training: true, players: [{ customization: { special: 'stick' } }, {}] });
  game.phase = 'play';
  game.tip = false;
  const attacker = game.players[0], defender = game.players[1];
  attacker.x = 380; attacker.y = Sim.FLOOR; attacker.ground = true;
  attacker.ball = true; attacker.meter = 100; game.ball.held = attacker.i;
  defender.x = 520; defender.y = Sim.FLOOR;
  Sim.setInput(attacker.inp, { z: true });
  Sim.step(game, Sim.DT);
  const snapshot = Sim.snapshot(game);
  assert.equal(snapshot.sp.d, defender.i);
  const lockedX = defender.x;
  Sim.setInput(defender.inp, { r: true, z: true, x: true });
  for (let frame = 0; frame < 12; frame++) Sim.step(game, Sim.DT);
  assert.equal(defender.x, lockedX);
});

test('Antman reaches minimum size exactly while crossing between the defender legs on both sides', () => {
  for (const side of [0, 1]) {
    const players = [{}, {}];
    players[side] = { customization: { special: 'antman' } };
    const game = Sim.createGame({ training: true, players });
    game.phase = 'play'; game.tip = false;
    const attacker = game.players[side], defender = game.players[1 - side];
    attacker.x = side === 0 ? 380 : 580;
    attacker.y = Sim.FLOOR; attacker.ground = true; attacker.ball = true; attacker.meter = 100;
    defender.x = side === 0 ? 520 : 440;
    game.ball.held = side;
    Sim.setInput(attacker.inp, { z: true });
    Sim.step(game, Sim.DT);
    Sim.setInput(attacker.inp, {});

    let smallest = null;
    for (let frame = 0; frame < 530 && game.special; frame++) {
      Sim.step(game, Sim.DT);
      const snapshot = Sim.snapshot(game), state = snapshot.p[side];
      if (state.ss && state.ss.k === 'antman' && state.ss.ph === 'antman-run' &&
          (!smallest || state.ss.scale < smallest.scale)) {
        smallest = { x: state.x, scale: state.ss.scale };
      }
    }
    assert.ok(smallest, 'Antman run phase should be visible for side ' + side);
    assert.ok(Math.abs(smallest.x - Sim.W / 2) <= 1, 'minimum size must line up with the defender');
    assert.ok(smallest.scale <= 0.43, 'Antman should reach minimum scale while crossing');
    assert.equal(game.scores[side], 2, 'Antman should still finish with a layup');
  }
});

test('training simulation replenishes every player meter without referencing an absent player', () => {
  const game = Sim.createGame({ training: true, players: [{}, {}, {}, {}] });
  game.phase = 'play';
  assert.doesNotThrow(() => Sim.step(game, Sim.DT));
  assert.deepEqual(game.players.map((player) => player.meter), [100, 100, 100, 100]);
});

test('2v2 snapshots expose the equipped skill and its phase for remote clients', () => {
  const game = Sim.createGame({ training: true, players: [{}, { customization: { special: 'bird' } }, {}, {}] });
  game.phase = 'play';
  game.tip = false;
  const player = game.players[1];
  player.ball = true; player.meter = 100; game.ball.held = player.i;
  Sim.setInput(player.inp, { z: true });
  Sim.step(game, Sim.DT);
  const snapshot = Sim.snapshot(game);
  assert.deepEqual(snapshot.sp && [snapshot.sp.k, snapshot.sp.p, snapshot.sp.ph], ['bird', 1, 'inhale']);
  assert.deepEqual(snapshot.p[1].ss && [snapshot.p[1].ss.k, snapshot.p[1].ss.ph], ['bird', 'inhale']);
  for (let frame = 0; frame < 270 && !game.ball.specialKind; frame++) Sim.step(game, Sim.DT);
  const flightSnapshot = Sim.snapshot(game);
  assert.equal(flightSnapshot.b.sk, 'bird');
  assert.equal(flightSnapshot.sp.ph, 'flight');
});

test('ordinary jump shots release when the jump key is released and expose the timing meter', () => {
  const game = Sim.createGame({ training: true, players: [{}, {}] });
  game.phase = 'play';
  game.players[0].x = 380;
  game.players[0].ball = true;
  game.players[0].meter = 50;
  game.ball.held = 0;
  const player = game.players[0];
  Sim.setInput(player.inp, { u: true });
  Sim.step(game, Sim.DT);
  assert.ok(player.shoot, 'holding jump should start the shot');
  assert.ok(player.shoot.aim >= 0 && player.shoot.aim <= 1);
  const beforeRelease = Sim.snapshot(game).p[0];
  assert.ok(beforeRelease.sm >= 0, 'meter should be visible while holding jump');
  assert.ok(beforeRelease.sg > 0 && beforeRelease.sg < 1, 'distance should determine green-zone size');
  for (let frame = 0; frame < 8; frame++) Sim.step(game, Sim.DT);
  Sim.setInput(player.inp, {});
  Sim.step(game, Sim.DT);
  assert.ok(game.ev.some((event) => event.e === 'shot'), 'releasing jump should release the ball');
  assert.equal(Sim.snapshot(game).p[0].sm, -1, 'meter should disappear after release');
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

test('commentary phrases support multiple selections and legacy single selections', () => {
  const multiple = Sim.normalizeCustomization({ calls: { two: [0, 10, 10, 999], three: [], dunk: [10], block: 2 } });
  assert.deepEqual(multiple.calls.two, [0, 10]);
  assert.deepEqual(multiple.calls.three, []);
  assert.deepEqual(multiple.calls.dunk, [10]);
  assert.deepEqual(multiple.calls.block, [2]);
  const legacy = Sim.normalizeCustomization({ calls: { two: 3 } });
  assert.deepEqual(legacy.calls.two, [3]);
  assert.deepEqual(legacy.calls.three, [0]);
});

test('rejects unsupported roster sizes', () => {
  assert.throws(() => Sim.createGame({ players: [{}, {}, {}] }), RangeError);
});

test('unreleased jump shot is forced from the grey zone when the player lands', () => {
  const game = Sim.createGame({ countdown: 0, players: [{ name: 'Shooter' }, { name: 'Defender' }] });
  game.phase = 'play';
  game.tip = false;
  const player = game.players[0];
  player.x = Sim.HOOPS[0].cx - 180;
  player.y = Sim.FLOOR;
  player.ground = true;
  player.ball = true;
  game.ball.held = player.i;
  Sim.setInput(player.inp, { u: true });
  let shot = false;
  for (let frame = 0; frame < 90 && !shot; frame++) {
    Sim.step(game, Sim.DT);
    shot = game.ev.some((event) => event.e === 'shot' && event.p === player.i);
    game.ev = [];
  }
  assert.equal(shot, true);
  assert.equal(player.shoot && player.shoot.rel, true);
  assert.equal(game.ball.flight, true);
  const hoop = Sim.HOOPS[0];
  const distance = Math.abs(hoop.cx - (player.x - player.face * 12));
  const flightTime = 0.72 + distance / 2300;
  const projectedX = game.ball.x + game.ball.vx * (flightTime - Sim.DT); // el balón ya ha avanzado un paso
  assert.ok(Math.abs(projectedX - hoop.cx) >= 27, 'forced grey shot must miss the rim');
});
