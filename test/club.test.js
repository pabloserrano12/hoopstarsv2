'use strict';
const test = require('node:test'), assert = require('node:assert');
const Club = require('../public/club.js'), Goals = require('../public/goals.js');
const season = (c, smart) => { let n = 0; while (Club.phase(c) !== 'end' && n++ < 20) { if (Club.phase(c) === 'sponsor') { assert.equal(Club.sponsor(c, 'fijo'), ''); continue; } if (smart) manage(c); assert.ok(Club.result(c, { sc: Club.simulate(c) })); }  assert.ok(c.end); assert.ok(c.cup.final && c.cup.semi.length === 2); return c.end; };
function manage(c) {
  c.mate = c.squad.slice().sort((a, b) => Club.fit(b) - Club.fit(a))[0].id;
  for (let i = 0; i < 40; i++) { const p = c.squad.slice().sort((a, b) => Club.overall(b) - Club.overall(a)).find((x) => Club.overall(x) < x.pot); if (!p) break; const k = Club.KEYS.slice().sort((a, b) => p[a] - p[b])[0]; if (Club.train(c, p.id, k)) break; }
  const best = c.market.slice().sort((a, b) => Club.overall(b) - Club.overall(a)).find((p) => Club.price(p) <= c.cash); if (best && Club.overall(best) > Math.min(...c.squad.map(Club.overall)) + 3) { if (c.squad.length >= 5) Club.sell(c, c.squad.slice().sort((a, b) => Club.overall(a) - Club.overall(b))[0].id); Club.sign(c, best.id); }
  for (const k of ['gym', 'stands', 'clinic', 'scouts']) if (c.cash > Club.BUILD[k].cost[c.build[k]] * 2) Club.upgrade(c, k);
}
test('una temporada entera: siete jornadas, clasificación, copa y siguiente año', () => {
  for (let s = 1; s < 40; s++) { const c = Club.create({ name: 'Prueba' }, s); season(c); assert.equal(c.res.length, 7); for (const d of c.res) assert.equal(new Set(d.flatMap((m) => [m.a, m.b])).size, 8); const t = Club.table(c); assert.equal(t.reduce((a, x) => a + x.w, 0), 28); const met = new Set(c.res.map((d) => d.find((m) => m.a === 0).b)); assert.equal(met.size, 7); assert.ok(Club.nextSeason(c)); assert.equal(c.season, 2); assert.equal(Club.phase(c), 'sponsor'); }
});
test('quien gestiona bien sube de división; quien no hace nada se queda', () => {
  let good = 0, lazy = 0, tops = 0; for (let s = 1; s <= 30; s++) { const a = Club.create({ name: 'A' }, s), b = Club.create({ name: 'B' }, s); for (let i = 0; i < 10; i++) { season(a, true); Club.nextSeason(a); season(b); Club.nextSeason(b); } good += a.div; lazy += b.div; if (a.div >= 4) tops++; }
  console.log('# división media tras 10 temporadas: con gestión ' + (good / 30).toFixed(1) + ', sin hacer nada ' + (lazy / 30).toFixed(1) + ', en la cima ' + tops); assert.ok(good / 30 > 2); assert.ok(good > lazy * 1.8);
});
test('dinero, plantilla y entrenamiento tienen límites', () => {
  const c = Club.create({ name: 'X' }, 5); c.cash = 0; assert.match(Club.sign(c, c.market[0].id), /faltan/); c.cash = 1e7; while (c.market.length) assert.equal(Club.sign(c, c.market[0].id), ''); assert.equal(c.squad.length, 8); assert.match(Club.upgrade({ build: { gym: 10 }, cash: 1 }, 'gym'), /máximo/);
  while (c.squad.length > 2) assert.equal(Club.sell(c, c.squad[0].id), ''); assert.match(Club.sell(c, c.squad[0].id), /al menos/); assert.ok(c.squad.some((p) => p.id === c.mate)); c.tp = 99; const p = c.squad[0]; for (let i = 0; i < 99; i++) Club.train(c, p.id, 'shoot'); assert.ok(Club.overall(p) <= p.pot && p.shoot <= Club.MAX_STAT);
});
test('se guarda y se recupera igual, y lo roto se descarta', () => {
  const c = Club.create({ name: '<b>Olé</b>', c1: 'rojo' }, 3); Club.sponsor(c, 'win'); for (let i = 0; i < 4; i++) Club.result(c, { sc: Club.simulate(c) }); const back = Goals.normalize({ club: JSON.parse(JSON.stringify(c)) }).club; assert.deepEqual(back, JSON.parse(JSON.stringify(c))); assert.ok(!c.name.includes('<'));
  assert.equal(Goals.normalize({}).club, null); assert.equal(Club.normalize({ v: 1, squad: [], teams: [] }), null); assert.ok(JSON.stringify(c).length < 9000);
});

