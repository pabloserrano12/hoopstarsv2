/* HoopStars V2 - fútbol 2D (simulación compartida cliente/servidor) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim.js'));
  else root.FootballSim = factory(root.Sim);
})(typeof self !== 'undefined' ? self : this, function (Base) {
  'use strict';

  const GOAL_T = 1.05; // segundos que dura la celebración de un gol (los dibujos van al doble de velocidad)
  const W = 960, H = 540, DT = 1 / 60;
  const TOP = 76, BOTTOM = 484, LEFT = 34, RIGHT = 926;
  const GOAL_TOP = 206, GOAL_BOTTOM = 334, CENTER_Y = 280;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const len = (x, y) => Math.hypot(x, y);
  const pick = (n) => Math.floor(Math.random() * n);
  const norm = (x, y) => { const m = len(x, y) || 1; return [x / m, y / m]; };
  const teams = Base && Base.TEAMS ? Base.TEAMS : [
    { name: 'Azul', c1: '#42b8ff', c2: '#153c80' },
    { name: 'Rojo', c1: '#ff596d', c2: '#7c1838' }
  ];

  // Modo del partido: tamaño de la portería y lo que cambie. Cada función pública lo fija al entrar.
  let goalA = GOAL_TOP, goalB = GOAL_BOTTOM, MOD = {};
  function use(mode) { const m = Base && Base.MODES && Base.MODES[mode]; MOD = m && m.sport === 'football' ? m : {}; const half = (GOAL_BOTTOM - GOAL_TOP) / 2 * (MOD.goal || 1), mid = (GOAL_TOP + GOAL_BOTTOM) / 2; goalA = mid - half; goalB = mid + half; }

  function playerStats(info) {
    const preset = Base && Base.CHARS ? Base.CHARS[info.char | 0] : null;
    const build = info.customBuild && info.build ? info.build : null;
    const speed = build ? 0.86 + (Number(build.speed) || 5) * 0.035 : (preset && preset.speed) || 1;
    const steal = build ? 0.82 + (Number(build.steal) || 5) * 0.035 : (preset && preset.steal) || 1;
    const shoot = build ? 0.82 + (Number(build.shoot) || 5) * 0.035 : (preset && preset.shoot) || 1;
    return { speed: clamp(speed, 0.82, 1.18), steal: clamp(steal, 0.82, 1.18), shoot: clamp(shoot, 0.82, 1.18) };
  }

  // Partidos por equipos: hasta 16 contra 16. Con mucha gente en el mismo campo, todo se hace más pequeño.
  const MAX_PLAYERS = 32, SQUAD = 4;
  const crowd = (count) => (count <= SQUAD ? 1 : Math.pow(SQUAD / count, 0.32));

  // `spot`: en 2v2, 0 detrás y 1 delante. Sin decirlo, el primero de cada equipo va detrás.
  function rosterPositions(count, index, spot) {
    if (count > SQUAD) { // en columnas de cinco como mucho, repartidas a lo alto de su campo
      const half = count / 2, s = index < half ? 0 : 1, n = index % half, col = Math.floor(n / 5), inCol = Math.min(5, half - col * 5);
      const dx = 75 + col * 92 + (n % 2) * 26;
      return { x: W / 2 + (s ? dx : -dx), y: TOP + (BOTTOM - TOP) * (n % 5 + 0.5) / inCol, side: s };
    }
    const side = index < count / 2 ? 0 : 1;
    const teamIndex = spot == null ? index % (count / 2) : spot;
    const x = side === 0 ? (teamIndex ? 320 : 245) : (teamIndex ? 640 : 715);
    const y = CENTER_Y + (teamIndex ? 76 : -76);
    return { x, y, side };
  }

  function createGame(options) {
    options = options || {}; use(options.mode);
    const info = Array.isArray(options.players) && options.players.length >= 2 && options.players.length <= MAX_PLAYERS && options.players.length % 2 === 0
      ? options.players : [{ name: 'Jugador', team: 0 }, { name: 'CPU', team: 1 }];
    const players = info.map((raw, i) => {
      const start = rosterPositions(info.length, i);
      const side = raw.side == null ? start.side : raw.side;
      return {
        i, human: !!raw.human, name: String(raw.name || ('Jugador ' + (i + 1))), char: raw.char | 0,
        team: raw.team | 0, side, x: start.x, y: start.y, vx: 0, vy: 0,
        face: side === 0 ? 1 : -1, inp: {}, prev: {}, stats: playerStats(raw),
        meter: 0, stealCd: 0, tackleCd: 0, skillT: 0, special: raw.customization && !['oop', 'custom'].includes(raw.customization.special) && raw.customization.special || 'soccer',
        customization: raw.customization || {}, dashT: 0,
      };
    });
    const countdown = options.countdown == null ? 3 : Math.max(0, Number(options.countdown) || 0);
    const game = {
      sport: 'football', players, scores: [0, 0], keepers: MOD.keeper === 0 ? [] : [{ side: 0, x: LEFT + 14, y: CENTER_Y }, { side: 1, x: RIGHT - 14, y: CENTER_Y }], ball: { x: W / 2, y: CENTER_Y, vx: 0, vy: 0, owner: 0, guaranteedGoal: false },
      phase: countdown > 0 ? 'countdown' : 'play', phaseT: countdown, remaining: options.training ? Infinity : Math.max(10, Number(options.duration) || 60),
      duration: options.training ? Infinity : Math.max(10, Number(options.duration) || 60),
      elapsed: 0, overT: 0, winner: null, overtime: false, training: !!options.training,
      ev: [], flash: 0, t: 0, grip: MOD.grip || 1, mode: MOD.name ? options.mode : '',
      intro: Math.max(0, Number(options.introSeconds) || 0), big: info.length > SQUAD, k: crowd(info.length), safe: 0, turns: [[1, 1], [1, 1]],
    };
    const first = players[game.big ? pick(players.length) : 0];
    game.ball.owner = first.i;
    game.ball.x = first.x + 20;
    game.ball.y = first.y + 10;
    return game;
  }

  function setInput(target, state) {
    if (!target) return;
    state = state || {};
    for (const key of ['l', 'r', 'u', 'd', 'x', 'z', 'c', 'pass', 'f', 'keeperUp', 'keeperDown']) target[key] = !!state[key];
    target.dash = Number(state.dash) || 0;
  }

  function event(game, data) { game.ev.push(Object.assign({ sport: 'football' }, data)); }

  function kick(game, player, special) {
    const ball = game.ball, dir = player.side === 0 ? 1 : -1;
    const skill = player.special || 'soccer';
    const targetY = player.y < CENTER_Y ? goalA + 18 : goalB - 18;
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
    game.lastKicker = player.i;
    ball.owner = -1;
    ball.guaranteedGoal = !!special;
    ball.x = player.x + dir * 22;
    ball.y = player.y + 12;
    ball.vx = dir * power;
    ball.vy = clamp(lift, -320, 320);
    player.kickT = 0.4; player.kickKind = special ? 2 : 1;
    if (special) {
      // Tiro súper: entra con curva (bezier cuadrática) hacia una esquina de la portería.
      const x0 = ball.x, y0 = ball.y, x1 = dir > 0 ? RIGHT - 1 : LEFT + 1;
      const y1 = CENTER_Y + (Math.random() < 0.5 ? -1 : 1) * 38;
      const bend = (Math.random() < 0.5 ? -1 : 1) * 150;
      const cx = (x0 + x1) / 2, cy = clamp((y0 + y1) / 2 + bend, TOP + 30, BOTTOM - 30);
      ball.path = { x0, y0, cx, cy, x1, y1, t: 0, dur: clamp(Math.abs(x1 - x0) / 560, 0.7, 1.3) };
      ball.sup = 1;
    }
    event(game, { e: 'shot', p: player.i, special: special ? skill : null });
    player.meter = special ? 0 : Math.min(100, player.meter + 4);
  }

  function pass(game, player) {
    const teammates = game.players.filter((p) => p.side === player.side && p.i !== player.i);
    if (!teammates.length) { // solo: se la pica a sí mismo hacia delante, para rematarla de chilena
      const dir = player.side === 0 ? 1 : -1, ball = game.ball; ball.owner = -1; ball.x = player.x + dir * 24; ball.y = player.y + 8; ball.vx = dir * 285 + player.vx * 0.25; ball.vy = clamp((CENTER_Y - player.y) * 0.35, -70, 70) + player.vy * 0.2;
      ball.guaranteedGoal = false; ball.air = { side: player.side, from: player.i, t: 1.5, d: 1.5, free: 0.5 }; player.kickT = 0.32; player.kickKind = 0; event(game, { e: 'pass', p: player.i, to: player.i }); return;
    }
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
    game.ball.guaranteedGoal = false; game.ball.air = { side: player.side, from: player.i, t: 1.8, d: 1.8, free: 0.6 };
    player.kickT = 0.32; player.kickKind = 0;
    event(game, { e: 'pass', p: player.i, to: target.i });
  }

  // Chilena: solo con un balón que venga de un pase de los tuyos. Va recta a una esquina, casi siempre a la que no cubre el portero.
  const BIKE = { near: 74, wait: 0.34, time: 0.62 };
  function bicycle(game, p) {
    const ball = game.ball, dir = p.side === 0 ? 1 : -1, near = len(ball.x - p.x, ball.y - p.y), clean = clamp(1.15 - near / BIKE.near, 0.25, 1), keeper = game.keepers[1 - p.side], up = keeper ? keeper.y > CENTER_Y : Math.random() < 0.5;
    const top = Math.random() < 0.55 + clean * 0.4 ? up : !up, gx = dir > 0 ? RIGHT : LEFT, gy = (top ? goalA + 13 : goalB - 13) + (Math.random() * 2 - 1) * 24 * (1 - clean);
    p.face = dir; p.bikeBuf = 0; p.kickT = BIKE.time; p.kickKind = 3; p.vx *= 0.3; p.vy *= 0.3; game.lastKicker = p.i; Object.assign(ball, { owner: -1, air: null, x: p.x + dir * 6, y: p.y + 6, guaranteedGoal: false, bike: 1 });
    ball.vx = dir * 690 * p.stats.shoot * (0.85 + clean * 0.2); ball.vy = ball.vx * (gy - ball.y) / (gx - ball.x); p.meter = Math.min(100, p.meter + 12); event(game, { e: 'shot', p: p.i, special: null, bike: 1 });
  }

  // ---------------------------------------------------------------- tanda de penaltis (si acaba en empate)
  // Tres cada equipo y, si siguen igual, muerte súbita. Quien chuta elige sitio y quien defiende se tira a un lado.
  const PEN = { best: 3, cap: 8, aim: 5, ready: 0.9, fly: 0.4, react: 0.2, after: 1.35 };
  const penGoal = (side) => (side === 0 ? RIGHT : LEFT);
  function startPens(game) {
    if (!game.keepers.length) game.keepers = [{ side: 0, x: LEFT + 14, y: CENTER_Y }, { side: 1, x: RIGHT - 14, y: CENTER_Y }];
    game.pens = { side: Math.random() < 0.5 ? 0 : 1, log: [[], []], st: '', t: 0, who: 0, kp: 0, aim: CENTER_Y, dive: 0, last: '', over: 0 }; game.sup = null; event(game, { e: 'pens' }); penTurn(game);
  }
  function penTurn(game) {
    const n = game.pens, pick1 = (side) => { const all = game.players.filter((p) => p.side === side), hs = all.filter((p) => p.human), l = hs.length ? hs : all; return l[n.log[n.side].length % l.length].i; };
    n.who = pick1(n.side); n.kp = pick1(1 - n.side); n.st = 'aim'; n.t = 0; n.aim = CENTER_Y; n.dive = 0; n.last = '';
    const dir = n.side === 0 ? 1 : -1, spot = penGoal(n.side) - dir * 118, seen = [0, 0];
    for (const p of game.players) { const k = seen[p.side]++; p.vx = p.vy = 0; p.kickT = 0; p.skillT = 0; p.prev = Object.assign({}, p.inp || {}); p.face = dir; p.x = W / 2 + (p.side ? 40 : -40) + (p.side ? 1 : -1) * Math.floor(k / 8) * 34; p.y = TOP + 60 + (k % 8) * 44; }
    const s = game.players[n.who]; s.x = spot - dir * 44; s.y = CENTER_Y - 12; const b = game.ball; Object.assign(b, { owner: -1, x: spot, y: CENTER_Y, vx: 0, vy: 0, path: null, sup: 0, bike: 0, air: null, guaranteedGoal: false }); for (const k of game.keepers) k.y = CENTER_Y;
  }
  // Quién ha ganado ya la tanda: -1 si todavía no se sabe.
  function penWinner(log) {
    const g = log.map((l) => l.reduce((a, x) => a + x, 0)), left = log.map((l) => Math.max(0, PEN.best - l.length)); if (log[0].length <= PEN.best && log[1].length <= PEN.best && (left[0] || left[1])) return g[0] > g[1] + left[1] ? 0 : g[1] > g[0] + left[0] ? 1 : -1;
    return log[0].length === log[1].length && g[0] !== g[1] ? (g[0] > g[1] ? 0 : 1) : -1;
  }
  function stepPens(game, dt) {
    const n = game.pens, s = game.players[n.who], d = game.players[n.kp], b = game.ball, dir = n.side === 0 ? 1 : -1, gx = penGoal(n.side), keeper = game.keepers.find((k) => k.side !== n.side); n.t += dt;
    for (const p of game.players) p.kickT = Math.max(0, (p.kickT || 0) - dt);
    const a = s.inp || {}, q = d.inp || {}, want = (q.d || q.keeperDown ? 1 : 0) - (q.u || q.keeperUp ? 1 : 0), half = (goalB - goalA) / 2;
    if (n.st === 'aim') {
      n.aim = clamp(n.aim + ((a.d ? 1 : 0) - (a.u ? 1 : 0)) * 150 * dt, goalA + 4, goalB - 4); keeper.y = CENTER_Y + Math.sin(game.t * 3) * 5;
      const go = ['c', 'pass', 'z', 'f'].some((k) => a[k] && !s.prev[k]); if (n.t > PEN.ready && (go || n.t > PEN.ready + PEN.aim)) { if (!go && Math.abs(n.aim - CENTER_Y) < 1) n.aim = CENTER_Y + (Math.random() * 1.6 - 0.8) * half; n.st = 'run'; n.t = 0; }
    } else if (n.st === 'run') { // dos pasos y golpea
      s.x += dir * 30 / 0.3 * dt; s.vx = dir * 120;
      if (n.t >= 0.3) {
        s.vx = 0; s.kickT = 0.4; s.kickKind = 1; const edge = Math.max(0, Math.abs(n.aim - CENTER_Y) / half - 0.72), y = n.aim + (Math.random() * 2 - 1) * (4 + edge * 46); // muy pegado al palo se puede ir fuera
        n.y1 = y; n.x0 = b.x; n.y0 = b.y; n.k0 = keeper.y; n.dive = want; n.st = 'fly'; n.t = 0; event(game, { e: 'shot', p: s.i, special: null, pen: 1 });
      }
    } else if (n.st === 'fly') {
      if (!n.dive && n.t < PEN.react) n.dive = want; const u = Math.min(1, n.t / PEN.fly), reach = half * 0.62; keeper.y += clamp(CENTER_Y + n.dive * reach - keeper.y, -260 * dt, 260 * dt);
      b.x = n.x0 + (gx - dir * 6 - n.x0) * u; b.y = n.y0 + (n.y1 - n.y0) * u; b.vx = (gx - n.x0) / PEN.fly; b.vy = (n.y1 - n.y0) / PEN.fly;
      if (u >= 1) {
        const out = n.y1 < goalA + 3 || n.y1 > goalB - 3, saved = !out && Math.abs(n.y1 - keeper.y) < 23; n.last = out ? 'out' : saved ? 'save' : 'goal'; n.log[n.side].push(n.last === 'goal' ? 1 : 0); n.st = 'done'; n.t = 0;
        if (saved || out) { b.vx = -dir * 170; b.vy = (n.y1 < keeper.y ? -1 : 1) * 120; } else { b.vx = dir * 60; b.vy = 0; game.flash = 1; }
        event(game, { e: 'pen', p: s.i, k: d.i, side: n.side, r: n.last }); const w = penWinner(n.log); n.over = w >= 0 ? w + 1 : n.log[0].length >= PEN.cap && n.log[1].length >= PEN.cap ? 1 + (Math.random() < 0.5 ? 0 : 1) : 0;
      }
    } else {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(0.1, dt); b.vy *= Math.pow(0.1, dt); if (n.last === 'goal') b.x = clamp(b.x, LEFT - 16, RIGHT + 16);
      if (n.t > PEN.after) { if (n.over) { game.winner = n.over - 1; game.scores[game.winner]++; game.phase = 'over'; game.overT = 0; } else { n.side = 1 - n.side; penTurn(game); } }
    }
    for (const p of game.players) p.prev = Object.assign({}, p.inp || {});
  }
  // La máquina en los penaltis: chutar eligiendo sitio y tirarse a adivinar (mejor cuanto más difícil).
  function penAI(game, p, ai) {
    const n = game.pens, inp = {}, lv = ai.sharp ? 1 + ai.sharp * 2 : ai.difficulty; if (ai.penKey !== n.log[0].length + n.log[1].length * 20) { ai.penKey = n.log[0].length + n.log[1].length * 20; const half = (goalB - goalA) / 2; ai.penAim = CENTER_Y + [-1, 0, 1, -1, 1][pick(5)] * half * (0.5 + Math.random() * 0.32); ai.penAt = PEN.ready + 0.5 + Math.random() * 1.1; ai.penSide = [-1, 0, 1][pick(3)]; ai.penRead = Math.random() < 0.06 + lv * 0.09; }
    if (lv > 0 && n.who === p.i && n.st === 'aim') { if (Math.abs(n.aim - ai.penAim) > 4) inp[ai.penAim < n.aim ? 'u' : 'd'] = true; else if (n.t > ai.penAt) inp.c = !p.prev.c; }
    if (lv > 0 && n.kp === p.i && (n.st === 'run' || n.st === 'fly')) { const side = ai.penRead ? Math.abs(n.aim - CENTER_Y) < 20 ? 0 : Math.sign(n.aim - CENTER_Y) : ai.penSide; if (side) inp[side < 0 ? 'u' : 'd'] = true; }
    setInput(p.inp, inp);
  }

  function awardGoal(game, scoringSide, scorer) {
    game.scores[scoringSide]++;
    game.lastScoringSide = scoringSide;
    const sp = game.players[scorer] || game.players.find((q) => q.side === scoringSide) || game.players[0];
    const sc0 = game.players[game.lastKicker];
    const sp2 = sc0 && sc0.side === scoringSide ? sc0 : sp;
    game.lastGoal = { i: sp2.i, x: sp2.x, y: sp2.y, sup: game.ball.sup ? 1 : 0, bike: game.ball.bike ? 1 : 0 };
    game.ball.sup = 0; game.ball.path = null;
    game.ball.guaranteedGoal = false;
    event(game, { e: 'score', goal: true, side: scoringSide, scorer: game.big ? sp2.i : scorer, bike: game.ball.bike ? 1 : 0 }); game.ball.bike = 0; game.ball.air = null;
    game.flash = 1;
    game.phase = 'scored';
    game.phaseT = GOAL_T;
    game.ball.owner = -1;
    game.ball.vx = game.ball.vy = 0;
  }

  function resetKickoff(game, concededSide) {
    // Dos personas en el mismo equipo se turnan: quien va detrás es quien saca. La defensa lleva su propia cuenta.
    const back = [0, 1].map((side) => { const pair = game.players.filter((p) => p.side === side); return pair.length === 2 && pair.every((p) => p.human) ? pair[game.turns[side][side === concededSide ? 1 : 0]++ % 2].i : -1; });
    game.players.forEach((p, i) => {
      const pos = rosterPositions(game.players.length, i, back[p.side] < 0 ? null : back[p.side] === i ? 0 : 1);
      p.x = pos.x; p.y = pos.y; p.vx = p.vy = 0;
      p.face = p.side === 0 ? 1 : -1;
      p.prev = {};
    });
    const theirs = game.players.filter((p) => p.side === concededSide), receiver = game.players[back[concededSide]] || theirs[game.big ? pick(theirs.length) : 0] || game.players[0];
    game.ball.owner = receiver.i; game.ball.sup = 0; game.ball.path = null; game.ball.bike = 0; game.ball.air = null;
    game.ball.x = receiver.x + receiver.face * 20;
    game.ball.y = CENTER_Y;
    game.ball.vx = game.ball.vy = 0;
    game.ball.guaranteedGoal = false;
    game.keepers.forEach((keeper) => { keeper.y = CENTER_Y; });
  }

  // Distancia para robar: la de ahora o la que veía quien juega con retraso (Sim.seen).
  function tackleGap(game, p, owner) { const was = Base.seen(game, p, owner); return Math.min(len(owner.x - p.x, owner.y - p.y), len(was.x - p.x, was.y - p.y)); }
  function step(game, dt) {
    use(game.mode); dt = clamp(Number(dt) || DT, 0, 0.05);
    game.t += dt;
    game.flash = Math.max(0, game.flash - dt * 1.8);
    if (game.phase === 'over') { game.overT += dt; game.ev = []; return; }
    if (game.phase === 'countdown') {
      game.phaseT -= dt;
      if (game.phaseT <= 0) { game.phase = 'play'; game.phaseT = 0; event(game, { e: 'kickoff' }); }
      game.ev = game.ev.slice(-20);
      return;
    }
    if (game.sup && game.phase === 'play') {
      // Cinemática del súper: el partido (y el reloj) esperan; luego sale el tiro curvo.
      game.sup.t += dt;
      game.ev = game.ev.slice(-20);
      for (const q of game.players) q.prev = Object.assign({}, q.inp || {});
      if (game.sup.t >= game.sup.dur) {
        const q = game.players[game.sup.i]; game.sup = null;
        if (game.ball.owner === q.i) kick(game, q, true);
      }
      return;
    }
    if (game.phase === 'scored') {
      game.phaseT -= dt;
      if (game.phaseT <= 0) { game.phase = 'play'; resetKickoff(game, game.lastScoringSide === 0 ? 1 : 0); }
      game.ev = game.ev.slice(-20);
      return;
    }
    if (game.phase !== 'play') return;
    if (game.pens) { stepPens(game, dt); game.ev = game.ev.slice(-24); return; }

    if (!game.training && !game.overtime) {
      game.remaining -= dt;
      if (game.remaining <= 0) {
        game.remaining = 0;
        if (game.scores[0] === game.scores[1]) { startPens(game); game.ev = game.ev.slice(-20); return; }
        else { game.winner = game.scores[0] > game.scores[1] ? 0 : 1; game.phase = 'over'; game.overT = 0; }
      }
      if (game.phase !== 'play') { game.ev = game.ev.slice(-20); return; }
    }

    const ball = game.ball, k = game.k;
    game.safe = Math.max(0, game.safe - dt);
    for (const p of game.players) {
      const inp = p.inp || {};
      p.stealCd = Math.max(0, p.stealCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.kickT = Math.max(0, (p.kickT || 0) - dt);
      p.skillT = Math.max(0, p.skillT - dt);
      const ax = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      const ay = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
      if (ax) p.face = ax;
      else if (p.side === 0 && p.x < W * 0.8) p.face = 1;
      else if (p.side === 1 && p.x > W * 0.2) p.face = -1;
      const [mx, my] = norm(ax, ay);
      const moving = !!(ax || ay);
      const boost = (inp.dash ? 1.22 : 1) * (p.skillT > 0 ? (p.special === 'antman' ? 1.42 : p.special === 'herrer' ? 1.32 : 1.22) : 1);
      const max = 205 * p.stats.speed * (MOD.speed || 1) * boost * (0.55 + 0.45 * k);
      const accel = 1050 * p.stats.speed * (MOD.speed || 1) * game.grip;
      if (moving) {
        p.vx += mx * accel * dt;
        p.vy += my * accel * dt;
      } else {
        const stop = game.grip < 1 ? 0.62 : 0.08;
        p.vx *= Math.pow(stop, dt);
        p.vy *= Math.pow(stop, dt);
      }
      const speed = len(p.vx, p.vy);
      if (speed > max) { p.vx = p.vx / speed * max; p.vy = p.vy / speed * max; }
      p.x = clamp(p.x + p.vx * dt, LEFT + 16, RIGHT - 16);
      p.y = clamp(p.y + p.vy * dt, TOP + 16, BOTTOM - 16);
      if (MOD.charge) p.meter = Math.min(100, p.meter + MOD.charge * dt);
      if (p.meter < 100 && ball.owner === p.i) p.meter = Math.min(100, p.meter + dt * 3.2 * k);

      // X: robo mediante entrada; combina alcance y desplazamiento de la antigua entrada.
      if (inp.x && !p.prev.x && p.stealCd <= 0) {
        const owner = ball.owner >= 0 ? game.players[ball.owner] : null;
        if (owner && owner.side !== p.side && !(game.safe > 0) && tackleGap(game, p, owner) < (p.special === 'mikel' ? 82 : p.special === 'nico' ? 88 : 70) * (0.35 + 0.65 * k)) {
          const [dx, dy] = norm(owner.x - p.x, owner.y - p.y);
          p.vx += dx * 155; p.vy += dy * 95;
          ball.owner = p.i; p.stealCd = 1.05; p.meter = Math.min(100, p.meter + 24 * k);
          if (game.big) game.safe = 0.45; // un respiro para quien acaba de robar: si no, con tanta gente nadie sale del montón
          owner.meter = Math.max(0, owner.meter - 12);
          event(game, { e: 'steal', p: p.i, target: owner.i, tackle: true });
        } else if (ball.owner < 0 && len(ball.x - p.x, ball.y - p.y) < 52) {
          ball.owner = p.i; p.stealCd = 0.85; if (game.big) game.safe = 0.45; event(game, { e: 'control', p: p.i });
        }
      }

      if (inp.z && !p.prev.z && p.meter >= 100) {
        p.meter = 0; p.skillT = 2.8;
        event(game, { e: 'skill', p: p.i, kind: p.special });
        if (ball.owner === p.i) { game.sup = { i: p.i, t: 0, dur: 1.7 }; event(game, { e: 'skill', p: p.i, kind: p.special, cine: 1 }); }
      }
      if (inp.c && !p.prev.c && ball.owner === p.i) kick(game, p, false);
      p.bikeBuf = Math.max(0, (p.bikeBuf || 0) - dt); if ((inp.f && !p.prev.f) || (inp.pass && !p.prev.pass && ball.owner < 0)) p.bikeBuf = BIKE.wait;
      if (inp.pass && !p.prev.pass && ball.owner === p.i) pass(game, p);
      else if (p.bikeBuf > 0 && ball.owner < 0 && ball.air && ball.air.side === p.side && !(ball.air.free > 0.25) && len(ball.x - p.x, ball.y - p.y) < BIKE.near) bicycle(game, p);
      p.prev = Object.assign({}, inp);
    }

    for (const keeper of game.keepers) {
      const teamInputs = game.players.filter((p) => p.side === keeper.side).map((p) => p.inp || {});
      const manual = teamInputs.reduce((value, inp) => value + (inp.keeperDown ? 1 : 0) - (inp.keeperUp ? 1 : 0), 0);
      if (manual) {
        keeper.y = clamp(keeper.y + Math.sign(manual) * 230 * dt, goalA + 14, goalB - 14);
      } else {
        const approaching = ball.owner < 0 && (keeper.side === 0 ? ball.vx < 0 : ball.vx > 0) && Math.abs(keeper.x - ball.x) < 120;
        const targetY = clamp(approaching ? ball.y : CENTER_Y, goalA + 14, goalB - 14);
        keeper.y += clamp(targetY - keeper.y, -95 * dt, 95 * dt);
      }
    }

    if (ball.air) { ball.air.t -= dt; ball.air.free -= dt; if (ball.owner >= 0 || ball.air.t <= 0) ball.air = null; } if (ball.owner >= 0) ball.bike = 0;
    if (ball.owner >= 0) {
      const holder = game.players[ball.owner];
      const dir = holder.face || (holder.side === 0 ? 1 : -1);
      ball.x = holder.x + dir * 20 * k;
      ball.y = holder.y + 12 + Math.sin(game.t * 10) * 2;
      ball.vx = holder.vx; ball.vy = holder.vy;
    } else {
      if (ball.path) {
        const q = ball.path; q.t += dt; const u = Math.min(1, q.t / q.dur), m = 1 - u;
        const nx = m * m * q.x0 + 2 * m * u * q.cx + u * u * q.x1, ny = m * m * q.y0 + 2 * m * u * q.cy + u * u * q.y1;
        ball.vx = (nx - ball.x) / dt; ball.vy = (ny - ball.y) / dt;
        if (u >= 1) ball.path = null;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const wall = MOD.bounce ? 1 : 0.72, keeper = ball.vx > 0 ? game.keepers[1] : ball.vx < 0 ? game.keepers[0] : null;
      const inKeeperLane = keeper && (keeper.side === 1 ? ball.x >= RIGHT - 32 && ball.x <= RIGHT + 14 : ball.x <= LEFT + 32 && ball.x >= LEFT - 14);
      if (!ball.guaranteedGoal && inKeeperLane && Math.abs(ball.y - keeper.y) < 19) {
        ball.x = keeper.side === 1 ? RIGHT - 26 : LEFT + 26;
        ball.vx *= -0.62; ball.bike = 0;
        ball.vy += (ball.y - keeper.y) * 5;
        event(game, { e: 'goal_save', side: keeper.side });
      }
      const drag = MOD.bounce ? 0.75 : game.grip < 1 ? 0.7 : 0.28;
      ball.vx *= Math.pow(drag, dt);
      ball.vy *= Math.pow(drag, dt);
      if (ball.y < TOP + 8 || ball.y > BOTTOM - 8) { ball.y = clamp(ball.y, TOP + 8, BOTTOM - 8); ball.vy *= -wall; }
      if (ball.x < LEFT + 6 || ball.x > RIGHT - 6) {
        if (!ball.guaranteedGoal && (ball.y < goalA || ball.y > goalB)) { ball.x = clamp(ball.x, LEFT + 6, RIGHT - 6); ball.vx *= -wall; }
      }
      if (ball.x <= LEFT + 3 && (ball.guaranteedGoal || (ball.y >= goalA && ball.y <= goalB))) {
        if (ball.guaranteedGoal) ball.y = clamp(ball.y, goalA + 8, goalB - 8);
        const scorer = ball.vx < 0 ? game.players.find((p) => p.side === 1)?.i : null;
        awardGoal(game, 1, scorer);
      } else if (ball.x >= RIGHT - 3 && (ball.guaranteedGoal || (ball.y >= goalA && ball.y <= goalB))) {
        if (ball.guaranteedGoal) ball.y = clamp(ball.y, goalA + 8, goalB - 8);
        const scorer = ball.vx > 0 ? game.players.find((p) => p.side === 0)?.i : null;
        awardGoal(game, 0, scorer);
      }
      if (ball.owner < 0 && !ball.guaranteedGoal && len(ball.vx, ball.vy) < 390) {
        const nearest = game.players.filter((p) => !(ball.air && ball.air.free > 0 && ball.air.from === p.i)).map((p) => ({ p, d: len(ball.x - p.x, ball.y - p.y) }))
          .sort((a, b) => a.d - b.d)[0];
        if (nearest && nearest.d < 27 * (0.4 + 0.6 * k)) {
          ball.owner = nearest.p.i;
          event(game, { e: 'control', p: nearest.p.i });
        }
      }
    }

    if (game.big && game.phase === 'play') { // que nadie se quede encima de nadie, sea del equipo que sea
      const gap = 30 * k, ps = game.players;
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], dx = a.x - b.x, dy = a.y - b.y; if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue;
        const d = len(dx, dy); if (d >= gap) continue;
        const push = (gap - d) * 0.25, ux = d > 0.01 ? dx / d : 0, uy = d > 0.01 ? dy / d : 1;
        a.x = clamp(a.x + ux * push, LEFT + 16, RIGHT - 16); a.y = clamp(a.y + uy * push, TOP + 16, BOTTOM - 16);
        b.x = clamp(b.x - ux * push, LEFT + 16, RIGHT - 16); b.y = clamp(b.y - uy * push, TOP + 16, BOTTOM - 16);
      }
    } else if (game.phase === 'play' && game.flash <= 0.01) {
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

  function newAI(difficulty, style) { const value = Number(difficulty); return { difficulty: Number.isFinite(value) ? clamp(value, 0, 3) : 2, think: 0, sharp: (style && style.sharp) || 0 }; }
  // Rival listo (Supervivencia). `sharp` de 0 a 1: cuánto tarda en decidir, si regatea, si apunta lejos del portero y si mueve a su portero.
  function sharpStep(game, p, ai, dt) {
    const q = ai.sharp, ball = game.ball, owner = ball.owner >= 0 ? game.players[ball.owner] : null, dir = p.side === 0 ? 1 : -1, goalX = p.side === 0 ? RIGHT - 38 : LEFT + 38, mine = p.side === 0 ? LEFT : RIGHT;
    const foe = game.players.filter((o) => o.side !== p.side).reduce((a, o) => (!a || len(o.x - p.x, o.y - p.y) < len(a.x - p.x, a.y - p.y) ? o : a), null), keeper = game.keepers[1 - p.side], own = game.keepers[p.side];
    const inp = Object.assign({}, ai.last); inp.keeperUp = inp.keeperDown = false; ai.think -= dt;
    if (ai.think <= 0) {
      ai.think = 0.24 * (1 - q); for (const k of ['l', 'r', 'u', 'd', 'x', 'z', 'c']) inp[k] = false; inp.dash = 0;
      const move = (x, y) => { if (Math.abs(x - p.x) > 8) inp[x < p.x ? 'l' : 'r'] = true; if (Math.abs(y - p.y) > 8) inp[y < p.y ? 'u' : 'd'] = true; };
      const tap = (k) => { inp[k] = !p.prev[k]; };
      if (owner === p) {
        const far = Math.abs(goalX - p.x), gap = foe ? len(foe.x - p.x, foe.y - p.y) : 999;
        if (ai.lane == null || Math.random() < 0.02) ai.lane = Math.random() < 0.5 ? goalA + 12 : goalB - 12;
        // Con alguien encima, se va por el lado libre; si no, directo a la esquina de la portería.
        let y = ai.lane; if (foe && gap < 150 && (foe.x - p.x) * dir > -30 && Math.random() < 0.3 + q) y = p.y + (foe.y > p.y ? -120 : 120); if (y < TOP + 26) y = foe.y + 120; if (y > BOTTOM - 26) y = foe.y - 120;
        move(goalX, y); inp.dash = dir;
        // Chuta cuando el balón va a entrar donde no llega el portero.
        const aim = p.y < CENTER_Y ? goalA + 18 : goalB - 18, v = 510 * p.stats.shoot, t = far / v, vy = clamp((aim - p.y - 12) * 1.55, -320, 320), at = p.y + 12 + vy * t * 0.8, clean = at > goalA + 5 && at < goalB - 5 && Math.abs(at - keeper.y) > 21;
        if (p.meter >= 100) tap('z'); else if (far < 210 + 170 * q && clean && Math.random() < 0.25 + q * 0.75) tap('c'); else if (gap < 62 && far < 420 && Math.random() < 0.25 * q) tap('c'); else if (far < 60) tap('c');
      } else {
        ai.lane = null; const lead = 0.22 * q, tx = ball.x + ball.vx * lead, ty = ball.y + ball.vy * lead; move(owner ? tx + (mine - tx) * 0.05 * q : tx, ty); inp.dash = Math.sign(tx - p.x) || dir;
        if (owner && owner.side !== p.side ? len(owner.x - p.x, owner.y - p.y) < 66 : len(ball.x - p.x, ball.y - p.y) < 50) { if (p.stealCd <= 0) tap('x'); }
      }
      ai.last = Object.assign({}, inp);
    }
    // Su portero sigue el balón en vez de quedarse en el centro.
    if (q > 0.7) { const coming = ball.owner < 0 && ball.vx * dir < 0, t = coming ? Math.abs((own.x - ball.x) / (ball.vx || 1)) : 0, y = clamp(coming ? ball.y + ball.vy * Math.min(1, t) * 0.85 : CENTER_Y + (ball.y - CENTER_Y) * 0.35, goalA + 14, goalB - 14), slack = 4 + 40 * (1 - q); if (Math.abs(y - own.y) > slack) inp[y < own.y ? 'keeperUp' : 'keeperDown'] = true; }
    setInput(p.inp, inp);
  }
  function aiStep(game, index, ai, dt) {
    use(game.mode); const p = game.players[index];
    if (!p || !ai) return;
    if (game.pens) { penAI(game, p, ai); return; }
    if (ai.difficulty === 0) { setInput(p.inp, {}); return; }
    if (ai.sharp) { sharpStep(game, p, ai, dt || DT); return; }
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
      if (ball.air && ball.air.side === p.side && ball.air.from !== p.i && len(ball.x - p.x, ball.y - p.y) < 66 && Math.abs(goalX - p.x) < 430 && Math.random() < 0.2 * ai.difficulty) inp.f = true;
      move(ball.x, ball.y);
      if (len(ball.x - p.x, ball.y - p.y) < 52) inp.x = true;
    }
    if (Math.abs(goalX - p.x) > 300 && Math.random() < 0.025 * ai.difficulty) inp.dash = p.side === 0 ? 1 : -1;
    setInput(p.inp, inp);
  }

  // Con mucha gente se manda solo lo justo de cada jugador: lo que falta vale cero.
  function slim(game, p) {
    const o = { x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), f: p.face, side: p.side, m: Math.round(p.meter) };
    if (game.ball.owner === p.i) o.hasBall = 1;
    if (p.kickT > 0) { o.kt = Math.round(p.kickT * 100) / 100; o.kk = p.kickKind || 0; }
    if (p.skillT > 0) o.skillT = Math.round(p.skillT * 10) / 10;
    return o;
  }
  function snapshot(game) {
    const state = {
      sport: 'football', t: game.t, ph: game.phase, pt: game.phaseT, ot: game.overT,
      sc: game.scores.slice(), w: game.winner, tm: game.remaining, md: game.mode,
      // Durante la presentación pt cuenta 3 s de más: los de la cuenta atrás de siempre.
      intro: game.phase === 'countdown' && game.intro && game.phaseT > 3 ? 1 : 0,
      tp: game.phase === 'countdown' ? 1 : 0, overtime: game.overtime ? 1 : 0, flash: game.flash,
      keepers: game.keepers.map((keeper) => ({ side: keeper.side, x: keeper.x, y: keeper.y })),
      p: game.players.map((p) => (game.big ? slim(game, p) : {
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, f: p.face, side: p.side, m: p.meter,
        skill: p.special, skillT: p.skillT, stealCd: p.stealCd, hasBall: game.ball.owner === p.i ? 1 : 0,
        tackleCd: p.tackleCd, kt: p.kickT || 0, kk: p.kickKind || 0,
      })),
      lg: game.lastGoal || null,
      b: { x: game.ball.x, y: game.ball.y, vx: game.ball.vx, vy: game.ball.vy, owner: game.ball.owner, sp: game.ball.path ? 1 : 0, ...(game.ball.air ? { a: Math.round((1 - game.ball.air.t / game.ball.air.d) * 100) / 100, as: game.ball.air.side } : null), ...(game.ball.bike ? { bk: 1 } : null) },
      su: game.sup ? { i: game.sup.i, t: game.sup.t, d: game.sup.dur } : null,
      ev: game.ev.slice(),
    };
    if (game.pens) { const n = game.pens; state.hold = 1; state.pn = { s: n.side, w: n.who, k: n.kp, st: n.st, t: Math.round(n.t * 100) / 100, a: Math.round(n.aim), d: n.dive, l: n.log.map((x) => x.slice()), r: n.last, o: n.over }; }
    game.ev = [];
    return state;
  }

  function skipIntro(game) { if (game.phase === 'countdown' && game.phaseT > 3) game.phaseT = 3; }

  // ---- Cámara de juego (misma filosofía que la del baloncesto: seguimiento suave por suavizado exponencial,
  // zoom moderado y encuadre limitado a los bordes del escenario para no mostrar vacío).
  const cam = { cx: W / 2, cy: CENTER_Y, z: 1.3, init: false, lastT: -1 };
  const CAM_ZOOM_MIN = 1.1, CAM_ZOOM_MAX = 1.4;
  function cameraTarget(s) {
    if (s.pn) { const d = s.pn.s === 0 ? 1 : -1; return { cx: penGoal(s.pn.s) - d * 130, cy: CENTER_Y + 40, z: 1.75 }; }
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
    const scr = typeof window !== 'undefined' && window.R ? window.R.view : null, half = scr && scr.portrait ? scr.VW / (2 * z * 1.35) : W / (2 * z);
    return { z, cx: clamp(cam.cx, half, W - half), cy: clamp(cam.cy, H / (2 * z), H - H / (2 * z)) };
  }

  // ---- Proyección pseudo-3D: el campo se ve en perspectiva; los jugadores son sprites 2D escalados por profundidad.
  const keeperPrev = {}, trail = [];
  let goalFx = { t: 0, key: '' }, netWas = '', netV = 0;
  const hex = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d);
  const passTrail = [];
  let lastOwner = -1;
  function drawScene(ctx, view, dt) {
    const s = view.s, info = view.info || [], tNow = view.t || s.t || 0;
    const RR = typeof window !== 'undefined' ? window.R : null;
    const scr = RR ? RR.view : { VW: W, VH: H, portrait: false }, VW = scr.VW, VH = scr.VH;
    const Li = typeof window !== 'undefined' && window.Light; if (Li) Li.use('football');
    use(s.md); if (RR) { RR.setHype(s); RR.updateFx(dt || 0.016); if (s.ph === 'play' && RR.endCelebrations) RR.endCelebrations(); if (s.ph === 'countdown' && s.intro && info.length) { RR.drawIntro(ctx, { s, info, t: tNow, h2h: view.h2h, final: view.final, venue: view.venue, skipHint: view.skipHint }, 3); return; } RR.viewIn(ctx); }
    const colors = (i) => { const p = info[i] || {}; return RR && RR.teamColors ? RR.teamColors(p) : (teams[(p.team | 0) % teams.length] || teams[0]); };
    const cel = s.ph === 'scored' && s.lg; // cinemática de gol
    const cv = updateCamera(s, dt);
    if (view.close) { cv.cx += (s.b.x - cv.cx) * 0.7; cv.z = Math.min(1.7, cv.z + 0.4); } // clips vistos de cerca
    if (cel) { cv.cx += (s.lg.x - cv.cx) * 0.6; cv.z = Math.min(1.55, cv.z + 0.25); }
    const su = s.su, supP = su && s.p && s.p[su.i];
    if (supP) { // zoom fuerte sobre quien lanza el súper y vuelta al plano antes del tiro
      const e = (x) => x * x * (3 - 2 * x), amt = e(Math.min(1, su.t / 0.4, (su.d - su.t) / 0.35 + 0.0));
      cv.cx += (supP.x - cv.cx) * amt; cv.z += (1.75 - cv.z) * amt;
    }
    // Con mucha gente en el campo, la cámara sigue al balón pero nunca te pierde de vista.
    const count = (s.p || []).length, many = count > SQUAD, body = crowd(count), me = many && view.you >= 0 && s.p[view.you];
    if (me && !cel && !supP && !s.pn) { const half = Math.max(40, VW / (2 * 0.9 * cv.z * (scr.portrait ? 1.3 : 0.95)) - 70); cv.cx = clamp(cv.cx, me.x - half, me.x + half); }
    const K = cv.z * (scr.portrait ? 1.3 : 0.95), tCam = clamp((cv.cy - TOP) / (BOTTOM - TOP), 0, 1);
    const yTop = VH * 0.31 - (tCam - 0.5) * H * 0.16, yRange = H * 0.56 * K;
    const proj = (x, y) => {
      const t = (y - TOP) / (BOTTOM - TOP), sc = (0.56 + 0.64 * t) * K;
      return { x: VW / 2 + (x - cv.cx) * sc, y: yTop + yRange * (0.56 * t + 0.32 * t * t) / 0.88, sc };
    };
    const poly = (pts, fill, stroke, lw) => {
      ctx.beginPath(); pts.forEach((q, i) => { const o = proj(q[0], q[1]); i ? ctx.lineTo(o.x, o.y) : ctx.moveTo(o.x, o.y); });
      if (fill) { ctx.fillStyle = fill; ctx.closePath(); ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
    };
    const lineW = (w) => w * proj(W / 2, CENTER_Y).sc;
    const pal0 = colors(0), pal1 = colors(Math.max(1, info.length / 2 | 0));
    // Cielo y estadio
    const horizon = proj(0, TOP - 36).y;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#040a26'); sky.addColorStop(0.6, '#0e2c6e'); sky.addColorStop(1, '#2f6cc4');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
    const cheer = Math.max(0, s.flash || 0), roof = Li && Li.level;
    if (roof) { // cubierta del estadio con su celosía
      ctx.strokeStyle = 'rgba(130,170,255,.2)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = -40; x < VW + 40; x += 46 * K) { ctx.moveTo(x, horizon - 86 * K); ctx.lineTo(x + 23 * K, horizon - 108 * K); ctx.lineTo(x + 46 * K, horizon - 86 * K); } ctx.moveTo(0, horizon - 86 * K); ctx.lineTo(VW, horizon - 86 * K); ctx.moveTo(0, horizon - 108 * K); ctx.lineTo(VW, horizon - 108 * K); ctx.stroke();
    }
    const shirt = [hex(pal0.c1, '#42b8ff'), hex(pal1.c1, '#ff596d'), hex(pal0.c2, '#ffd34d'), hex(pal1.c2, '#ffd34d')]; // los colores, una vez y no por cada persona
    for (let row = 0, rows = scr.portrait ? 13 : 5; row < rows; row++) {
      const ry = horizon - 8 - row * 15 * K, cnt = 46;
      ctx.fillStyle = row % 2 ? '#141c3d' : '#19224a'; ctx.fillRect(0, ry - 9 * K, VW, 16 * K);
      for (let i = 0; i < cnt; i++) {
        const fx = ((i + row * 0.5) / cnt) * (VW + 80) - 40 - (cv.cx - W / 2) * 0.18 * (1 + row * 0.1);
        const h = Math.sin(i * 12.9898 + row * 78.233) * 43758.5453, r = h - Math.floor(h);
        const jump = Math.abs(Math.sin(tNow * 6 + i + row)) * (3 + cheer * 9);
        if (fx < -9 * K || fx > VW + 2) continue; ctx.fillStyle = r < 0.4 ? shirt[0] : r < 0.8 ? shirt[1] : '#e9edff'; ctx.fillRect(fx, ry - jump * K, 7 * K, 8 * K);
        ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(fx + 3.5 * K, ry - 4 * K - jump * K, 2.6 * K, 0, Math.PI * 2); ctx.fill();
      }
    }
    const dusk = ctx.createLinearGradient(0, horizon - 90 * K, 0, horizon); dusk.addColorStop(0, 'rgba(3,6,36,.72)'); dusk.addColorStop(1, 'rgba(3,6,36,.1)'); ctx.fillStyle = dusk; ctx.fillRect(0, 0, VW, horizon);
    // Césped en perspectiva, con bandas de corte
    const ice = s.md === 'icefoot', grass = ctx.createLinearGradient(0, horizon, 0, VH); grass.addColorStop(0, ice ? '#9fd3f0' : '#146b38'); grass.addColorStop(1, ice ? '#e4f6ff' : '#2fa253');
    ctx.fillStyle = ice ? '#6fa9cf' : '#0f3a25'; ctx.fillRect(0, horizon, VW, VH - horizon);
    poly([[-400, TOP - 40], [RIGHT + 400, TOP - 40], [RIGHT + 400, BOTTOM + 90], [-400, BOTTOM + 90]], grass);
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      const x0 = LEFT + (RIGHT - LEFT) * i / stripes, x1 = LEFT + (RIGHT - LEFT) * (i + 1) / stripes;
      poly([[x0, TOP], [x1, TOP], [x1, BOTTOM], [x0, BOTTOM]], i % 2 ? 'rgba(210,255,170,.1)' : 'rgba(0,30,10,.14)');
    }
    // Briznas y charcos de luz de los focos
    if (Li && Li.level) {
      if (!ice) { ctx.lineWidth = 1.2; for (const c of ['rgba(190,255,150,.2)', 'rgba(0,40,14,.26)']) { ctx.strokeStyle = c; ctx.beginPath(); for (let i = c.length % 2; i < 520; i += 2) { const q = proj(LEFT - 60 + (i * 7919 % 1009) / 1009 * (RIGHT - LEFT + 120), TOP - 20 + (i * 104729 % 997) / 997 * (BOTTOM - TOP + 80)); if (q.x < 0 || q.x > VW) continue; ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + 1.5 * q.sc, q.y - 5 * q.sc); } ctx.stroke(); } }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const [a, b, r] of [[0.22, 0.35, 230], [0.78, 0.35, 230], [0.5, 0.62, 330]]) { const q = proj(LEFT + (RIGHT - LEFT) * a, TOP + (BOTTOM - TOP) * b), g = ctx.createRadialGradient(0, 0, 10, 0, 0, r * K); g.addColorStop(0, 'rgba(210,255,190,.17)'); g.addColorStop(1, 'rgba(210,255,190,0)'); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, 0.42); ctx.fillStyle = g; ctx.fillRect(-r * K, -r * K, 2 * r * K, 2 * r * K); ctx.restore(); } ctx.restore();
    }
    // Vallas publicitarias lejanas
    const ad0 = proj(LEFT, TOP - 4), ad1 = proj(RIGHT, TOP - 4);
    const led = ctx.createLinearGradient(0, ad0.y - 22 * K, 0, ad0.y); led.addColorStop(0, '#0a2f8c'); led.addColorStop(1, '#061542'); ctx.fillStyle = led; ctx.fillRect(ad0.x, ad0.y - 22 * K, ad1.x - ad0.x, 22 * K); ctx.fillStyle = '#7fd0ff'; ctx.fillRect(ad0.x, ad0.y - 22 * K, ad1.x - ad0.x, 1.6 * K);
    ctx.fillStyle = '#fff3c0'; ctx.font = 'italic 800 ' + Math.round(17 * K) + 'px "Barlow Condensed",Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 6; i++) { const q = proj(LEFT + (RIGHT - LEFT) * (i + 0.5) / 6, TOP - 4); ctx.fillText('HOOPSTARS', q.x, q.y - 11 * K); }
    // focos de estadio con haces de luz y destellos de cámara en la grada
    for (const fx of [70, 250, VW - 250, VW - 70]) {
      const lg = ctx.createRadialGradient(fx, 18, 2, fx, 18, 60); lg.addColorStop(0, 'rgba(255,252,230,.95)'); lg.addColorStop(1, 'rgba(255,252,230,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(fx, 18, 60, 0, Math.PI * 2); ctx.fill();
      const bm = ctx.createLinearGradient(fx, 18, fx, horizon + 120); bm.addColorStop(0, 'rgba(255,250,220,.20)'); bm.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = bm; ctx.beginPath(); ctx.moveTo(fx - 8, 18); ctx.lineTo(fx + 8, 18); ctx.lineTo(fx + (fx < VW / 2 ? 150 : -150), horizon + 120); ctx.lineTo(fx + (fx < VW / 2 ? -40 : 40), horizon + 120); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 14; i++) {
      const ph = Math.sin(tNow * 7 + i * 5.3); if (ph < 0.93) continue;
      const fx2 = (i * 211) % VW, fy2 = horizon - 20 - (i * 37) % 70; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(fx2, fy2, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    if (window.R && R.booMode) R.drawBoo(ctx, tNow, { x: 40, y: horizon - 118, w: VW - 80, h: 104 });
    // Gradas laterales: cuatro gradas escalonadas a cada lado, con público de cada equipo
    for (const side of [-1, 1]) {
      const base = '#0f2458';
      for (let tier = 3; tier >= 0; tier--) {
        const x = side < 0 ? LEFT - 22 - tier * 30 : RIGHT + 22 + tier * 30, rise = 10 + tier * 22;
        const a = proj(x, TOP - 30), b = proj(x, BOTTOM + 70), xo = side * 15;
        const aO = proj(x + xo * 2, TOP - 30), bO = proj(x + xo * 2, BOTTOM + 70);
        ctx.fillStyle = tier % 2 ? '#1c3a80' : '#16306e';
        ctx.beginPath(); ctx.moveTo(a.x, a.y - rise * a.sc); ctx.lineTo(b.x, b.y - rise * b.sc); ctx.lineTo(bO.x, bO.y - (rise + 14) * bO.sc); ctx.lineTo(aO.x, aO.y - (rise + 14) * aO.sc); ctx.closePath(); ctx.fill();
        ctx.fillStyle = base; ctx.beginPath(); ctx.moveTo(a.x, a.y - rise * a.sc); ctx.lineTo(b.x, b.y - rise * b.sc); ctx.lineTo(b.x, b.y - (rise - 18) * b.sc); ctx.lineTo(a.x, a.y - (rise - 18) * a.sc); ctx.closePath(); ctx.fill();
        for (let gy = TOP - 24; gy <= BOTTOM + 64; gy += 15) {
          const q = proj(x + xo, gy), h = Math.sin(gy * 12.9898 + tier * 78.233 + side * 3.1) * 43758.5453, r = h - Math.floor(h);
          const jump = Math.abs(Math.sin(tNow * 6 + gy * 0.2 + tier)) * (2 + cheer * 8) * q.sc;
          const bw = 9 * q.sc, by = q.y - (rise + 6) * q.sc - jump;
          if (q.x < -bw || q.x > VW + bw) continue; ctx.fillStyle = r < 0.62 ? shirt[side < 0 ? 0 : 1] : r < 0.84 ? '#eef2ff' : shirt[side < 0 ? 2 : 3]; ctx.fillRect(q.x - bw / 2, by - bw * 0.2, bw, bw * 1.1);
          ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(q.x, by - bw * 0.55, bw * 0.34, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // Líneas
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const L = ice ? '#2b6fc4' : 'rgba(255,255,255,.9)', lw = Math.max(1.5, lineW(2.6));
    poly([[LEFT, TOP], [RIGHT, TOP], [RIGHT, BOTTOM], [LEFT, BOTTOM]], null, L, lw);
    poly([[W / 2, TOP], [W / 2, BOTTOM]], null, L, lw);
    const arc = (cx, cy, r, a0, a1, n) => { const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts; };
    poly(arc(W / 2, CENTER_Y, 68, 0, Math.PI * 2, 40), null, L, lw);
    poly([[LEFT, CENTER_Y - 112], [LEFT + 134, CENTER_Y - 112], [LEFT + 134, CENTER_Y + 112], [LEFT, CENTER_Y + 112]], null, L, lw);
    poly([[RIGHT, CENTER_Y - 112], [RIGHT - 134, CENTER_Y - 112], [RIGHT - 134, CENTER_Y + 112], [RIGHT, CENTER_Y + 112]], null, L, lw);
    poly([[LEFT, CENTER_Y - 62], [LEFT + 54, CENTER_Y - 62], [LEFT + 54, CENTER_Y + 62], [LEFT, CENTER_Y + 62]], null, L, lw);
    poly([[RIGHT, CENTER_Y - 62], [RIGHT - 54, CENTER_Y - 62], [RIGHT - 54, CENTER_Y + 62], [RIGHT, CENTER_Y + 62]], null, L, lw);
    poly(arc(LEFT + 134, CENTER_Y, 50, -1.0, 1.0, 12), null, L, lw);
    poly(arc(RIGHT - 134, CENTER_Y, 50, Math.PI - 1.0, Math.PI + 1.0, 12), null, L, lw);
    [[W / 2, CENTER_Y], [LEFT + 100, CENTER_Y], [RIGHT - 100, CENTER_Y]].forEach(([x, y]) => { const o = proj(x, y); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 4 * o.sc, 2.2 * o.sc, 0, 0, Math.PI * 2); ctx.fill(); });

    // Porterías en 3D (marco, red con balanceo al marcar)
    const goalH = 44, D = typeof window !== 'undefined' && window.Detail, sway = D ? 0 : Math.sin(tNow * 18) * cheer * 5;
    if (D && s.b) { const o = s.b; if (s.ph === 'scored' && netWas === 'play') D.goalNet(o.x < W / 2 ? -1 : 1, (o.y - goalA) / (goalB - goalA), 0.3 + (o.z || 0) / 60, netV / 620); netWas = s.ph; if (s.ph === 'play') netV = Math.hypot(o.vx || 0, o.vy || 0); }
    const drawGoal = (dir, front) => {
      const gx = dir < 0 ? LEFT : RIGHT, bx = gx + dir * 26;
      const a = proj(gx, goalA), b = proj(gx, goalB), c = proj(bx + sway * dir, goalA), d = proj(bx + sway * dir, goalB);
      const h = (o) => goalH * o.sc * 0.9, hb = (o) => goalH * 0.85 * o.sc * 0.9;
      if (!front) {
        ctx.fillStyle = 'rgba(225,245,255,.13)';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.lineTo(c.x, c.y - hb(c)); ctx.lineTo(a.x, a.y - h(a)); ctx.fill();
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.lineTo(d.x, d.y - hb(d)); ctx.lineTo(c.x, c.y - hb(c)); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1;
        // Red del fondo: recta, o hinchada por donde ha entrado el balón.
        const push = (u, k) => (D ? D.goalPush(dir, u, k) : 0), at = (u, k) => { const x0 = c.x + (d.x - c.x) * u, y0 = c.y + (d.y - c.y) * u, q = push(u, k); return [x0 + dir * q, y0 - (hb(c) + (hb(d) - hb(c)) * u) * k + q * 0.12]; }, bent = push(0.5, 0.4) || push(0.2, 0.4) || push(0.8, 0.4), n = bent ? 7 : 1;
        ctx.beginPath(); for (let i = 1; i < 8; i++) for (let j = 0; j <= n; j++) { const [x, y] = at(i / 8, j / n); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        for (let i = 1; i < 5; i++) for (let j = 0; j <= n; j++) { const [x, y] = at(j / n, i / 5); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(d.x, d.y - hb(d)); ctx.lineTo(c.x, c.y - hb(c)); ctx.lineTo(a.x, a.y - h(a)); ctx.stroke();
      } else {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, 5 * a.sc); ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y - h(a)); ctx.lineTo(b.x, b.y - h(b)); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    };
    if (typeof window !== 'undefined' && window.Xmas && window.Xmas.active()) {
      // abetos al fondo del campo y guirnalda colgada sobre la valla
      [LEFT + 70, W / 2 - 150, W / 2 + 150, RIGHT - 70].forEach((x, i) => { const q = proj(x, TOP + 4); window.Xmas.pine(ctx, i, tNow + i, q.x, q.y, 130 * q.sc); });
      window.Xmas.wreath(ctx, tNow, -20, VW + 20, horizon - 62, 14);
    }
    drawGoal(-1, false); drawGoal(1, false);

    // Entidades ordenadas por profundidad
    const ents = [];
    const teamInfoFor = (side) => { const i = (s.p || []).findIndex((p) => p.side === side); return { i, info: info[i] || {} }; };
    (s.keepers || []).forEach((k) => {
      const prev = keeperPrev[k.side] || { y: k.y }, vy = (k.y - prev.y) / Math.max(dt || 0.016, 0.004); keeperPrev[k.side] = { y: k.y };
      ents.push({ kind: 'keeper', x: k.x, y: k.y, vy, side: k.side, ...teamInfoFor(k.side) });
    });
    (s.p || []).forEach((p, i) => ents.push({ kind: 'player', x: p.x, y: p.y, p, i, info: info[i] || {} }));
    const ball = s.b || { x: W / 2, y: CENTER_Y, vx: 0, vy: 0, owner: -1 };
    const speed = Math.hypot(ball.vx || 0, ball.vy || 0);
    const bz = s.pn ? (s.pn.st === 'fly' ? Math.sin(Math.min(1, s.pn.t / PEN.fly) * 2.2) * 22 : 0) : ball.a != null ? Math.sin(Math.PI * Math.min(1, ball.a * 1.15)) * 74 : ball.bk ? 26 : ball.owner >= 0 ? Math.abs(Math.sin(tNow * 11)) * 5 : Math.min(30, speed * 0.05) * Math.abs(Math.sin(tNow * 7));
    ents.push({ kind: 'ball', x: ball.x, y: ball.y });
    ents.sort((u, v) => u.y - v.y);
    const screenPos = {}; if (ball.bk) { trail.push({ x: ball.x, y: ball.y }); if (trail.length > 14) trail.shift(); }
    // Estela amarilla del tiro súper
    if (ball.sp) { trail.push({ x: ball.x, y: ball.y }); if (trail.length > 22) trail.shift(); } else if (trail.length && !ball.bk) trail.shift();
    if (trail.length > 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const a = proj(trail[i - 1].x, trail[i - 1].y), b2 = proj(trail[i].x, trail[i].y), f = i / trail.length;
        ctx.strokeStyle = 'rgba(255,214,64,' + (0.15 + f * 0.8) + ')'; ctx.lineWidth = (3 + f * 14) * a.sc; ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 8 * a.sc); ctx.lineTo(b2.x, b2.y - 8 * b2.sc); ctx.stroke();
      }
      ctx.restore();
    }
    const you = view.you;
    // De quién se enseña el nombre: de todos si caben; si no, el tuyo, el de quien lleva el balón y los tres que tengas más cerca.
    const named = count <= 8 ? null : new Set([you, ball.owner]);
    if (named && me) s.p.map((p, i) => [Math.hypot(p.x - me.x, p.y - me.y), i]).sort((a, b) => a[0] - b[0]).slice(1, 4).forEach((q) => named.add(q[1]));
    for (const e of ents) {
      const o = proj(e.x, e.y);
      if (e.kind === 'player') screenPos[e.i] = o;
      if (e.kind === 'ball') {
        const r = 7.5 * o.sc * (0.4 + 0.6 * body);
        const C = typeof window !== 'undefined' ? window.Cosmetics : null;
        if (ball.owner >= 0) lastOwner = ball.owner;
        const look = (info[lastOwner] && info[lastOwner].customization) || {};
        if (C && look.trail && !(ball.owner >= 0) && speed > 60) { passTrail.push({ x: o.x, y: o.y - r - bz * o.sc }); if (passTrail.length > 14) passTrail.shift(); } else passTrail.shift();
        if (C && passTrail.length > 1) C.trail(ctx, look.trail, passTrail, o.sc * 0.8);
        ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 1, r * 1.2, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        const by = o.y - r - bz * o.sc;
        if (C && look.ball) { ctx.save(); ctx.translate(o.x, by); const drawn = C.ball(ctx, look.ball, r * 1.1, tNow); ctx.restore(); if (drawn) continue; }
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1c2633'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(o.x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1d2938'; ctx.beginPath();
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5 + tNow * 4, x = o.x + Math.cos(a) * r * 0.5, y = by + Math.sin(a) * r * 0.5; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fill();
        const bgl = ctx.createRadialGradient(o.x - r * 0.35, by - r * 0.4, r * 0.1, o.x, by, r); bgl.addColorStop(0, 'rgba(255,255,255,.55)'); bgl.addColorStop(0.55, 'rgba(255,255,255,0)'); bgl.addColorStop(1, 'rgba(20,40,90,.38)');
        ctx.fillStyle = bgl; ctx.beginPath(); ctx.arc(o.x, by, r, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      const k = o.sc * 0.98 * (e.kind === 'keeper' ? 0.45 + 0.55 * body : body);
      if (many && e.kind === 'player') { // un aro del color de su equipo; el tuyo, dorado
        const c = colors(e.p.side ? count / 2 : 0); ctx.strokeStyle = you === e.i ? '#ffd34d' : view.two === e.i ? '#5dc8ff' : c.c1; ctx.fillStyle = you === e.i ? 'rgba(255,211,77,.35)' : 'rgba(8,16,40,.28)'; ctx.lineWidth = Math.max(2, 3 * o.sc * body);
        ctx.beginPath(); ctx.ellipse(o.x, o.y, 27 * k, 10 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      let pinfo = e.info, face, run, flip = -1, ss = null, hasBall = 0, isYou = false;
      if (e.kind === 'keeper') {
        const cust = Object.assign({}, pinfo.customization || {});
        cust.identity = Object.assign({}, cust.identity || {}, { c1: '#ffd34d', c2: '#1b1f3a' });
        pinfo = Object.assign({}, pinfo, { customization: cust });
        face = e.side === 0 ? 1 : -1; run = Math.abs(e.vy) * 0.6;
      } else {
        face = e.p.f || 1; run = Math.hypot(e.p.vx || 0, e.p.vy || 0);
        if (s.su && s.su.i === e.i) ss = { k: 'soccer', ph: 'kick', n: 1, t: Math.min(1, s.su.t / s.su.d) * 0.72 };
        else if (e.p.kt > 0 && e.p.kk === 3) { flip = 1 - e.p.kt / BIKE.time; ss = { k: 'soccer', ph: 'kick', t: clamp(flip * 1.5, 0, 0.72) }; }
        else if (e.p.kt > 0) { const win = e.p.kk === 0 ? 0.32 : 0.4; ss = { k: 'soccer', ph: 'kick', t: (1 - e.p.kt / win) * 0.72 }; }
        hasBall = e.p.hasBall; isYou = you === e.i || view.two === e.i;
      }
      ctx.save();
      ctx.translate(o.x, o.y); ctx.scale(k, k);
      if (flip >= 0) { // chilena: sube, gira de espaldas y pega con la pierna por encima de la cabeza
        const up = Math.sin(Math.PI * Math.min(1, flip * 1.05)) * 74, e1 = (u) => u * u * (3 - 2 * u), turn = -face * (flip < 0.8 ? e1(flip / 0.8) * 2.15 : 2.15 * (1 - e1((flip - 0.8) / 0.2)));
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 26 - up * 0.12, 9 - up * 0.04, 0, 0, Math.PI * 2); ctx.fill(); ctx.translate(0, -52 - up); ctx.rotate(turn); ctx.translate(0, 52);
      } else if (s.pn && e.kind === 'keeper' && e.side !== s.pn.s && (s.pn.st === 'fly' || s.pn.st === 'done') && s.pn.d) { // estirada: vuela hacia el lado que ha elegido y cae
        const u = clamp(s.pn.st === 'fly' ? s.pn.t / PEN.fly : 1, 0, 1), fall = s.pn.st === 'done' ? clamp(s.pn.t / 0.35, 0, 1) : 0, up = Math.sin(u * 1.9) * 34 * (1 - fall); ctx.translate(0, -30 - up); ctx.rotate(s.pn.d * (e.side === 0 ? 1 : -1) * -1.15 * u); ctx.translate(0, 30);
      }
      ctx.translate(0, -FLOOR_Y);
      if (Li && Li.level && !many) for (const [d, al] of [[-1, 0.17], [1, 0.17], [-0.45, 0.13]]) { ctx.save(); ctx.translate(0, FLOOR_Y + 2); ctx.transform(1, 0, d * 2.2, 0.3, 0, 0); ctx.fillStyle = 'rgba(0,16,20,' + al + ')'; ctx.beginPath(); ctx.ellipse(d * 4, 30, 13, 44, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } // una sombra por foco
      const sprite = { x: 0, y: FLOOR_Y, vx: run * face, vy: 0, f: face, ss };
      if (RR && RR.drawPlayer) RR.drawPlayer(ctx, sprite, pinfo, tNow, { noTag: true, football: true, pose: RR.poseOf(e.kind === 'keeper' ? 'k' + e.side : e.i), mood: s.ph === 'over' && e.kind === 'player' && s.w != null ? (s.w === e.p.side ? 'joy' : 'sad') : '' });
      else { ctx.fillStyle = '#fff'; ctx.fillRect(-10, FLOOR_Y - 90, 20, 90); }
      ctx.restore();
      if (e.kind === 'player' && !view.clean && (!named || named.has(e.i))) {
        const nm = String(pinfo.name || ('J' + (e.i + 1))).replace(/\s*\(CPU\)/, '').slice(0, 12), ty = o.y - 112 * k;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 ' + Math.max(9, Math.round(11 * o.sc)) + 'px Arial';
        const look = pinfo.customization || {};
        if (typeof window !== 'undefined' && window.Cosmetics && (look.frame || look.title || look.ink || look.streak > 1)) { ctx.textBaseline = 'alphabetic'; window.Cosmetics.nameTag(ctx, nm, o.x, ty + 3, look, 0.85); ctx.textBaseline = 'middle'; }
        else {
          ctx.fillStyle = 'rgba(5,8,22,.7)'; const tw = ctx.measureText(nm).width + 10; ctx.beginPath(); ctx.roundRect(o.x - tw / 2, ty - 8, tw, 15, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText(nm, o.x, ty);
        }
        if (isYou) { ctx.fillStyle = you === e.i ? '#ffd34d' : '#5dc8ff'; ctx.beginPath(); ctx.moveTo(o.x - 6, ty - 14); ctx.lineTo(o.x + 6, ty - 14); ctx.lineTo(o.x, ty - 7); ctx.closePath(); ctx.fill(); }
        if (hasBall || e.p.m > 0) {
          const bw = 38 * o.sc * 0.8; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(o.x - bw / 2, o.y + 6 * o.sc, bw, 4);
          ctx.fillStyle = e.p.m >= 100 ? '#ffe27a' : '#74e7a5'; ctx.fillRect(o.x - bw / 2, o.y + 6 * o.sc, bw * clamp(e.p.m / 100, 0, 1), 4);
        }
        if (e.p.skillT > 0) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y, 30 * o.sc, 11 * o.sc, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
    drawGoal(-1, true); drawGoal(1, true);
    if (many && s.ph === 'play' && !supP) { // el balón está fuera de la pantalla: una flecha dice por dónde
      const q = proj(ball.x, ball.y), dir = q.x < 10 ? -1 : q.x > VW - 10 ? 1 : 0;
      if (dir) { const x = dir < 0 ? 26 : VW - 26, y = clamp(q.y, horizon + 30, VH - 60); ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#1c2633'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + dir * 14, y); ctx.lineTo(x - dir * 8, y - 13); ctx.lineTo(x - dir * 8, y + 13); ctx.closePath(); ctx.stroke(); ctx.fill(); }
    }

    if (cel && s.lg.sup) { // destello amarillo en la portería
      const gx = s.b && s.b.x > W / 2 ? RIGHT : LEFT, g0 = proj(gx, CENTER_Y), age = clamp((GOAL_T - (s.pt || 0)) * 2 / 0.7, 0, 1);
      const r = (40 + age * 260) * K, gr = ctx.createRadialGradient(g0.x, g0.y - 20 * K, 4, g0.x, g0.y - 20 * K, r);
      gr.addColorStop(0, 'rgba(255,255,220,' + (1 - age) + ')'); gr.addColorStop(0.35, 'rgba(255,214,64,' + (0.7 * (1 - age)) + ')'); gr.addColorStop(1, 'rgba(255,214,64,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH); ctx.restore();
    }
    if (supP) { // cinemática del súper: barras, rayos y frase
      const a = clamp(Math.min(su.t / 0.3, (su.d - su.t) / 0.3), 0, 1), bar = a * H * 0.09;
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
      const o = screenPos[su.i];
      if (o) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd34d';
        for (let i = 0; i < 24; i++) { const an = i / 24 * Math.PI * 2 + su.t, r0 = 90 + su.t * 20, r1 = r0 + 70 + (i % 3) * 40; ctx.globalAlpha = a * 0.45; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x + Math.cos(an) * r0, o.y - 60 + Math.sin(an) * r0); ctx.lineTo(o.x + Math.cos(an) * r1, o.y - 60 + Math.sin(an) * r1); ctx.stroke(); }
        ctx.restore();
        const nm = String((info[su.i] || {}).name || '').replace(/\s*\(CPU\)/, '').toUpperCase();
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.font = 'italic 900 34px Arial Black, Arial'; ctx.lineWidth = 7; ctx.strokeStyle = '#0a0d26'; ctx.fillStyle = '#ffd34d';
        ctx.strokeText('¡SÚPER TIRO!', VW / 2, VH * 0.2); ctx.fillText('¡SÚPER TIRO!', VW / 2, VH * 0.2);
        ctx.font = '800 16px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(nm, VW / 2, VH * 0.2 + 26); ctx.restore();
      }
    }
    // Cinemática de gol: barras, confeti y titular (la partida sigue en el estado 'scored')
    if (cel) {
      const bar = Math.min(1, (GOAL_T - (s.pt || 0)) * 2 / 0.3) * H * 0.075;
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
      for (let i = 0; i < 46; i++) {
        const sd = Math.sin(i * 91.7) * 43758.5453, rr = sd - Math.floor(sd), age = (GOAL_T - (s.pt || 0)) * 2;
        const px = VW * rr + Math.sin(age * 3 + i) * 20, py = -20 + ((age * 160 + i * 37) % (VH + 40));
        ctx.fillStyle = ['#ffd34d', '#fff', hex(pal0.c1, '#42b8ff'), hex(pal1.c1, '#ff596d')][i % 4]; ctx.fillRect(px, py, 5, 8);
      }
      const nm = String((info[s.lg.i] || {}).name || '').replace(/\s*\(CPU\)/, '');
      const pop = Math.min(1, (GOAL_T - (s.pt || 0)) * 2 / 0.25), sc2 = 1 + (1 - pop) * 0.8;
      ctx.save(); ctx.translate(VW / 2, VH * 0.2); ctx.scale(sc2, sc2); ctx.globalAlpha = Math.min(1, pop * 1.5);
      ctx.textAlign = 'center'; ctx.font = 'italic 900 52px Arial Black, Arial'; ctx.lineWidth = 8; ctx.strokeStyle = '#0a0d26'; ctx.fillStyle = '#ffd34d';
      const cry = s.lg.bike ? '¡GOLAZO DE CHILENA!' : '¡GOOOOL!'; if (s.lg.bike) ctx.font = 'italic 900 ' + Math.min(44, VW / 15) + 'px Arial Black, Arial';
      ctx.strokeText(cry, 0, 0); ctx.fillText(cry, 0, 0);
      ctx.font = '800 18px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(nm.toUpperCase(), 0, 30); ctx.restore();
    }
    if (s.pn && s.ph === 'play') drawPens(ctx, s, view, { proj, VW, VH, K, info, pal: [pal0, pal1] });
    if (typeof window !== 'undefined' && window.Xmas && window.Xmas.active()) window.Xmas.snow(ctx, tNow, VW, VH, 90, 0.8);
    if (RR) RR.fx.dust.length = 0;
    (s.p || []).forEach((p, i) => { const o = screenPos[i]; if (o && RR) RR.drawEmote(ctx, i, o.x, o.y - 128 * o.sc * body, 0.5 + 0.5 * body); });
    if (Li) Li.finish(ctx);
    if (view.clean) return; // solo la jugada, para los vídeos del anuncio
    if (view.replay) { RR.replayTag(ctx, tNow); return; }
    // Mismo marcador que el baloncesto.
    if (RR) { const hs = { p: s.p, sc: s.sc || [0, 0], t: Number.isFinite(s.tm) ? s.tm : 0, tr: !Number.isFinite(s.tm), ot: s.overtime, ph: s.ph }; RR.drawTension(ctx, hs); RR.drawHUD(ctx, hs, info, { football: true, sport: MOD.name ? MOD.name.toUpperCase() : '', t: tNow, you: view.you }); RR.viewIn(ctx); }
    ctx.save(); ctx.textBaseline = 'alphabetic';
    if (s.ph === 'countdown') {
      ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(0, 0, VW, VH);
      ctx.textAlign = 'center'; ctx.font = '900 62px Arial Black, Arial'; ctx.fillStyle = '#fff';
      ctx.fillText(Math.max(1, Math.ceil(s.pt)), VW / 2, VH / 2 + 20);
      if (MOD.name) { ctx.font = 'italic 800 ' + Math.min(27, VW / 21) + 'px "Barlow Condensed",Arial'; ctx.fillStyle = '#ffd34d'; ctx.fillText(MOD.text, VW / 2, VH / 2 + (many ? 122 : 66), VW - 30); }
      if (many) {
        ctx.font = '900 30px Arial Black, Arial'; ctx.fillStyle = '#ffd34d'; ctx.fillText(count / 2 + ' CONTRA ' + count / 2, VW / 2, VH / 2 - 62);
        if (me) { const c = colors(me.side ? count / 2 : 0), w = 210; ctx.fillStyle = c.c1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(VW / 2 - w / 2, VH / 2 + 46, w, 40, 12); ctx.fill(); ctx.stroke(); ctx.font = '900 18px Arial Black, Arial'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(5,8,22,.8)'; ctx.strokeText('TU EQUIPO', VW / 2, VH / 2 + 73); ctx.fillStyle = '#fff'; ctx.fillText('TU EQUIPO', VW / 2, VH / 2 + 73); }
      }
    }
    if (s.ph === 'over') {
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, VW, VH);
      ctx.textAlign = 'center'; ctx.font = '900 34px Arial Black, Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('FINAL DEL PARTIDO', VW / 2, VH / 2);
      if (s.pn) { const g = s.pn.l.map((l) => l.reduce((a, q) => a + q, 0)); ctx.font = 'italic 900 24px Arial Black, Arial'; ctx.fillStyle = '#ffd34d'; ctx.fillText('PENALTIS', VW / 2, VH / 2 + 38); ctx.fillText(g[0] + ' - ' + g[1], VW / 2, VH / 2 + 68); }
    }
    ctx.restore();
  }
  // La tanda en pantalla: puntos de cada equipo, dónde apuntas (solo lo ve quien chuta) y qué tiene que hacer cada uno.
  function drawPens(ctx, s, view, o) {
    const n = s.pn, { proj, VW, VH, K, info, pal } = o, font = (z) => 'italic 900 ' + z + 'px "Barlow Condensed",Arial', two = view.two >= 0, say = (t, x, y, z, c) => { ctx.font = font(z); ctx.lineWidth = z * 0.18; ctx.strokeStyle = '#0a0d26'; ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y); };
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; const clean = (i) => String((info[i] || {}).name || '').replace(/\s*\(CPU\)/, '').slice(0, 14);
    if (n.st === 'aim' && view.you === n.w && !two) {
      const g = proj(penGoal(n.s), n.a), b = proj(s.b.x, s.b.y), r = (13 + Math.sin(s.t * 7) * 2) * g.sc, y = g.y - 17 * g.sc; ctx.strokeStyle = 'rgba(255,211,77,.55)'; ctx.lineWidth = 3; ctx.setLineDash([7, 8]); ctx.beginPath(); ctx.moveTo(b.x, b.y - 8 * b.sc); ctx.lineTo(g.x, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(g.x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(g.x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    // Marcador de la tanda
    const tall = VH > VW, y0 = VH * (tall ? 0.17 : 0.185), len0 = Math.max(PEN.best, n.l[0].length, n.l[1].length), show = Math.min(5, len0), gap = 21, w = show * gap * 2 + 118; ctx.fillStyle = 'rgba(8,12,34,.86)'; ctx.beginPath(); ctx.roundRect(VW / 2 - w / 2, y0 - 17, w, 34, 17); ctx.fill(); say('PENALTIS', VW / 2, y0 + 1, 20, '#fff');
    for (const side of [0, 1]) for (let i = 0; i < show; i++) {
      const at = Math.max(0, len0 - show) + i, v = n.l[side][at], x = VW / 2 + (side ? 1 : -1) * (54 + (side ? i : show - 1 - i) * gap + gap / 2), now = n.s === side && at === n.l[side].length && n.st !== 'done'; ctx.beginPath(); ctx.arc(x, y0, 7, 0, Math.PI * 2); ctx.fillStyle = v === 1 ? '#3fe08a' : v === 0 ? '#ff4d5e' : 'rgba(255,255,255,.16)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = now ? '#ffd34d' : (pal[side] && pal[side].c1) || '#fff'; ctx.stroke();
    }
    const cy = VH * (tall ? 0.24 : 0.28);
    if (n.st === 'done') { const p = Math.min(1, n.t / 0.18), z = Math.min(54, VW / 11) * (1.6 - 0.6 * p); say(n.r === 'goal' ? '¡GOL!' : n.r === 'save' ? '¡PARADÓN!' : '¡FUERA!', VW / 2, cy + 14, z, n.r === 'goal' ? '#ffd34d' : n.r === 'save' ? '#7fe3ff' : '#ff8f9b'); }
    else if (n.st === 'aim') {
      const shoot = view.you === n.w, keep = view.you === n.k; say(two ? clean(n.w) : shoot ? '¡CHUTAS TÚ!' : keep ? '¡ERES EL PORTERO!' : clean(n.w), VW / 2, cy, 27, '#ffd34d');
      if (shoot || keep || two) say(shoot || two ? 'Arriba o abajo para apuntar y chuta' : 'Tírate arriba o abajo cuando chute, o quédate en el centro', VW / 2, cy + 26, Math.min(19, VW / 26), '#fff');
    }
    ctx.restore();
  }
  const FLOOR_Y = 470;

  const BOUNDS = [LEFT + 16, TOP + 16, RIGHT - 16, BOTTOM - 16]; // por dónde pueden ir los jugadores
  return { BOUNDS, W, H, DT, createGame, step, snapshot, setInput, newAI, aiStep, skipIntro, drawScene, MAX_PLAYERS, PEN, startPens, penWinner };
});
