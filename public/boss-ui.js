/* Pantalla de los jefes finales y resultado de cada combate. */
(function () {
  'use strict';
  const { app, $, esc, toast, R } = Game;
  let pick = null;
  const save = () => app.progress.bosses, starHtml = (n) => '<span class="bs-stars" aria-label="' + n + ' de 3 estrellas">' + [1, 2, 3].map((i) => '<i class="' + (i <= n ? 'on' : '') + '">★</i>').join('') + '</span>';
  const infoOf = (b) => Bosses.setup(b, Game.myInfo()).foe;
  function first() { return Math.max(0, Math.min(Bosses.LIST.length - 1, Bosses.LIST.findIndex((b) => !save()[b.id]))); }
  function render() {
    const box = $('#bossBody'); if (!box) return;
    if (pick == null) { const f = Bosses.LIST.findIndex((b) => !save()[b.id]); pick = f < 0 ? 0 : f; }
    const b = Bosses.LIST[pick], open = Bosses.unlocked(save(), pick), won = save()[b.id] || 0, item = Pass.BY_KEY[b.item], total = Bosses.total(save());
    box.innerHTML = '<button class="back-link" type="button" data-menu-page="play">← Volver</button>' +
      '<section class="bs-hero' + (open ? '' : ' locked') + '" style="--bc:' + b.color + '"><canvas id="bossCv" width="460" height="460"></canvas><div class="bs-info"><span>JEFE ' + (pick + 1) + ' DE 10 · ' + Sim.VENUES[b.venue].toUpperCase() + '</span><h2>' + (open ? esc(b.name) : '¿?¿?¿?') + '</h2><p class="bs-tag">' + (open ? esc(b.tag) : 'Gana a ' + esc(Bosses.LIST[pick - 1].name) + ' para descubrirlo.') + '</p>' +
      (open ? starHtml(won) + '<p class="bs-tip"><b>Pista:</b> ' + esc(b.tip) + '</p><div class="bs-prize"><canvas id="bossItem" width="96" height="96"></canvas><div><b>' + esc(item.name) + '</b><small>' + (won ? 'Conseguido. Está en Mi jugador → Pase.' : 'Exclusivo, y además ' + Bosses.coinsOf(pick) + ' monedas') + '</small></div></div><button class="btn primary bs-go" data-act="boss-play">¡A POR ÉL!</button>' : '<p class="bs-tip">🔒 Bloqueado</p>') + '</div></section>' +
      '<div class="bs-row"><h3>' + total + ' de 30 estrellas</h3><small>' + (total >= 30 ? 'Tienes el título Cazajefes.' : 'Consigue las 30 y te llevas el título «Cazajefes».') + '</small></div>' +
      '<div class="bs-list">' + Bosses.LIST.map((x, i) => { const ok = Bosses.unlocked(save(), i); return '<button type="button" class="bs-card' + (i === pick ? ' on' : '') + (ok ? '' : ' locked') + '" style="--bc:' + x.color + '" data-act="boss-pick" data-i="' + i + '"><canvas class="bs-mini" width="150" height="150" data-i="' + i + '"></canvas><b>' + (ok ? esc(x.name) : '???') + '</b>' + starHtml(save()[x.id] || 0) + '</button>'; }).join('') + '</div>' +
      '<section class="hub-panel bs-rules"><h3>Cómo se gana</h3><ul><li>Cada canasta tuya le quita vida. Las suyas te quitan corazones.</li><li>Cuando avisa en rojo, apártate o salta: si te da, pierdes el balón.</li><li>★ por ganar, ★ por acabar con la mitad de los corazones y ★ por hacerlo antes de un minuto.</li></ul></section>';
    Cosmetics.icon($('#bossItem') || document.createElement('canvas'), item);
  }
  function drawBoss(cv, b, t, ok, scale) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.save(); const k = cv.height / 175 * (scale || 1), f = infoOf(b);
    c.translate(cv.width / 2, cv.height * 0.93); c.scale(-k / f.size, k / f.size); c.translate(0, -Sim.FLOOR); if (!ok) c.filter = 'brightness(0)';
    R.drawPlayer(c, { x: 0, y: Sim.FLOOR, vx: 0, vy: 0, f: 1, b: 0, sh: 0, st: 0, du: 0, fk: 0, dh: 0, sl: 0, sn: 0, sa: 0, m: 0 }, f, t, { noTag: true, apose: true }); c.restore();
  }
  function draw(t) {
    const cv = $('#bossCv'); if (cv && cv.offsetParent) drawBoss(cv, Bosses.LIST[pick], t, Bosses.unlocked(save(), pick));
    document.querySelectorAll('.bs-mini').forEach((m, i) => { if (!m.done || i === pick) { drawBoss(m, Bosses.LIST[i], i === pick ? t : 1, Bosses.unlocked(save(), i), 1.22); m.done = 1; } });
  }
  function play(i) {
    const b = Bosses.LIST[i]; if (!Bosses.unlocked(save(), i)) return;
    const s = Bosses.setup(b, Game.myInfo()); Game.hidePanel(); let hits = 0;
    Game.startLocal({ kind: 'boss', sport: 'basketball', size: 1, diff: 3, style: s.ai, boost: s.boost, venue: b.venue, opp: s.foe, rules: s.rules, world: s.world, time: s.time, countdown: 3.6, song: 'boss', label: 'Jefe final', setup: (g) => g.world.setBoss(g, b), onStep: (L, dt, ev) => { for (const e of ev) if (e.e === 'hurt') hits++; }, onEnd: (o, L) => finish(o, L, b, i, hits), onRestart: () => play(i) });
  }
  function finish(o, L, b, i, hits) {
    const g = L.g, next = Bosses.LIST[i + 1]; o.title = o.win ? '¡JEFE DERROTADO!' : g.time <= 0 ? 'SE ACABÓ EL TIEMPO' : 'TE HA PODIDO'; o.kicker = 'JEFE FINAL · ' + b.name.toUpperCase();
    if (o.win) {
      const n = Bosses.stars(b, g.scores[1], g.time), had = save()[b.id] || 0, coins = had ? Bosses.AGAIN : Bosses.coinsOf(i); save()[b.id] = Math.max(had, n); app.shop.coins += coins;
      let prize = ''; if (!had && !app.pass.owned.includes(b.item)) { app.pass.owned.push(b.item); prize = '<div class="bs-won"><canvas id="bossWon" width="96" height="96"></canvas><div><b>' + esc(Pass.BY_KEY[b.item].name) + '</b><small>¡Objeto exclusivo! Póntelo en Mi jugador.</small></div></div>'; }
      if (Bosses.total(save()) >= 30 && !app.pass.owned.includes('title:hunter')) { app.pass.owned.push('title:hunter'); toast('🏆 Título conseguido: Cazajefes'); }
      Game.saveProfile(); o.extra = '<div class="bs-end">' + starHtml(n) + '<p>+' + coins + ' monedas' + (n < 3 ? ' · ' + (g.scores[1] > b.hearts / 2 ? 'Otra estrella si recibes menos canastas' : 'Otra estrella si acabas antes de un minuto') : ' · ¡Perfecto!') + '</p>' + prize + '</div>';
      setTimeout(() => { const cv = $('#bossWon'); if (cv) Cosmetics.icon(cv, Pass.BY_KEY[b.item]); }, 60);
      o.actions = (next ? '<button class="btn primary" data-act="boss-next" data-i="' + (i + 1) + '">Siguiente jefe →</button>' : '') + '<button class="btn" data-act="boss-open">Ver los jefes</button>'; if (next) pick = i + 1;
    } else { const B = g.world.boss; o.extra = '<div class="bs-end"><p>Le quedaba un <b>' + Math.round(B.hp / B.max * 100) + ' %</b> de vida' + (hits ? ' y te ha dado ' + hits + (hits === 1 ? ' vez' : ' veces') : '') + '.</p><p class="bs-tip"><b>Pista:</b> ' + esc(b.tip) + '</p></div>'; o.actions = '<button class="btn primary" data-act="boss-next" data-i="' + i + '">Otra vez</button><button class="btn" data-act="boss-open">Ver los jefes</button>'; }
  }
  Object.assign(Game.acts, { 'boss-pick': (el) => { pick = +el.dataset.i; render(); const h = $('.bs-hero'); if (h && h.getBoundingClientRect().top < 0) h.scrollIntoView({ behavior: 'smooth' }); }, 'boss-play': () => play(pick), 'boss-next': (el) => play(+el.dataset.i), 'boss-open': () => { Game.exitToMenu(); Game.setMenuPage('bosses'); } });
  Game.pages.bosses = { render, draw, song: 'boss' }; Game.playBoss = play; void first;
})();
