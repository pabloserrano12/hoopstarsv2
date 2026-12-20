/* HoopStars V2 - fútbol 2D (simulación compartida cliente/servidor) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.FootballSim = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Base) {
  'use strict';

  const W = 960, H = 540, DT = 1 / 60;
  const TOP = 76, BOTTOM = 484, LEFT = 34, RIGHT = 926;
  const GOAL_TOP = 206, GOAL_BOTTOM = 334, CENTER_Y = 280;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const len = (x, y) => Math.hypot(x, y);
  const norm = (x, y) => { const m = len(x, y) || 1; return [x / m, y / m]; };
  const teams = Base && Base.TEAMS ? Base.TEAMS : [
    { name: 'Azul', c1: '#42b8ff', c2: '#153c80' },
    { name: 'Rojo', c1: '#ff596d', c2: '#7c1838' }
  ];

  function playerStats(info) {
    const preset = Base && Base.CHARS ? Base.CHARS[info.char | 0] : null;
    const build = info.customBuild && info.build ? info.build : null;
    const speed = build ? 0.86 + (Number(build.speed) || 5) * 0.035 : (preset && preset.speed) || 1;
    const steal = build ? 0.82 + (Number(build.steal) || 5) * 0.035 : (preset && preset.steal) || 1;
    const shoot = build ? 0.82 + (Number(build.shoot) || 5) * 0.035 : (preset && preset.shoot) || 1;
    return { speed: clamp(speed, 0.82, 1.18), steal: clamp(steal, 0.82, 1.18), shoot: clamp(shoot, 0.82, 1.18) };
  }

  function rosterPositions(count, index) {
    const side = index < count / 2 ? 0 : 1;
    const teamIndex = index % (count / 2);
    const x = side === 0 ? (teamIndex ? 320 : 245) : (teamIndex ? 640 : 715);
    const y = CENTER_Y + (teamIndex ? 76 : -76);
    return { x, y, side };
  }

  function createGame(options) {
    options = options || {};
    const info = Array.isArray(options.players) && (options.players.length === 2 || options.players.length === 4)
      ? options.players : [{ name: 'Jugador', team: 0 }, { name: 'CPU', team: 1 }];
    const players = info.map((raw, i) => {
      const start = rosterPositions(info.length, i);
      const side = raw.side == null ? start.side : raw.side;
      return {
        i, name: String(raw.name || ('Jugador ' + (i + 1))), char: raw.char | 0,
        team: raw.team | 0, side, x: start.x, y: start.y, vx: 0, vy: 0,
        face: side === 0 ? 1 : -1, inp: {}, prev: {}, stats: playerStats(raw),
        meter: 0, stealCd: 0, tackleCd: 0, skillT: 0, special: raw.customization && raw.customization.special || 'soccer',
        customization: raw.customization || {}, dashT: 0,
      };
    });
    const countdown = options.countdown == null ? 3 : Math.max(0, Number(options.countdown) || 0);
    const game = {
      sport: 'football', players, scores: [0, 0], keepers: [{ side: 0, x: LEFT + 14, y: CENTER_Y }, { side: 1, x: RIGHT - 14, y: CENTER_Y }], ball: { x: W / 2, y: CENTER_Y, vx: 0, vy: 0, owner: 0, guaranteedGoal: false },
      phase: countdown > 0 ? 'countdown' : 'play', phaseT: countdown, remaining: options.training ? Infinity : Math.max(10, Number(options.duration) || 60),
      duration: options.training ? Infinity : Math.max(10, Number(options.duration) || 60),
      elapsed: 0, overT: 0, winner: null, overtime: false, training: !!options.training,
      ev: [], flash: 0, t: 0,
    };
    game.ball.owner = players[0].i;
    game.ball.x = players[0].x + 20;
    game.ball.y = players[0].y + 10;
    return game;
  }

  function setInput(target, state) {
    if (!target) return;
    state = state || {};
    for (const key of ['l', 'r', 'u', 'd', 'x', 'z', 'c', 'pass', 'keeperUp', 'keeperDown']) target[key] = !!state[key];
    target.dash = Number(state.dash) || 0;
  }

  function event(game, data) { game.ev.push(Object.assign({ sport: 'football' }, data)); }

  function kick(game, player, special) {
    const ball = game.ball, dir = player.side === 0 ? 1 : -1;
    const skill = player.special || 'soccer';
    const targetY = player.y < CENTER_Y ? GOAL_TOP + 18 : GOAL_BOTTOM - 18;
    let power = 510 * player.stats.shoot;
    let lift = (targetY - ball.y) * 1.55;
    if (special) {
      if (skill === 'stick') { power *= 1.16; lift += 150; }
      else if (skill === 'bird') { power *= 1.12; lift -= 220; }
      else if (skill === 'guillermo') { power *= 1.28; lift = -lift + (player.y - CENTER_Y) * 0.4; }
      else if (skill === 'catapult-bomb') { power *= 1.62; lift -= 120; }
      else if (skill === 'serrano') { power *= 1.55; lift -= 40; }
      else if (skill === 'gonzalo') { power *= 1.2; lift += (Math.random() - 0.5) * 180; }
      else if (skill === 'alex') { power *= 1.28; lift = (targetY - ball.y) * 0.85; }
      else if (skill === 'nico') { power *= 1.24; lift += player.y < CENTER_Y ? -80 : 80; }
      else if (skill === 'antman') { power *= 1.3; lift *= 0.72; }
      else if (skill === 'mikel' || skill === 'herrer') power *= 1.18;
      else if (skill === 'soccer') { power *= 1.45; lift -= 65; }
      else power *= 1.25;
    }
    ball.owner = -1;
    ball.guaranteedGoal = !!special;
    ball.x = player.x + dir * 22;
    ball.y = player.y + 12;
    ball.vx = dir * power;
    ball.vy = clamp(lift, -320, 320);
    event(game, { e: 'shot', p: player.i, special: special ? skill : null });
    player.meter = special ? 0 : Math.min(100, player.meter + 4);
  }

  function pass(game, player) {
    const teammates = game.players.filter((p) => p.side === player.side && p.i !== player.i);
    if (!teammates.length) return kick(game, player, false);
    const target = teammates.reduce((best, p) => {
      const score = len(p.x - player.x, p.y - player.y) - (p.side === 0 ? p.x - player.x : player.x - p.x) * 0.3;
      return !best || score < best.score ? { p, score } : best;
    }, null).p;
    const [dx, dy] = norm(target.x - player.x, target.y - player.y);
    game.ball.owner = -1;
    game.ball.x = player.x + player.face * 20;
    game.ball.y = player.y + 10;
    game.ball.vx = dx * 390;
    game.ball.vy = dy * 390;
    game.ball.guaranteedGoal = false;
    event(game, { e: 'pass', p: player.i, to: target.i });
  }

  function awardGoal(game, scoringSide, scorer) {
    game.scores[scoringSide]++;
    game.lastScoringSide = scoringSide;
    game.ball.guaranteedGoal = false;
    event(game, { e: 'score', goal: true, side: scoringSide, scorer });
    game.flash = 1;
    if (game.overtime) {
      game.winner = scoringSide;
      game.phase = 'over';
      game.overT = 0;
      return;
    }
    game.phase = 'scored';
    game.phaseT = 1.15;
    game.ball.owner = -1;
    game.ball.vx = game.ball.vy = 0;
  }

  function resetKickoff(game, concededSide) {
    const half = game.players.length / 2;
    game.players.forEach((p, i) => {
      const pos = rosterPositions(game.players.length, i);
      p.x = pos.x; p.y = pos.y; p.vx = p.vy = 0;
      p.face = p.side === 0 ? 1 : -1;
      p.prev = {};
    });
    const receiver = game.players.find((p) => p.side === concededSide) || game.players[0];
    game.ball.owner = receiver.i;
    game.ball.x = receiver.x + receiver.face * 20;
    game.ball.y = CENTER_Y;
    game.ball.vx = game.ball.vy = 0;
    game.ball.guaranteedGoal = false;
    game.keepers.forEach((keeper) => { keeper.y = CENTER_Y; });
  }

  function step(game, dt) {
    dt = clamp(Number(dt) || DT, 0, 0.05);
    game.t += dt;
    game.flash = Math.max(0, game.flash - dt * 1.8);
    if (game.phase === 'over') { game.overT += dt; game.ev = []; return; }
    if (game.phase === 'countdown') {
      game.phaseT -= dt;
      if (game.phaseT <= 0) { game.phase = 'play'; game.phaseT = 0; event(game, { e: 'kickoff' }); }
      game.ev = game.ev.slice(-20);
      return;
    }
    if (game.phase === 'scored') {
      game.phaseT -= dt;
      if (game.phaseT <= 0) { game.phase = 'play'; resetKickoff(game, game.lastScoringSide === 0 ? 1 : 0); }
      game.ev = game.ev.slice(-20);
      return;
    }
    if (game.phase !== 'play') return;

    if (!game.training && !game.overtime) {
      game.remaining -= dt;
      if (game.remaining <= 0) {
        game.remaining = 0;
        if (game.scores[0] === game.scores[1]) { game.overtime = true; event(game, { e: 'overtime' }); }
        else { game.winner = game.scores[0] > game.scores[1] ? 0 : 1; game.phase = 'over'; game.overT = 0; }
      }
      if (game.phase !== 'play') { game.ev = game.ev.slice(-20); return; }
    }

    const ball = game.ball;
    for (const p of game.players) {
      const inp = p.inp || {};
      p.stealCd = Math.max(0, p.stealCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.skillT = Math.max(0, p.skillT - dt);
      const ax = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const ay = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
      if (ax) p.face = ax;
      else if (p.side === 0 && p.x < W * 0.8) p.face = 1;
      else if (p.side === 1 && p.x > W * 0.2) p.face = -1;
      const [mx, my] = norm(ax, ay);
      const moving = !!(ax || ay);
      const boost = (inp.dash ? 1.22 : 1) * (p.skillT > 0 ? (p.special === 'antman' ? 1.42 : p.special === 'herrer' ? 1.32 : 1.22) : 1);
      const max = 205 * p.stats.speed * boost;
      const accel = 1050 * p.stats.speed;
      if (moving) {
        p.vx += mx * accel * dt;
        p.vy += my * accel * dt;
      } else {
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
      }
      const speed = len(p.vx, p.vy);
      if (speed > max) { p.vx = p.vx / speed * max; p.vy = p.vy / speed * max; }
      p.x = clamp(p.x + p.vx * dt, LEFT + 16, RIGHT - 16);
      p.y = clamp(p.y + p.vy * dt, TOP + 16, BOTTOM - 16);
      if (p.meter < 100 && ball.owner === p.i) p.meter = Math.min(100, p.meter + dt * 3.2);

      // X: robo mediante entrada; combina alcance y desplazamiento de la antigua entrada.
      if (inp.x && !p.prev.x && p.stealCd <= 0) {
        const owner = ball.owner >= 0 ? game.players[ball.owner] : null;
        if (owner && owner.side !== p.side && len(owner.x - p.x, owner.y - p.y) < (p.special === 'mikel' ? 82 : p.special === 'nico' ? 88 : 70)) {
          const [dx, dy] = norm(owner.x - p.x, owner.y - p.y);
          p.vx += dx * 155; p.vy += dy * 95;
          ball.owner = p.i; p.stealCd = 1.05; p.meter = Math.min(100, p.meter + 24);
          owner.meter = Math.max(0, owner.meter - 12);
          event(game, { e: 'steal', p: p.i, target: owner.i, tackle: true });
        } else if (ball.owner < 0 && len(ball.x - p.x, ball.y - p.y) < 52) {
          ball.owner = p.i; p.stealCd = 0.85; event(game, { e: 'control', p: p.i });
        }
      }

      if (inp.z && !p.prev.z && p.meter >= 100) {
        p.meter = 0; p.skillT = 2.8;
        event(game, { e: 'skill', p: p.i, kind: p.special });
        if (ball.owner === p.i) kick(game, p, true);
      }
      if (inp.c && !p.prev.c && ball.owner === p.i) kick(game, p, false);
      if (inp.pass && !p.prev.pass && ball.owner === p.i) pass(game, p);
      p.prev = Object.assign({}, inp);
    }

    for (const keeper of game.keepers) {
      const teamInputs = game.players.filter((p) => p.side === keeper.side).map((p) => p.inp || {});
      const manual = teamInputs.reduce((value, inp) => value + (inp.keeperDown ? 1 : 0) - (inp.keeperUp ? 1 : 0), 0);
      if (manual) {
        keeper.y = clamp(keeper.y + Math.sign(manual) * 230 * dt, GOAL_TOP + 14, GOAL_BOTTOM - 14);
      } else {
        const approaching = ball.owner < 0 && (keeper.side === 0 ? ball.vx < 0 : ball.vx > 0) && Math.abs(keeper.x - ball.x) < 120;
        const targetY = clamp(approaching ? ball.y : CENTER_Y, GOAL_TOP + 14, GOAL_BOTTOM - 14);
        keeper.y += clamp(targetY - keeper.y, -95 * dt, 95 * dt);
      }
    }

    if (ball.owner >= 0) {
      const holder = game.players[ball.owner];
      const dir = holder.face || (holder.side === 0 ? 1 : -1);
      ball.x = holder.x + dir * 20;
      ball.y = holder.y + 12 + Math.sin(game.t * 10) * 2;
      ball.vx = holder.vx; ball.vy = holder.vy;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const keeper = ball.vx > 0 ? game.keepers[1] : ball.vx < 0 ? game.keepers[0] : null;
      const inKeeperLane = keeper && (keeper.side === 1 ? ball.x >= RIGHT - 32 && ball.x <= RIGHT + 14 : ball.x <= LEFT + 32 && ball.x >= LEFT - 14);
      if (!ball.guaranteedGoal && inKeeperLane && Math.abs(ball.y - keeper.y) < 19) {
        ball.x = keeper.side === 1 ? RIGHT - 26 : LEFT + 26;
        ball.vx *= -0.62;
        ball.vy += (ball.y - keeper.y) * 5;
        event(game, { e: 'goal_save', side: keeper.side });
      }
      ball.vx *= Math.pow(0.28, dt);
      ball.vy *= Math.pow(0.28, dt);
      if (ball.y < TOP + 8 || ball.y > BOTTOM - 8) { ball.y = clamp(ball.y, TOP + 8, BOTTOM - 8); ball.vy *= -0.72; }
      if (ball.x < LEFT + 6 || ball.x > RIGHT - 6) {
        if (!ball.guaranteedGoal && (ball.y < GOAL_TOP || ball.y > GOAL_BOTTOM)) { ball.x = clamp(ball.x, LEFT + 6, RIGHT - 6); ball.vx *= -0.72; }
      }
      if (ball.x <= LEFT + 3 && (ball.guaranteedGoal || (ball.y >= GOAL_TOP && ball.y <= GOAL_BOTTOM))) {
        if (ball.guaranteedGoal) ball.y = clamp(ball.y, GOAL_TOP + 8, GOAL_BOTTOM - 8);
        const scorer = ball.vx < 0 ? game.players.find((p) => p.side === 1)?.i : null;
        awardGoal(game, 1, scorer);
      } else if (ball.x >= RIGHT - 3 && (ball.guaranteedGoal || (ball.y >= GOAL_TOP && ball.y <= GOAL_BOTTOM))) {
        if (ball.guaranteedGoal) ball.y = clamp(ball.y, GOAL_TOP + 8, GOAL_BOTTOM - 8);
        const scorer = ball.vx > 0 ? game.players.find((p) => p.side === 0)?.i : null;
        awardGoal(game, 0, scorer);
      }
      if (ball.owner < 0 && !ball.guaranteedGoal && len(ball.vx, ball.vy) < 390) {
        const nearest = game.players.map((p) => ({ p, d: len(ball.x - p.x, ball.y - p.y) }))
          .sort((a, b) => a.d - b.d)[0];
        if (nearest && nearest.d < 27) {
          ball.owner = nearest.p.i;
          event(game, { e: 'control', p: nearest.p.i });
        }
      }
    }

    if (game.phase === 'play' && game.flash <= 0.01) {
      for (const p of game.players) {
        const q = game.players.find((x) => x.i !== p.i && x.side !== p.side);
        if (q && len(q.x - p.x, q.y - p.y) < 25) {
          const [dx, dy] = norm(p.x - q.x, p.y - q.y);
          p.x = clamp(p.x + dx * 0.5, LEFT + 16, RIGHT - 16);
          p.y = clamp(p.y + dy * 0.5, TOP + 16, BOTTOM - 16);
        }
      }
    }
    game.ev = game.ev.slice(-24);
  }

  function newAI(difficulty) { const value = Number(difficulty); return { difficulty: Number.isFinite(value) ? clamp(value, 0, 3) : 2, think: 0 }; }
  function aiStep(game, index, ai, dt) {
    const p = game.players[index];
    if (!p || !ai) return;
    if (ai.difficulty === 0) { setInput(p.inp, {}); return; }
    ai.think -= dt;
    const ball = game.ball, owner = ball.owner >= 0 ? game.players[ball.owner] : null;
    const goalX = p.side === 0 ? RIGHT - 38 : LEFT + 38;
    const inp = { l: false, r: false, u: false, d: false, x: false, z: false, c: false, pass: false };
    const move = (tx, ty) => {
      if (Math.abs(tx - p.x) > 10) { if (tx < p.x) inp.l = true; else inp.r = true; }
      if (Math.abs(ty - p.y) > 10) { if (ty < p.y) inp.u = true; else inp.d = true; }
    };
    if (owner && owner.i === p.i) {
      move(goalX, p.i % 2 === 0 ? TOP + 70 : BOTTOM - 70);
      const distance = Math.abs(goalX - p.x);
      if (distance < (ai.difficulty === 3 ? 460 : 350) && Math.random() < (ai.difficulty === 1 ? 0.025 : ai.difficulty === 2 ? 0.05 : 0.085)) inp.c = true;
      if (p.meter >= 100 && distance < 570 && Math.random() < 0.012 * ai.difficulty) inp.z = true;
      if (game.players.some((q) => q.side === p.side && q.i !== p.i && Math.abs(q.x - p.x) < 130) && Math.random() < 0.018) inp.pass = true;
    } else if (owner && owner.side === p.side) {
      move(clamp(owner.x + (p.side === 0 ? 150 : -150), LEFT + 40, RIGHT - 40), clamp(owner.y + 80, TOP + 30, BOTTOM - 30));
    } else if (owner) {
      move(owner.x, owner.y);
      if (len(owner.x - p.x, owner.y - p.y) < 70) inp.x = true;
    } else {
      move(ball.x, ball.y);
      if (len(ball.x - p.x, ball.y - p.y) < 52) inp.x = true;
    }
    if (Math.abs(goalX - p.x) > 300 && Math.random() < 0.025 * ai.difficulty) inp.dash = p.side === 0 ? 1 : -1;
    setInput(p.inp, inp);
  }

  function snapshot(game) {
    const state = {
      sport: 'football', t: game.t, ph: game.phase, pt: game.phaseT, ot: game.overT,
      sc: game.scores.slice(), w: game.winner, tm: game.remaining, intro: 0,
      tp: game.phase === 'countdown' ? 1 : 0, overtime: game.overtime ? 1 : 0, flash: game.flash,
      keepers: game.keepers.map((keeper) => ({ side: keeper.side, x: keeper.x, y: keeper.y })),
      p: game.players.map((p) => ({
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, f: p.face, side: p.side, m: p.meter,
        skill: p.special, skillT: p.skillT, stealCd: p.stealCd, hasBall: game.ball.owner === p.i ? 1 : 0,
        tackleCd: p.tackleCd,
      })),
      b: { x: game.ball.x, y: game.ball.y, vx: game.ball.vx, vy: game.ball.vy, owner: game.ball.owner },
      ev: game.ev.slice(),
    };
    game.ev = [];
    return state;
  }

  // ---- Cámara de juego (misma filosofía que la del baloncesto: seguimiento suave por suavizado exponencial,
  // zoom moderado y encuadre limitado a los bordes del escenario para no mostrar vacío).
  const cam = { cx: W / 2, cy: CENTER_Y, z: 1.3, init: false, lastT: -1 };
  const CAM_ZOOM_MIN = 1.1, CAM_ZOOM_MAX = 1.4;
  function cameraTarget(s) {
    const ball = s.b || { x: W / 2, y: CENTER_Y, vx: 0, vy: 0 }, ps = s.p || [];
    // Puntos de interés: el balón (con un poco de adelanto según su velocidad) y quien lo lleva o los jugadores cercanos.
    const lead = 0.22;
    const fx = ball.x + (ball.vx || 0) * lead, fy = ball.y + (ball.vy || 0) * lead * 0.6;
    const pts = [[ball.x, ball.y], [fx, fy]];
    const owner = ps.find((p) => p.hasBall);
    if (owner) pts.push([owner.x, owner.y]);
    const near = ps.slice().sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y)).slice(0, 2);
    near.forEach((p) => pts.push([p.x, p.y]));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const margin = 150;
    const zFit = Math.min(W / (x1 - x0 + margin * 2), H / (y1 - y0 + margin * 1.4));
    return { cx: (x0 + x1) / 2 * 0.55 + fx * 0.45, cy: (y0 + y1) / 2 * 0.55 + fy * 0.45, z: clamp(zFit, CAM_ZOOM_MIN, CAM_ZOOM_MAX) };
  }
  function updateCamera(s, dt) {
    if (!cam.init || (s.t != null && s.t < cam.lastT - 0.5)) { Object.assign(cam, cameraTarget(s), { init: true }); }
    cam.lastT = s.t == null ? 0 : s.t;
    const tg = cameraTarget(s), step = clamp(dt || 0.016, 0.001, 0.1);
    const kp = 1 - Math.exp(-step * 4.2), kz = 1 - Math.exp(-step * 2.2);
    cam.cx += (tg.cx - cam.cx) * kp; cam.cy += (tg.cy - cam.cy) * kp; cam.z += (tg.z - cam.z) * kz;
    const z = cam.z;
    return { z, cx: clamp(cam.cx, W / (2 * z), W - W / (2 * z)), cy: clamp(cam.cy, H / (2 * z), H - H / (2 * z)) };
  }

  function drawScene(ctx, view, dt) {
    const s = view.s, info = view.info || [];
    const colors = (playerIndex) => {
      const p = info[playerIndex] || {};
      return teams[(p.team | 0) % teams.length] || teams[0];
    };
    const rounded = (x, y, w, h, r) => {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    };
    ctx.save();
    ctx.fillStyle = '#0b241e'; ctx.fillRect(0, 0, W, H);
    const cv = updateCamera(s, dt);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(cv.z, cv.z); ctx.translate(-cv.cx, -cv.cy);
    ctx.fillStyle = '#0b241e'; ctx.fillRect(-W, -H, W * 3, H * 3);
    const field = ctx.createLinearGradient(0, TOP, 0, BOTTOM);
    field.addColorStop(0, '#267f4a'); field.addColorStop(1, '#155b39');
    ctx.fillStyle = field; ctx.fillRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.045)';
      ctx.fillRect(LEFT + i * (RIGHT - LEFT) / 10, TOP, (RIGHT - LEFT) / 10, BOTTOM - TOP);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 3;
    ctx.strokeRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
    ctx.beginPath(); ctx.moveTo(W / 2, TOP); ctx.lineTo(W / 2, BOTTOM); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, CENTER_Y, 68, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, CENTER_Y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeRect(LEFT, CENTER_Y - 112, 134, 224);
    ctx.strokeRect(RIGHT - 134, CENTER_Y - 112, 134, 224);
    ctx.strokeRect(LEFT, CENTER_Y - 62, 54, 124);
    ctx.strokeRect(RIGHT - 54, CENTER_Y - 62, 54, 124);
    ctx.beginPath(); ctx.arc(LEFT + 134, CENTER_Y, 3, 0, Math.PI * 2); ctx.arc(RIGHT - 134, CENTER_Y, 3, 0, Math.PI * 2); ctx.fill();
    const goal = (x, dir) => {
      ctx.fillStyle = 'rgba(225,245,255,.12)'; ctx.fillRect(dir < 0 ? x - 24 : x, GOAL_TOP, 24, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP); ctx.lineTo(x + (dir < 0 ? -24 : 24), GOAL_TOP);
      ctx.lineTo(x + (dir < 0 ? -24 : 24), GOAL_BOTTOM); ctx.lineTo(x, GOAL_BOTTOM); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
      for (let y = GOAL_TOP + 9; y < GOAL_BOTTOM; y += 14) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (dir < 0 ? -24 : 24), y); ctx.stroke();
      }
    };
    goal(LEFT, -1); goal(RIGHT, 1);

    // Porteros, con movimiento lateral para cubrir el arco.
    (s.keepers || []).forEach((keeper) => {
      const palette = colors((s.p || []).findIndex((p) => p.side === keeper.side));
      ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.beginPath(); ctx.ellipse(keeper.x, keeper.y + 13, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palette.c2 || '#18345a'; rounded(keeper.x - 11, keeper.y - 17, 22, 34, 8);
      ctx.fillStyle = palette.c1 || '#42b8ff'; rounded(keeper.x - 8, keeper.y - 13, 16, 26, 6);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(keeper.x, keeper.y - 20, 7, 0, Math.PI * 2); ctx.fill();
    });

    // Jugadores.
    (s.p || []).forEach((p, i) => {
      const palette = colors(i);
      const radius = 16;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palette.c2 || '#18345a'; ctx.beginPath(); ctx.arc(p.x, p.y, radius + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palette.c1 || '#42b8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, radius - 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(p.x + (p.f || 1) * 5, p.y - 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const name = String(info[i] && info[i].name || ('J' + (i + 1))).slice(0, 13);
      ctx.fillText(name, p.x, p.y + 21);
      if (p.hasBall || p.m > 0) {
        ctx.fillStyle = 'rgba(0,0,0,.55)'; rounded(p.x - 18, p.y + 34, 36, 4, 2);
        ctx.fillStyle = p.m >= 100 ? '#ffe27a' : '#74e7a5'; rounded(p.x - 18, p.y + 34, 36 * clamp(p.m / 100, 0, 1), 4, 2);
      }
      if (p.skillT > 0) {
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 23, 0, Math.PI * 2); ctx.stroke();
      }
    });

    // Balón clásico con paneles negros.
    const ball = s.b || { x: W / 2, y: CENTER_Y };
    ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 10, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1c2633'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d2938'; ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5 + s.t * 3;
      const x = ball.x + Math.cos(a) * 3.5, y = ball.y + Math.sin(a) * 3.5;
      if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore(); // fin de la cámara: el marcador y los carteles van en pantalla
    // Marcador y cronómetro.
    ctx.fillStyle = 'rgba(7,14,24,.88)'; rounded(320, 12, 320, 52, 14);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#72d99b'; ctx.font = '900 12px Arial'; ctx.fillText('HOOPSTARS · FÚTBOL', W / 2, 23);
    const score = s.sc || [0, 0];
    ctx.fillStyle = '#fff'; ctx.font = '900 23px Arial Black, Arial';
    ctx.fillText(score[0] + '  –  ' + score[1], W / 2, 48);
    const clock = Number.isFinite(s.tm) ? Math.max(0, Math.ceil(s.tm)) + 's' : '∞';
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 15px Arial';
    ctx.fillText(clock, 44, 49);
    ctx.textAlign = 'right'; ctx.fillText(s.overtime ? 'GOL DE ORO' : '60 HZ', 916, 49);

    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (s.flash * 0.2) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.font = '900 42px Arial Black, Arial'; ctx.fillStyle = '#fff';
      ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 20; ctx.fillText('¡GOOOOOOL!', W / 2, H / 2 - 12); ctx.shadowBlur = 0;
    }
    if (s.ph === 'countdown') {
      ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.font = '900 62px Arial Black, Arial'; ctx.fillStyle = '#fff';
      ctx.fillText(Math.max(1, Math.ceil(s.pt)), W / 2, H / 2 + 20);
    }
    if (s.ph === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.font = '900 34px Arial Black, Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('FINAL DEL PARTIDO', W / 2, H / 2);
    }
    ctx.restore();
  }

  function tournamentRoundSport(roundIndex, totalRounds) {
    if (roundIndex >= totalRounds - 1) return 'basketball';
    return (totalRounds - 2 - roundIndex) % 2 === 0 ? 'football' : 'basketball';
  }

  return { W, H, DT, createGame, step, snapshot, setInput, newAI, aiStep, drawScene, tournamentRoundSport };
});
