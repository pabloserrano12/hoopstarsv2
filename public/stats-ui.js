/* Panel del dueño (código EST): quién entra, hasta dónde llega quien es nuevo, quién vuelve, a qué se juega y cómo de bien va.
   Los datos los junta visits.js en el servidor; aquí solo se pintan. */
(function () {
  'use strict';
  const { app, esc, toast, api, showPanel } = Game;
  const DEVICES = { movil: 'Móvil', tablet: 'Tablet', ordenador: 'Ordenador' };
  const KINDS = { duo: 'Dos en un aparato', online: 'JUGAR online', party: 'Grupo con amigos', career: 'Carrera', league: 'Liga de Copias', boss: 'Jefes finales', club: 'Mi Club', court: 'Pistas creadas', survival: 'Supervivencia', tourney: 'Torneo local', cpu: 'Contra la CPU', training: 'Entrenamiento' };
  const PLACES = { anuncio: 'Anuncio', intro: 'Intro', partido: 'En un partido', carrera: 'En una carrera', play: 'Portada', adventures: 'Aventuras', bosses: 'Jefes', career: 'Modo Carrera', circuits: 'Circuitos', clans: 'Clanes', clips: 'Clips', club: 'Mi Club', courts: 'Crear pistas', create: 'Crear', forge: 'Crear habilidad', friends: 'Amigos', group: 'Grupo', league: 'Liga', modes: 'Elegir modo', pass: 'Hoop Pass', player: 'Tienda', survival: 'Supervivencia', options: 'Ajustes' };
  const TABS = { resumen: 'Resumen', nuevos: 'Los nuevos', vuelven: 'Quién vuelve', juegan: 'Qué juegan', tienda: 'Tienda', bien: '¿Va bien?', gente: 'Jugadores', visitas: 'Visitas', resenas: 'Reseñas', denuncias: 'Denuncias', ideas: 'Ideas' };
  const SPANS = { week: '7 días', month: '30 días', total: 'Siempre' }, WITH_SPAN = ['nuevos', 'juegan', 'tienda', 'bien'];
  const WEEK = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  let data = null, tab = 'resumen', span = 'week', who1 = null;

  // ------------------------------------------------ piezas
  function placeName(p) {
    if (!p || p === '?') return 'Sin datos';
    if (p.length === 2) { try { return String.fromCodePoint(...[...p].map((c) => 127397 + c.charCodeAt(0))) + ' ' + new Intl.DisplayNames('es', { type: 'region' }).of(p); } catch (e) { return p; } }
    return 'Zona ' + p.split('/').pop().replace(/_/g, ' ');
  }
  const sourceName = (r) => (r === 'invitacion' ? 'Enlace de un amigo' : r === 'directo' ? 'Directo (sin saber de dónde)' : r);
  const sportName = (k) => Sports.LIST[Sports.of(k)].name, kindName = (k) => KINDS[k] || k, screenName = (k) => PLACES[k] || k;
  const itemName = (k) => { const it = Shop.BY_KEY[k]; return it ? Shop.CATS[it.cat].one + ' «' + it.name + '»' : k; };
  const spent = (s) => (s < 60 ? Math.round(s) + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min');
  const pct = (a, b) => (b ? Math.round((a || 0) / b * 100) : 0), part = (a, b) => (b ? pct(a, b) + '%' : '—');
  const group = (o, prefix) => Object.entries(o).filter(([k]) => k.startsWith(prefix)).map(([k, n]) => [k.slice(prefix.length), n]).sort((a, b) => b[1] - a[1]);
  const when = (t) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ago = (t) => { const d = Math.floor((data.now - t) / 86400000); return d < 1 ? 'hoy' : d === 1 ? 'hace 1 día' : 'hace ' + d + ' días'; };
  const who = (v) => esc(v.u || v.n) + (v.u && v.u === data.owner ? ' (tú)' : '');
  const num = (v, label, extra, cls) => '<div class="' + (cls || '') + '"><b>' + v + '</b><small>' + label + '</small>' + (extra || '') + '</div>';
  const nums = (...l) => '<div class="sv-nums">' + l.join('') + '</div>', note = (t) => '<p class="sv-note">' + t + '</p>', two = (a, b) => '<div class="sv-two"><div>' + a + '</div><div>' + b + '</div></div>';
  // Lista con barras: cada fila lleva su cantidad y su porcentaje.
  function list(rows, name) {
    const sum = rows.reduce((n, r) => n + r[1], 0), max = rows.length ? rows[0][1] : 1;
    return '<ul class="sv-list">' + (rows.slice(0, 9).map(([k, n]) => '<li><span>' + esc(name(k)) + '</span><b>' + n + ' <small>' + pct(n, sum) + '%</small></b><i><u style="width:' + n / max * 100 + '%"></u></i></li>').join('') || '<li>Todavía no hay datos</li>') + '</ul>';
  }
  // Proporciones: «a de b», cada una con su barra sobre el total.
  const rates = (rows, none) => '<ul class="sv-list">' + (rows.map(([name, a, b]) => '<li><span>' + esc(name) + '</span><b>' + pct(a, b) + '% <small>' + (a || 0) + ' de ' + b + '</small></b><i><u style="width:' + pct(a, b) + '%"></u></i></li>').join('') || '<li>' + (none || 'Todavía no hay datos') + '</li>') + '</ul>';
  const table = (head, rows, none) => '<div class="sv-scroll"><table class="tbl sv-log"><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr>' + (rows.join('') || '<tr><td colspan="' + head.length + '">' + (none || 'Todavía no hay datos') + '</td></tr>') + '</table></div>';
  const cells = (...l) => '<tr>' + l.map((x) => '<td>' + x + '</td>').join('') + '</tr>', person = (v) => '<button type="button" class="sv-who" data-act="stats-who" data-i="' + esc(v.i || '') + '" data-n="' + esc(v.n) + '">' + who(v) + '</button>';
  const bars = (days, get) => { const max = Math.max(1, ...days.map(get)); return '<div class="sv-bars">' + days.map((x) => '<div><span>' + (get(x) || '') + '</span><i style="height:' + get(x) / max * 72 + '%"></i><small>' + +x.day.slice(8) + '/' + +x.day.slice(5, 7) + '</small></div>').join('') + '</div>'; };

  // ------------------------------------------------ el camino de quien entra por primera vez
  const steps = (o) => [['Entran por primera vez', o['n:in']], ['Empiezan un partido', o['n:play']], ['Lo terminan', o['n:end']], ['Juegan otro', o['n:two']], ['Llegan a tres', o['n:three']]].map(([k, n]) => [k, n || 0]);
  function worst(o) { const s = steps(o); let bad = null; for (let i = 1; i < s.length; i++) { const lost = s[i - 1][1] - s[i][1]; if (lost > 0 && (!bad || lost > bad.lost)) bad = { lost, of: s[i - 1][1], from: s[i - 1][0], to: s[i][0], i }; } return bad; }
  const CURE = ['', 'Se van sin jugar: mira abajo en qué pantalla.', 'Dejan el primer partido a medias: quizá no entienden los controles o les va a tirones (mira «¿Va bien?»).', 'Terminan uno y se van: el final del partido tiene que dar ganas de otro.', 'Con dos partidos ya tienen bastante: faltan metas cortas.'];

  // ------------------------------------------------ consejos: lo más importante, en frases. Con pocos datos no se saca ninguna conclusión.
  function tips(d) {
    const w = d.week, b = d.before, m = d.month, out = [], W = w.people || 0, B = b.people || 0, P = d.players;
    if ((d.total.new || 0) < 10) out.push('🌱 Aún ha entrado poca gente para sacar conclusiones. Comparte el enlace y vuelve en unos días.');
    if (B >= 10) out.push(W > B * 1.1 ? '📈 Entra más gente que la semana pasada.' : W < B * 0.9 ? '📉 Entra menos gente que la semana pasada. Es buen momento para compartir el juego.' : '➡️ Entra más o menos la misma gente que la semana pasada.');
    const bad = worst(m); if ((m['n:in'] || 0) >= 8 && bad) out.push('🚧 Donde más nuevos pierdes: de «' + bad.from + '» a «' + bad.to + '» se van ' + bad.lost + ' de ' + bad.of + '. ' + CURE[bad.i]);
    if (P.count >= 10) { const p = pct(d.keep.day[0], d.keep.day[1]); if (d.keep.day[1] >= 8) out.push(p >= 30 ? '💙 El ' + p + '% de la gente vuelve otro día. ¡Engancha!' : '🔁 Solo vuelve otro día el ' + p + '% de la gente. Faltan motivos para entrar mañana.'); }
    if ((w.ended || 0) >= 10) { const p = pct(w.played, w.ended), top = group(w, 'w:')[0]; out.push(p >= 70 ? '✅ En el ' + p + '% de las visitas se juega al menos un partido.' : '🚪 En el ' + (100 - p) + '% de las visitas no se juega ningún partido' + (top ? ': donde más se van es en ' + screenName(top[0]) + '.' : '.')); }
    const done = (m['e:w'] || 0) + (m['e:l'] || 0), left = m['e:q'] || 0; if (done + left >= 15 && pct(left, done + left) >= 25) out.push('🏃 El ' + pct(left, done + left) + '% de los partidos se dejan a medias.');
    if (done >= 20) { const p = pct(m['e:w'], done); if (p >= 80) out.push('😴 Se gana el ' + p + '% de los partidos: puede que sea demasiado fácil.'); else if (p <= 35) out.push('😤 Solo se gana el ' + p + '% de los partidos: puede que sea demasiado difícil.'); }
    const slow = Object.keys(DEVICES).map((k) => { const n = group(m, 'f:' + k + ':'), all = n.reduce((s, x) => s + x[1], 0), low = (n.find((x) => x[0] === 'mal') || [0, 0])[1]; return [k, low, all]; }).filter((x) => x[2] >= 8 && x[1] / x[2] > 0.2)[0]; if (slow) out.push('🐌 Va a tirones en el ' + pct(slow[1], slow[2]) + '% de los partidos de ' + DEVICES[slow[0]].toLowerCase() + '.');
    if (d.oops.length) out.push('🐞 El juego ha dado ' + d.oops.reduce((n, e) => n + e.n, 0) + ' errores a alguien. Están en «¿Va bien?»: pásamelos y los arreglo.');
    if ((w.alone || 0) >= 3) out.push('🔎 ' + w.alone + ' veces alguien pulsó JUGAR esta semana y no encontró rival. Quedar a una hora con gente ayudaría.');
    const hot = best(d.heat); if (hot && hot.n >= 3) out.push('⏰ Cuando más entran es el ' + WEEK[hot.d] + ' sobre las ' + hot.h + ':00. Anuncia tus novedades un poco antes.');
    const friend = [m['rp:invitacion'] || 0, m['rn:invitacion'] || 0]; if (friend[1] >= 4) out.push('🤝 De los que llegan por el enlace de un amigo, juega el ' + pct(friend[0], friend[1]) + '%.');
    const kinds = group(w, 'k:').filter((k) => k[0] !== 'training'); if ((w.matches || 0) >= 10 && kinds.length) out.push('🏀 Lo que más se juega esta semana: ' + kindName(kinds[0][0]) + '.');
    if (d.cold.length) out.push('👋 Les vendría bien un mensaje tuyo: ' + d.cold.slice(0, 3).map((p) => p.u || p.n).join(', ') + (d.cold.length > 3 ? '…' : '') + '. Jugaban a menudo y llevan días sin entrar.');
    return out;
  }
  function best(heat) { let q = null; heat.forEach((row, d) => row.forEach((n, h) => { if (n && (!q || n > q.n)) q = { d, h, n }; })); return q; }

  // ------------------------------------------------ pestañas
  const DRAW = {
    resumen(d) {
      const T = d.total, w = d.week, b = d.before, today = d.days[13];
      const change = (k) => { const was = b[k] || 0, is = w[k] || 0; if (!was) return ''; const p = Math.round((is - was) / was * 100); return '<em class="' + (p > 0 ? 'up' : p < 0 ? 'down' : '') + '">' + (p > 0 ? '▲ ' + p : p < 0 ? '▼ ' + -p : '= 0') + '% que la anterior</em>'; };
      return nums(num(d.online.length, 'jugando ahora', '', 'live'), num(today.people, 'personas hoy', '<em>' + today.fresh + (today.fresh === 1 ? ' nueva' : ' nuevas') + '</em>'), num(today.matches, 'partidos hoy'), num(T.new || 0, 'personas en total'), num(T.peak || 0, 'récord a la vez'), num(T.accounts || 0, 'cuentas nuevas')) +
        '<h3>Qué significa y qué harías</h3><ul class="sv-tips">' + tips(d).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
        '<h3>Últimos 7 días</h3>' + nums(num(w.new || 0, 'personas nuevas', change('new')), num(w.visits || 0, 'visitas', change('visits')), num(w.matches || 0, 'partidos', change('matches')), num(w.visits ? spent((w.seconds || 0) / w.visits) : '—', 'por visita'), num(part(w.played, w.ended), 'de las visitas juega'), num(part(d.keep.day[0], d.keep.day[1]), 'vuelve otro día')) +
        '<h3>Personas cada día</h3>' + bars(d.days, (x) => x.people) + '<h3>Partidos cada día</h3>' + bars(d.days, (x) => x.matches);
    },
    nuevos(d, o) {
      const s = steps(o), all = s[0][1], bad = worst(o); if (!all) return note('Esto se empieza a medir con la gente nueva que entre desde ahora. Vuelve cuando haya entrado alguien.');
      const firsts = (o['n:firstw'] || 0) + (o['n:firstl'] || 0) + (o['n:firstq'] || 0);
      return '<h3>Hasta dónde llega quien entra por primera vez</h3><ol class="sv-road">' + s.map(([k, n], i) => '<li class="' + (bad && bad.i === i ? 'bad' : '') + '"><span>' + k + '</span><i><u style="width:' + pct(n, all) + '%"></u></i><b>' + n + ' <small>' + pct(n, all) + '%</small></b>' + (i && s[i - 1][1] > n ? '<em>se van ' + (s[i - 1][1] - n) + '</em>' : '') + '</li>').join('') + '</ol>' +
        (bad ? '<ul class="sv-tips"><li>🚧 Aquí pierdes más gente: ' + bad.to.toLowerCase() + '. ' + CURE[bad.i] + '</li></ul>' : '') +
        nums(num(o['n:waits'] ? spent(o['n:wait'] / o['n:waits']) : '—', 'hasta empezar a jugar'), num(part(o['a:learn'], all), 'acaba el tutorial'), num(part(o['a:skip'], all), 'se salta el tutorial'), num(part(o['n:acc'], all), 'crea cuenta el primer día')) +
        two('<h3>Cómo acaba su primer partido</h3>' + rates(firsts ? [['Lo gana', o['n:firstw'], firsts], ['Lo pierde', o['n:firstl'], firsts], ['Lo deja a medias', o['n:firstq'], firsts]] : []) + '<h3>Dónde se va quien no juega</h3>' + list(group(o, 'w:'), screenName),
          '<h3>De los que llegan, cuántos juegan</h3>' + rates(group(o, 'rn:').slice(0, 8).map(([k, n]) => [sourceName(k), o['rp:' + k] || 0, n])) + '<h3>Según el aparato (todas las visitas)</h3>' + rates(group(o, 'dn:').map(([k, n]) => [DEVICES[k] || k, o['dp:' + k] || 0, n])));
    },
    vuelven(d) {
      const k = d.keep, hot = best(d.heat), max = hot ? hot.n : 1;
      return nums(num(part(k.day[0], k.day[1]), 'vuelve otro día', '<em>' + k.day[0] + ' de ' + k.day[1] + '</em>'), num(part(k.week[0], k.week[1]), 'sigue tras una semana', '<em>' + k.week[0] + ' de ' + k.week[1] + '</em>'), num(d.players.back, 'han entrado más de una vez')) +
        note('En los juegos de navegador, que vuelva otro día 1 de cada 5 ya es bueno.') +
        '<h3>Según el día en que entraron por primera vez</h3>' + rates(k.by.filter((x) => x[1]).reverse().map(([day, n, back]) => [+day.slice(8) + '/' + +day.slice(5, 7), back, n])) +
        '<h3>Cuándo entran (hora de España)</h3><div class="sv-scroll"><div class="sv-heat" role="img" aria-label="Visitas por día y hora">' + d.heat.map((row, i) => '<b>' + WEEK[i].slice(0, 3) + '</b>' + row.map((n, h) => '<i title="' + WEEK[i] + ' a las ' + h + ':00 · ' + n + '" style="--n:' + (n / max).toFixed(2) + '">' + (n || '') + '</i>').join('')).join('') + '<b></b>' + Array.from({ length: 24 }, (_, h) => '<small>' + (h % 3 ? '' : h + 'h') + '</small>').join('') + '</div></div>' + (hot ? note('El mejor momento: ' + WEEK[hot.d] + ' a las ' + hot.h + ':00. Con las últimas 300 visitas.') : '') +
        '<h3>Jugaban a menudo y llevan días sin entrar</h3>' + table(['Quién', 'Última vez', 'Visitas', 'Partidos'], d.cold.map((p) => cells(person(p), ago(p.last), p.v, p.m)), 'Nadie: los que juegan a menudo siguen viniendo.');
    },
    juegan(d, o) {
      const w = o['e:w'] || 0, l = o['e:l'] || 0, q = o['e:q'] || 0, all = w + l + q, seen = Math.max(1, ...group(o, 's:').map((x) => x[1])), kinds = group(o, 'k:').filter((x) => x[0] !== 'training');
      return nums(num(part(o.played, o.ended), 'de las visitas juega'), num(o.visits ? ((o.matches || 0) / o.visits).toFixed(1).replace('.', ',') : '—', 'partidos por visita'), num(o['e:n'] ? spent(o['e:s'] / o['e:n']) : '—', 'dura un partido'), num(part(w, w + l), 'se ganan'), num(part(q, all), 'se dejan a medias'), num(o.alone || 0, 'veces sin encontrar rival')) +
        two('<h3>Tipo de partido</h3>' + list(group(o, 'k:'), kindName) + '<h3>¿Se gana mucho?</h3>' + rates(kinds.map(([k]) => [kindName(k), o['ew:' + k] || 0, (o['ew:' + k] || 0) + (o['el:' + k] || 0)]).filter((x) => x[2])) + '<h3>¿Se dejan a medias?</h3>' + rates(kinds.map(([k, n]) => [kindName(k), Math.min(n, o['eq:' + k] || 0), n]).filter((x) => x[1]), 'Ninguno'),
          '<h3>Deporte</h3>' + list(group(o, 'g:'), sportName) + '<h3>Deporte que se deja a medias</h3>' + rates(group(o, 'g:').map(([k, n]) => [sportName(k), Math.min(n, o['gq:' + k] || 0), n]).filter((x) => x[1]), 'Ninguno') + '<h3>Modos locos</h3>' + list(group(o, 'x:'), (k) => (Sim.MODES[k] ? Sim.MODES[k].name : k))) +
        '<h3>Qué pantallas se abren</h3><ul class="sv-list sv-cols">' + (Object.keys(PLACES).filter((k) => !['anuncio', 'intro', 'play', 'partido', 'carrera', 'group'].includes(k)).map((k) => [k, o['s:' + k] || 0]).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<li><span>' + PLACES[k] + '</span><b>' + n + ' <small>visitas</small></b><i><u style="width:' + n / seen * 100 + '%"></u></i></li>').join('')) + '</ul>' + note('Las de abajo del todo casi no se abren: o están escondidas o no interesan.');
    },
    tienda(d, o) {
      return nums(num(o.buys || 0, 'compras'), num((o.spent || 0).toLocaleString('es-ES'), 'monedas gastadas'), num(o.buys ? Math.round((o.spent || 0) / o.buys) : '—', 'monedas por compra'), num(part(o['s:player'], o.ended), 'de las visitas abre la tienda'), num(part(o['s:pass'], o.ended), 'abre el Hoop Pass'), num(o.plus || 0, 'quisieron el Pass Plus')) +
        two('<h3>Lo más comprado</h3>' + list(group(o, 'i:'), itemName), '<h3>Por tipo de cosa</h3>' + list(Object.entries(group(o, 'i:').reduce((s, [k, n]) => { const it = Shop.BY_KEY[k]; if (it) { const c = Shop.CATS[it.cat].name || Shop.CATS[it.cat].one; s[c] = (s[c] || 0) + n; } return s; }, {})).sort((a, b) => b[1] - a[1]), (k) => k) + '<h3>Boca a boca</h3>' + nums(num(o['a:share'] || 0, 'copiaron su enlace para un amigo'), num(o['rn:invitacion'] || 0, 'llegaron por un enlace')));
    },
    bien(d, o) {
      const levels = (prefix) => { const g = Object.fromEntries(group(o, prefix)), all = (g.bien || 0) + (g.regular || 0) + (g.mal || 0); return all ? [['Bien', g.bien || 0, all], ['Regular', g.regular || 0, all], ['Mal', g.mal || 0, all]] : []; };
      return nums(num((o.oops || 0), 'errores del juego', '', o.oops ? 'warn' : ''), num(o.drop || 0, 'cortes en pleno partido online'), num(part(o['l:bien'], group(o, 'l:').reduce((s, x) => s + x[1], 0)), 'online con buena señal')) +
        '<h3>¿Va fluido?</h3><div class="sv-three">' + Object.entries(DEVICES).map(([k, n]) => '<div><h4>' + n + '</h4>' + rates(levels('f:' + k + ':')) + '</div>').join('') + '</div>' + note('Bien: 50 fotogramas por segundo o más. Regular: entre 30 y 50. Mal: se ve a tirones.') +
        '<h3>Señal en los partidos online</h3>' + rates(levels('l:')) + note('Bien: responde en menos de 90 ms. Regular: hasta 180. Mal: más.') +
        '<h3>Errores del juego</h3>' + table(['Veces', 'Última', 'Dónde', 'Aparato', 'Qué pone'], d.oops.map((e) => cells(e.n, when(e.at), esc(screenName(e.w) || '—'), e.d.map((k) => DEVICES[k] || '').join(', '), '<code>' + esc(e.m) + '</code>')), 'Ninguno. ¡Bien!');
    },
    gente(d) {
      const p = d.players, T = d.total, fav = (v) => { const g = Object.entries(v.g || {}).sort((a, b) => b[1] - a[1])[0]; return g ? sportName(g[0]) : '—'; };
      return nums(num(p.count, 'personas con ficha'), num(p.back, 'han vuelto'), num(part(p.back, p.count), 'vuelve')) + note('Toca un nombre para ver todo lo que ha hecho.') +
        '<h3>Quién juega más</h3>' + table(['#', 'Quién', 'Rato total', 'Visitas', 'Días', 'Partidos', 'Gana', 'Prefiere', 'Última vez', 'Desde'], p.top.map((v, i) => cells(i + 1, person(v), spent(v.s), v.v, v.dd || '—', v.m, v.w && v.m ? pct(v.w, v.m) + '%' : '—', fav(v), when(v.last), esc(placeName(v.p))))) +
        two('<h3>De dónde son</h3>' + list(group(T, 'p:'), placeName), '<h3>Cómo llegan</h3>' + list(group(T, 'r:'), sourceName) + '<h3>Con qué juegan</h3>' + list(group(T, 'd:'), (k) => DEVICES[k] || k));
    },
    visitas(d) { return note('Toca un nombre para ver todo lo que ha hecho.') + visits(d.online.map((v) => [v, true]).concat(d.log.map((v) => [v, false]))); },
    resenas: (d) => Review.report(d, { num, who, when }), denuncias: (d) => Social.report(d, { num, who, when }), ideas: (d) => Plus.report(d, { num, who, when, list }),
  };
  const path = (v) => (v.r && v.r.length ? v.r.map(screenName).join(' → ') : screenName(v.w) || '—');
  const visits = (rows) => table(['Cuándo', 'Quién', 'Desde', 'Aparato', 'Rato', 'Partidos', 'Ganados', 'A medias', 'Por dónde ha pasado'], rows.map(([v, on]) => '<tr><td' + (on ? ' class="on">● Ahora' : '>' + when(v.at)) + '</td><td>' + person(v) + (v.f ? ' <mark>nuevo</mark>' : '') + '</td><td>' + esc(placeName(v.p)) + '</td><td>' + (DEVICES[v.d] || '') + '</td><td>' + spent(v.s) + '</td><td>' + v.m + '</td><td>' + (v.g || 0) + '</td><td>' + (v.q || 0) + '</td><td class="sv-path">' + esc(path(v)) + '</td></tr>'));
  // Todo lo de una persona: su ficha y sus visitas.
  function onePerson(d) {
    const mine = (v) => (who1.i && v.i ? v.i === who1.i : v.n === who1.n || (v.u && v.u === who1.n)), p = d.players.top.find(mine), log = d.online.filter(mine).map((v) => [v, true]).concat(d.log.filter(mine).map((v) => [v, false])), games = p && p.g ? Object.entries(p.g).sort((a, b) => b[1] - a[1]) : [];
    return '<button type="button" class="btn small" data-act="stats-who">← Volver</button><h3>' + esc(who1.n) + '</h3>' + (p ? nums(num(p.v, 'visitas'), num(p.dd || '—', 'días distintos'), num(spent(p.s), 'en total'), num(p.m, 'partidos'), num(p.m && p.w ? pct(p.w, p.m) + '%' : '—', 'gana'), num(p.q || 0, 'dejados a medias')) + note('Entró por primera vez el ' + when(p.first) + '. Última vez: ' + when(p.last) + '.') + (games.length ? '<h3>A qué juega</h3>' + list(games, sportName) : '') : '') + '<h3>Sus visitas</h3>' + visits(log);
  }

  // ------------------------------------------------ pintar
  function render() {
    const d = data; if (!d) return; const count = { ideas: d.ideas && d.ideas.total, resenas: d.reviews && d.reviews.total, denuncias: d.reports && d.reports.open, bien: d.oops.length };
    showPanel('<div class="panel stats-panel real-emoji"><h2>Visitas a tu juego</h2><div class="sv-tabs">' + Object.entries(TABS).map(([k, n]) => '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-act="stats-tab" data-tab="' + k + '">' + n + (count[k] ? ' (' + count[k] + ')' : '') + '</button>').join('') + '</div>' +
      (who1 ? onePerson(d) : (WITH_SPAN.includes(tab) ? '<div class="sv-span" role="group" aria-label="De cuándo">' + Object.entries(SPANS).map(([k, n]) => '<button type="button" class="' + (k === span ? 'on' : '') + '" aria-pressed="' + (k === span) + '" data-act="stats-span" data-span="' + k + '">' + n + '</button>').join('') + '</div>' : '') + DRAW[tab](d, d[span])) +
      '<div class="end-actions"><button class="btn" data-act="stats-refresh">Actualizar</button><button class="btn primary" data-act="close-modal">Cerrar</button></div></div>');
  }
  async function open() {
    if (!app.account) { toast('Inicia sesión con tu cuenta y vuelve a poner el código.'); return; }
    let d; try { d = await api('account/stats'); } catch (e) { toast(e.message); return; }
    if (d.claimed) toast('Listo: este panel es solo de tu cuenta.');
    data = d; who1 = null; render();
  }
  Object.assign(Game.acts, { 'stats-refresh': open, 'stats-tab': (el) => { tab = el.dataset.tab; who1 = null; render(); }, 'stats-span': (el) => { span = el.dataset.span; render(); }, 'stats-who': (el) => { who1 = el.dataset.n ? { n: el.dataset.n, i: el.dataset.i } : null; render(); } });
  window.Stats = { open, tips, steps, worst, show: (d) => { data = d; render(); } };
})();
