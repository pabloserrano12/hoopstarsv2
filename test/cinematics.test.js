const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../public/sim.js');

function play(seed, scores, time) {
  const g = Sim.createGame({ duration: 30, countdown: 0.1 });
  const ai = [Sim.newAI(2), Sim.newAI(2)];
  let n = 0, frozenOk = true, kinds = [];
  while ((g.phase !== 'over' || g.overT < (g.cine ? g.cine.d + 1 : 3)) && n++ < 60 * 300) {
    if (scores && n === 10) { g.scores = scores.slice(); g.time = time; }
    for (let i = 0; i < 2; i++) Sim.aiStep(g, i, ai[i], Sim.DT);
    const t0 = g.time, frozen = g.cine && g.cine.k !== 'victory';
    Sim.step(g, Sim.DT);
    if (frozen && g.time !== t0) frozenOk = false;
    for (const e of g.ev) if (e.e === 'cine') kinds.push(e.k);
    g.ev = [];
  }
  return { g, frozenOk, kinds };
}

test('every completed match ends with a victory cinematic', () => {
  for (let i = 0; i < 10; i++) assert.ok(play().kinds.includes('victory'));
});
test('clock does not run during a pre-play cinematic', () => {
  for (let i = 0; i < 10; i++) assert.ok(play(i, [10, 10], 7).frozenOk);
});
test('dialogue banks exist for every personality', () => {
  for (const p of Sim.PERSONAS) for (const b of ['taunt', 'open', 'reply', 'react']) assert.ok(Sim.LINES[b][p].length >= 1);
});
