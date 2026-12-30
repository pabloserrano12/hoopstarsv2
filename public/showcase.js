/* La vitrina: trofeos, récords y mejores clips, en tu ficha y en la de los demás.
   Los trofeos se sacan de lo que ya has hecho en el juego; aquí no se gana nada nuevo ni hay que hacer nada. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Showcase = Object.assign(factory(), root.Showcase);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // `goals`: cuánto hace falta para bronce, plata y oro.
  const TROPHIES = [
    { id: 'wins', icon: '🏆', name: 'Victorias', goals: [10, 50, 200] },
    { id: 'threes', icon: '🎯', name: 'Triples', goals: [25, 100, 500] },
    { id: 'dunks', icon: '🏀', name: 'Mates', goals: [15, 75, 300] },
    { id: 'blocks', icon: '✋', name: 'Tapones', goals: [15, 75, 300] },
    { id: 'career', icon: '🥇', name: 'Títulos de carrera', goals: [1, 3, 8] },
    { id: 'bosses', icon: '👾', name: 'Jefes vencidos', goals: [1, 4, 8] },
    { id: 'club', icon: '🛡️', name: 'Copas y ligas de club', goals: [1, 4, 10] },
    { id: 'clip', icon: '🎬', name: 'Clip de la semana', goals: [1, 2, 4] },
  ];
  const BY_ID = Object.fromEntries(TROPHIES.map((t) => [t.id, t])), METAL = ['', 'Bronce', 'Plata', 'Oro'];
  const tier = (t, n) => t.goals.filter((g) => n >= g).length;
  function collect(stats, progress) {
    const s = stats || {}, p = progress || {}, sum = (o) => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    return { wins: s.wins || 0, threes: s.threes || 0, dunks: s.dunks || 0, blocks: s.blocks || 0, career: sum(p.career && p.career.titles) + sum(p.career && p.career.old && !p.career.old.used && p.career.old.titles), bosses: Object.values(p.bosses || {}).filter((n) => n > 0).length, club: p.club ? (p.club.cups || 0) + (p.club.leagues || 0) : 0 };
  }
  return { TROPHIES, BY_ID, METAL, tier, collect };
});

if (typeof window !== 'undefined' && window.Game) (function () {
  const { app, $, esc, toast, api } = Game, { TROPHIES, METAL, tier, collect } = Showcase, ICON = { basketball: '🏀', football: '⚽', volley: '🏐', turbo: '🚙', race: '🏎️' }, PINS = 3;
  const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) || or; } catch (e) { return or; } };
  let clips = null, champ = 0, saved = '';
  const mine = () => ({ lv: Pass.level(app.pass), st: Object.assign({}, app.shop.stats), tr: Object.assign(collect(app.shop.stats, app.progress), champ ? { clip: champ } : {}), laps: read('hoopstars.racerec', {}), wall: Math.floor(Number(read('hoopstars.pared', 0))) || 0 });

  // ---- cómo se ve
  function html(d, own) {
    const got = TROPHIES.map((t) => ({ t, n: d.tr[t.id] || 0 })).map((x) => Object.assign(x, { k: tier(x.t, x.n) })), have = got.filter((x) => x.k).sort((a, b) => b.k - a.k), left = got.filter((x) => !x.k), list = own ? have.concat(left) : have;
    const cups = list.map(({ t, n, k }) => '<li class="k' + k + '"><i>' + t.icon + '</i><b>' + t.name + '</b><small>' + (k ? METAL[k] + ' · ' + n : n + ' de ' + t.goals[0]) + '</small></li>').join('');
    const laps = Cars.MAP_IDS.filter((m) => d.laps[m]).map((m) => '<li><span>Vuelta en ' + esc(Cars.MAPS[m].name) + '</span><b>' + Cars.clock(d.laps[m]) + '</b></li>').join(''), wall = d.wall ? '<li><span>Pared de voleibol</span><b>' + d.wall + '</b></li>' : '';
    const list3 = clips3(d.clips || [], own);
    return (window.Rank ? Rank.html(d.rank, own) : '') + '<h3>Trofeos <small>' + have.length + ' de ' + TROPHIES.length + '</small></h3>' + (cups ? '<ul class="sw-cups">' + cups + '</ul>' : '<p class="sw-none">Todavía no tiene trofeos.</p>') +
      (list3 ? '<h3>Mejores clips</h3><div class="sw-clips">' + list3 + '</div>' : '') +
      (laps || wall ? '<h3>Récords</h3><ul class="sw-recs">' + laps + wall + '</ul>' : own ? '<h3>Récords</h3><p class="sw-none">Tus mejores vueltas en las carreras y tu récord de la pared saldrán aquí.</p>' : '');
  }
  function clips3(l, own) {
    const one = (c) => '<div class="sw-clip s-' + c.sport + '"><button type="button" data-act="show-play" data-id="' + c.id + '" aria-label="Ver el clip"><i>' + ICON[c.sport] + '</i><u>▶</u></button><b>' + esc(c.name) + '</b>' + (own ? '<button type="button" class="sw-del" data-act="show-unpin" data-id="' + c.id + '" aria-label="Quitar de la vitrina">✕</button>' : '') + '</div>';
    return l.map(one).join('') + (own && l.length < PINS ? '<button type="button" class="sw-add" data-act="show-pick"><i>＋</i><b>Poner un clip</b></button>' : '');
  }
  let open = null; // la vitrina que se está viendo: { box, d, own }
  function fill(id, d, own) { const box = document.getElementById(id); if (!box) return; open = { d, own }; box.innerHTML = html(d, own); if (window.Icons) Icons.sweep(box); }
  // La tuya sale al momento con lo de este aparato; los clips llegan de la cuenta.
  async function own(id) {
    fill(id, Object.assign(mine(), { clips: clips || [], rank: Rank.mine() }), true); if (!app.account) return;
    try { const r = await api('account/show-mine', {}); clips = r.clips; champ = r.tr.clip || 0; Rank.set(r.rank); } catch (e) { return; } if (document.getElementById(id)) fill(id, Object.assign(mine(), { clips, rank: Rank.mine() }), true); save();
  }
  // Se manda a la cuenta solo cuando cambia algo.
  function save() { if (!app.account) return; const d = mine(), now = app.account.username + JSON.stringify(d); if (now === saved) return; saved = now; api('account/show-save', d).catch(() => { saved = ''; }); }
  Game.onLeave.push(() => setTimeout(save, 1500));
  let who = ''; setInterval(() => { const u = app.account ? app.account.username : ''; if (u !== who) { who = u; clips = null; champ = 0; saved = ''; if (u) setTimeout(save, 2000); } }, 3000);

  Object.assign(Game.acts, {
    'show-play': (el) => { const c = open && open.d.clips.find((q) => q.id === el.dataset.id); if (c) ClipsUI.show(c); },
    'show-pick': async () => {
      if (!app.account) return Game.askAccount('Para enseñar tus clips a los demás hace falta una cuenta.');
      await ClipsUI.ready(); const l = ClipsUI.list; if (!l.length) return toast('Aún no tienes clips. Guarda uno mientras juegas.');
      Game.showPanel('<div class="panel sw-pick"><h2>¿Qué clip pones?</h2><p>Lo verá quien abra tu ficha.</p><div class="cp-grid">' + l.map((c) => '<button type="button" class="cp-card" data-act="show-pin" data-id="' + c.id + '"><span class="cp-pic s-' + c.sport + '">' + (c.thumb ? '<img src="' + c.thumb + '" alt="">' : '<i>' + ICON[c.sport] + '</i>') + '</span><b class="cp-name">' + esc(c.name) + '</b></button>').join('') + '</div><button class="btn ghost" data-act="lobby-me">Volver</button></div>');
    },
    'show-pin': async (el) => { if (el.disabled) return; for (const b of document.querySelectorAll('.sw-pick .cp-card')) b.disabled = true; try { const r = await api('account/clip-pin', await ClipsUI.parcelOf(el.dataset.id)); clips = r.clips; toast('Clip puesto en tu vitrina.'); } catch (e) { toast(e.message || 'No se ha podido abrir el clip.'); } Game.acts['lobby-me'](); },
    'show-unpin': async (el) => { el.disabled = true; try { clips = (await api('account/clip-unpin', { id: el.dataset.id })).clips; } catch (e) { toast(e.message); } const box = el.closest('.sw-box'); if (box) fill(box.id, Object.assign(mine(), { clips: clips || [] }), true); },
  });
  Object.assign(Showcase, { fill, own, save });
})();
