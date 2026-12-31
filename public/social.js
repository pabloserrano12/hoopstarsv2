/* Récords mundiales, denuncias y seguir a creadores. */
(function () {
  'use strict';
  const { app, $, esc, toast, api, R } = Game;

  // ------------------------------------------------ récords mundiales de un partido
  const KIND = { dunks: ['Mates', 'mates', 'mate'], threes: ['Triples', 'triples', 'triple'], blocks: ['Tapones', 'tapones', 'tapón'] };
  let recs = null;
  function loadRecords(done) { api('account/records').then((d) => { recs = d.records || {}; if (done) done(); }).catch(() => {}); }
  const day = (t) => new Date(t).toLocaleDateString(window.I18n && I18n.lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  function records() {
    if (!recs) return '';
    return '<section class="hub-panel wr"><h3>Récords mundiales <small>en un solo partido</small></h3><div class="wr-list">' + Object.entries(KIND).map(([k, n]) => {
      const r = recs[k]; return '<article class="' + (r ? '' : 'free') + '">' + (window.Scenes ? Scenes.badge(k) : '') + '<span>' + n[0] + '</span><b>' + (r ? r.n : '—') + '</b>' + (r ? '<p><strong translate="no">' + esc(r.who) + '</strong><small>contra <u translate="no">' + esc(r.vs.join(', ')) + '</u></small><small translate="no">' + r.sc[0] + '–' + r.sc[1] + ' · ' + day(r.at) + '</small></p>' : '<p><small>Sin dueño. ¡Puede ser tuyo!</small></p>') + '</article>';
    }).join('') + '</div><p class="acc-note">Valen los partidos online de baloncesto, sin modos locos y contra otra persona.</p></section>';
  }
  function record(m) { const n = KIND[m.k]; if (!n) return; if (recs) loadRecords(); toast('🌍 ' + I18n.t('¡Récord mundial!') + ' ' + m.who + ': ' + m.n + ' ' + I18n.t(m.n === 1 ? n[2] : n[1]) + ' ' + I18n.t('contra') + ' ' + m.vs.join(', ')); if (m.who === app.name) R.sfx('win'); }

  // ------------------------------------------------ denuncias: el motivo le llega al creador del juego
  const WHY = { insultos: 'Insulta o molesta', trampas: 'Hace trampas', nombre: 'Nombre ofensivo', perder: 'Se deja ganar o no juega', otro: 'Otra cosa' };
  let target = null, back = '';
  const flags = (info, you) => { const l = info.map((p, i) => ({ p, i })).filter((x) => x.i !== you && x.p.human !== false); return l.length && l.length < 4 ? '<p class="rp-row">' + l.map((x) => '<button type="button" class="rp-link" data-act="report-open" data-slot="' + x.i + '" data-name="' + esc(x.p.name) + '">🚩 <span>Denunciar a</span> <span translate="no">' + esc(x.p.name) + '</span></button>').join('') + '</p>' : ''; };
  function openReport(el) {
    target = el.dataset.slot != null ? { slot: +el.dataset.slot } : { id: +el.dataset.id }; const old = $('#reportBox'); if (old) old.remove(); back = document.activeElement;
    const box = document.createElement('div'); box.id = 'reportBox'; box.innerHTML = '<form class="panel rp" role="dialog" aria-modal="true" aria-labelledby="rpTitle"><h2 id="rpTitle"><span>Denunciar a</span> <span translate="no">' + esc(el.dataset.name || '') + '</span></h2><p>¿Qué ha pasado? Lo leerá el creador del juego. La otra persona no sabrá que has sido tú.</p><div class="rp-why">' + Object.entries(WHY).map(([k, n]) => '<label><input type="radio" name="why" value="' + k + '"><span>' + n + '</span></label>').join('') + '</div><textarea id="rpText" maxlength="300" rows="3" placeholder="Cuéntalo con tus palabras" aria-label="Cuéntalo con tus palabras"></textarea><div class="end-actions"><button class="btn primary">Enviar denuncia</button><button type="button" class="btn ghost" data-act="report-close">Cancelar</button></div></form>';
    document.body.appendChild(box); box.querySelector('input').focus();
  }
  function closeReport() { const b = $('#reportBox'); if (b) b.remove(); if (back && back.isConnected) back.focus(); }
  document.addEventListener('submit', (e) => {
    if (!e.target.closest('#reportBox')) return; e.preventDefault(); const why = e.target.querySelector('input:checked'), text = $('#rpText').value.trim(); if (!why) return toast('Elige un motivo.'); if (why.value === 'otro' && text.length < 4) return toast('Cuenta qué ha pasado.');
    e.target.querySelector('.primary').disabled = true; Game.send(Object.assign({ t: 'report', kind: why.value, text, where: app.screen === 'game' ? 'Partido' : 'Lobby' }, target));
  });
  document.addEventListener('keydown', (e) => { const b = $('#reportBox'); if (!b) return; if (e.key === 'Escape') { e.preventDefault(); closeReport(); } e.stopPropagation(); }, true);
  function sent(m) { if (m.error) { toast(m.error); const b = $('#reportBox .primary'); if (b) b.disabled = false; return; } closeReport(); toast('Denuncia enviada. Gracias por avisar.'); }
  function report(d, tools) {
    const v = d.reports || { total: 0, open: 0, list: [] };
    return '<div class="sv-nums">' + tools.num(v.open, 'sin mirar') + tools.num(v.total, 'en total') + '</div><ul class="px-ideas">' + (v.list.map((r) => '<li class="' + (r.done ? 'rp-done' : '') + '"><div><b>' + tools.who({ n: r.n, u: r.u }) + '</b><small>' + tools.when(r.at) + '</small></div><span>' + (WHY[r.k] || esc(r.k)) + (r.times > 1 ? ' · ' + r.times + ' denuncias' : '') + '</span>' + (r.t ? '<p translate="no">' + esc(r.t) + '</p>' : '') + '<div class="rp-by"><small>Lo cuenta ' + tools.who({ n: r.by, u: r.bu }) + (r.where ? ' · ' + esc(r.where) : '') + '</small><button type="button" class="btn small" data-act="report-done" data-id="' + esc(r.id) + '">' + (r.done ? 'Volver a pendiente' : '✓ Ya la he visto') + '</button></div></li>').join('') || '<li>Nadie ha denunciado a nadie.</li>') + '</ul>';
  }
  Object.assign(Game.acts, {
    'report-open': openReport, 'report-close': closeReport,
    'report-done': async (el) => { el.disabled = true; try { const r = await api('account/report-done', { id: el.dataset.id }), v = app.statsData.reports, x = v.list.find((q) => q.id === el.dataset.id); if (x) { x.done = r.done; v.open += r.done ? -1 : 1; } el.textContent = r.done ? 'Volver a pendiente' : '✓ Ya la he visto'; el.closest('li').classList.toggle('rp-done', !!r.done); } catch (e) { toast(e.message); } el.disabled = false; },
  });
  // ------------------------------------------------ seguir a creadores de pistas y circuitos
  const SEEN = 'hoopstars.siguiendo', seenAt = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch (e) { return {}; } }, onFollow = [];
  const fresh = (d, k) => (d && d.follow ? d.follow.filter((c) => c.at > (seenAt()[k] || 0)).length : 0);
  const followTab = (d, k) => { const n = fresh(d, k); return '<span>Siguiendo</span>' + (n ? ' <mark>' + n + '</mark>' : ''); };
  function seen(d, k) { if (!d) return; const o = seenAt(); o[k] = Math.max(0, ...(d.follow || []).map((c) => c.at)); try { localStorage.setItem(SEEN, JSON.stringify(o)); } catch (e) { /* sin guardar */ } }
  const noFollow = (d) => '<div class="hub-panel ct-empty"><h3>' + (d && d.following ? 'Aún no han publicado nada aquí' : 'Todavía no sigues a nadie') + '</h3><p>' + (d && d.following ? 'En cuanto lo hagan, aparecerá en esta pestaña.' : 'Abre algo que te guste y pulsa «Seguir». Lo nuevo que haga esa persona saldrá aquí.') + '</p></div>';
  const fansText = (n) => n + (n === 1 ? ' seguidor' : ' seguidores');
  const followBtn = (c) => (c.ck && !c.mine ? '<button class="btn small sc-follow' + (c.fol ? ' on' : '') + '" data-act="follow" data-ck="' + esc(c.ck) + '" data-on="' + (c.fol ? 1 : '') + '" data-name="' + esc(c.by) + '" aria-pressed="' + !!c.fol + '">' + (c.fol ? '✓ <span>Siguiendo a</span> ' : '＋ <span>Seguir a</span> ') + '<span translate="no">' + esc(c.by) + '</span> · <span>' + fansText(c.fans || 0) + '</span></button>' : '');
  Game.acts.follow = async (el) => {
    el.disabled = true; const { ck, name } = el.dataset, on = !el.dataset.on;
    try { const r = await api('account/follow', { ck, on }); el.outerHTML = followBtn({ ck, by: name, fol: r.fol, fans: r.fans }); R.sfx('ui'); toast(r.fol ? 'Verás lo nuevo que publique en la pestaña Siguiendo.' : 'Ya no sigues a esta persona.'); onFollow.forEach((f) => f()); } catch (e) { el.disabled = false; toast(e.message); }
  };
  window.Social = { followTab, seen, noFollow, followBtn, onFollow, loadRecords, records, record, flags, sent, report };
})();