// Una carrera solo simulando y gestionando bien. Devuelve temporadas y partidos hasta ganar la última liga.
function career(seed, max) { const c = Club.create({ name: 'Largo' }, seed); let games = 0; for (let y = 1; y <= max; y++) { games += 7; season(c, true); if (c.end.pos === 1 && c.div === Club.TOP) return { y, games, c }; Club.nextSeason(c); } return { y: Infinity, games, c }; }
test('en las tres últimas ligas todos los rivales pasan de 100', () => {
  assert.deepEqual(Club.DIVISIONS.slice(5).map((d) => d.name), ['Liga Galáctica', 'Liga Universal', 'Liga Multiuniversal']);
  for (let s = 1; s < 30; s++) for (let d = 4; d < Club.TOP; d++) { const c = Club.create({ name: 'X' }, s); c.div = d; c.end = { pos: 1, move: 1, prize: 0, cup: 0 }; Club.nextSeason(c); assert.equal(c.div, d + 1); assert.ok(c.teams.every((t) => t.ov > 100)); assert.ok(c.market.some((p) => Club.overall(p) > 100)); }
});
test('la Liga Multiuniversal no se gana en un rato: hacen falta cientos de partidos', () => {
  const r = [1, 2, 3, 4, 5, 6].map((s) => career(s * 7, 260)), y = r.map((x) => x.y).sort((a, b) => a - b); console.log('# temporadas hasta ganarla: ' + y.join(', ')); assert.ok(y[0] >= 50, 'la más rápida: ' + y[0]); assert.ok(y[2] < 260, 'pero se puede');
});
test('cada mejora cuesta bastante más que la anterior y hay diez niveles', () => {
  for (const b of Object.values(Club.BUILD)) { assert.equal(b.cost.length, 10); b.cost.slice(1).forEach((x, i) => assert.ok(x > b.cost[i] * 2)); for (let l = 0; l <= 10; l++) assert.ok(!/undefined/.test(b.show(l))); }
});
test('ganar la última liga la hace más difícil, y un club antiguo se conserva', () => {
  const c = Club.create({ name: 'X' }, 9); c.div = Club.TOP; Club.sponsor(c, 'fijo'); while (Club.phase(c) !== 'end') Club.result(c, { sc: [20, 5] }); assert.equal(c.myth, 1); const before = Club.DIVISIONS[Club.TOP].ov; Club.nextSeason(c); assert.equal(c.div, Club.TOP); assert.ok(c.teams.every((t) => t.ov >= before - 2 - 0)); assert.equal(Club.normalize(JSON.parse(JSON.stringify(c))).myth, 1);
  const old = JSON.parse(JSON.stringify(Club.create({ name: 'Viejo' }, 4))); delete old.myth; Object.assign(old, { div: 4, best: 4, cash: 3.5e6, cups: 7, leagues: 9, build: { stands: 4, gym: 4, clinic: 4, scouts: 4 } }); const n = Club.normalize(old); assert.deepEqual([n.div, n.cash, n.cups, n.leagues, n.myth, n.build.gym], [4, 3.5e6, 7, 9, 0, 4]);
});
