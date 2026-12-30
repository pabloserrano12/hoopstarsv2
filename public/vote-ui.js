/* Votación del deporte del grupo: tarjetas grandes para votar y, al final, lo que ha salido. */
(function () {
  'use strict';
  const { app, $, esc, send, R } = Game, MIX = { icon: '🔀', name: 'Mixto' }, COLOR = { basketball: '#ff8a1a', football: '#16a65a', volley: '#e2a400', turbo: '#0fa3b1', race: '#1f5fe0', mix: '#8c46e0' };
  const of = (o) => (o === 'mix' ? MIX : typeof o === 'number' ? { icon: String(o), name: 'deportes' } : Sports.LIST[o]);
  let box = null, ends = 0, total = 1, step = '', shown = '', mine = [], timer = 0;
  const live = () => { const p = app.party, v = p && p.vote; if (!v || !v.who.includes(p.you)) return null; const me = p.members.find((m) => m.id === p.you); return me && me.busy ? null : v; };
  const TITLE = { sport: '¿A qué jugamos?', count: '¡Mixto! ¿Cuántos deportes?', which: '¿Qué deportes?' };
  const SUB = { sport: () => 'Vota el deporte. Puedes cambiar tu voto hasta que acabe.', count: () => 'Se jugará un partido o una ronda de cada uno.', which: (n) => (mine.length < n ? 'Se jugarán ' + n + '. ' + (n - mine.length === 1 ? 'Te queda 1 voto.' : 'Te quedan ' + (n - mine.length) + ' votos.') : 'Ya has usado tus ' + n + ' votos.') };
  function sync() {
    const v = live(); if (!v) { if (box) { box.remove(); box = null; clearInterval(timer); step = shown = ''; } return; }
    if (!box) { box = document.createElement('div'); box.id = 'voteBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'vtTitle'); document.body.append(box); box.addEventListener('click', click); timer = setInterval(tick, 200); }
    const fresh = v.step !== step; ends = performance.now() + v.left; if (fresh) { step = v.step; total = Math.max(1, v.left); mine = []; R.sfx(step === 'done' ? 'win' : 'ui'); }
    if (!fresh || step === 'done') mine = v.picks[app.party.you] || (step === 'done' ? [] : mine); paint(v, fresh); tick();
  }
  function paint(v, fresh) {
    const p = app.party, name = (id) => { const m = p.members.find((x) => String(x.id) === id); return m ? m.name : ''; }, by = (o) => Object.entries(v.picks).filter(([, l]) => l.includes(o)).map(([id]) => name(id)).filter(Boolean);
    let html;
    if (v.step === 'done') html = '<div class="vt-in done"><h2 id="vtTitle">' + (v.out.length > 1 ? 'Sale mixto' : 'Sale') + '</h2><div class="vt-out">' + v.out.map((o) => '<div style="--c:' + COLOR[o] + '"><i>' + of(o).icon + '</i><b>' + of(o).name + '</b></div>').join('') + '</div><p>' + (v.none ? 'Nadie ha votado, así que se ha elegido al azar.' : v.tie ? 'Había empate: se ha decidido al azar.' : '¡A jugar!') + '</p></div>';
    else {
      const max = Math.max(1, ...v.opts.map((o) => by(o).length)), voted = Object.values(v.picks).filter((l) => l.length >= v.n).length, stop = p.host === p.you || v.by === p.you;
      html = '<div class="vt-in"><h2 id="vtTitle">' + TITLE[v.step] + '</h2><p aria-live="polite">' + SUB[v.step](v.n) + '</p><div class="vt-time"><i></i></div><div class="vt-list n' + v.opts.length + '">' + v.opts.map((o) => { const l = by(o), on = mine.includes(o); return '<button type="button" data-v="' + o + '" aria-pressed="' + on + '" style="--c:' + (COLOR[o] || '#1b86ff') + '"><i>' + of(o).icon + '</i><b>' + of(o).name + '</b><span class="vt-bar"><u style="width:' + l.length / max * 100 + '%"></u></span><small>' + (l.length ? '<em>' + l.length + (l.length === 1 ? ' voto' : ' votos') + '</em>' + (l.length < 5 ? ' <span translate="no">' + l.map(esc).join(', ') + '</span>' : '') : 'Sin votos') + '</small></button>'; }).join('') + '</div><div class="vt-foot"><span>Han votado ' + Math.min(voted, v.of) + ' de ' + v.of + '</span><b id="vtLeft"></b>' + (stop ? '<button type="button" class="btn small ghost" data-stop>Cancelar</button>' : '') + '</div></div>';
    }
    if (html === shown) return; const at = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.v : null; box.innerHTML = shown = html; if (window.Icons) Icons.sweep(box);
    const el = at && box.querySelector('[data-v="' + at + '"]') || (fresh && box.querySelector('button')); if (el) el.focus({ preventScroll: true });
  }
  function tick() {
    if (!box) return; const left = Math.max(0, ends - performance.now()), bar = box.querySelector('.vt-time i'), n = $('#vtLeft'); if (bar) bar.style.transform = 'scaleX(' + Math.min(1, left / total) + ')'; if (n) n.textContent = Math.ceil(left / 1000) + ' s';
  }
  function click(e) {
    const v = live(); if (!v) return; if (e.target.closest('[data-stop]')) return send({ t: 'vote_stop' }); const el = e.target.closest('[data-v]'); if (!el || v.step === 'done') return;
    const o = v.step === 'count' ? +el.dataset.v : el.dataset.v, had = mine.includes(o); if (v.n === 1) mine = had ? [] : [o]; else if (had) mine = mine.filter((x) => x !== o); else if (mine.length < v.n) mine = [...mine, o]; else return Game.toast('Ya has usado tus ' + v.n + ' votos. Quita uno para cambiarlo.');
    R.sfx('ui'); v.picks = Object.assign({}, v.picks); if (mine.length) v.picks[app.party.you] = mine; else delete v.picks[app.party.you]; send({ t: 'vote', step: v.step, v: mine }); paint(v);
  }
  window.VoteUI = { sync };
})();
