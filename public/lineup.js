/* Colocación de la gente en la sala: tú delante y en el centro, los demás a tu lado y, si sois muchos, en filas detrás.
   Lineup.place(n, ancho, alto) -> [{ x, y, h, row, room }] con los pies en (x, y); el primero eres tú. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Lineup = make(); })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const SHRINK = 0.88; // cada fila de atrás, un poco más pequeña
  function rows(n, wide) {
    const out = []; let left = n, cap = wide ? 5 : 3, r = 0;
    while (left > 0) { const k = Math.min(left, cap); out.push(k); left -= k; cap = Math.min(wide ? 10 : 7, cap + (wide && r === 0 ? 3 : 1)); r++; }
    return out;
  }
  function place(n, W, H) {
    // slim: lo que ocupa una persona a lo ancho respecto a su altura (en el móvil se juntan un poco)
    n = Math.max(1, Math.min(32, n | 0)); const slim = W > 560 ? 0.56 : 0.46, list = rows(n, W > 560), least = list.length > 4 ? 0.36 : 0.44;
    let deep = 0; for (let r = 1; r < list.length; r++) deep += Math.pow(SHRINK, r);
    let h = H / ((n > 1 ? 1.26 : 1.3) + deep * least); // 1,24: sitio para el gorro y el nombre
    list.forEach((k, r) => { h = Math.min(h, W * 0.97 / (Math.max(k, n > 1 ? 1.6 : 1) * slim * Math.pow(SHRINK, r) * (k > 3 ? 0.86 : 1))); });
    const step = deep ? Math.min(0.62, (H / h - 1.26) / deep) : 0; // si sobra altura, las filas se separan más
    const out = []; let y = H - h * (n > 1 ? 0.085 : 0.115), middle = list[0] % 2 === 1; // ¿hay alguien justo en el centro de la fila de delante?
    list.forEach((k, r) => {
      const hr = h * Math.pow(SHRINK, r), half = r > 0 && (k % 2 === 1) === middle; if (r) middle = !middle; // cada fila asoma por los huecos de la de delante
      const gap = Math.min(W * 0.97 / (k + (half ? 1 : 0)), hr * (r ? 0.66 : 0.72)); if (r) y -= step * hr;
      for (let i = 0; i < k; i++) {
        // Primera fila: yo en medio y los demás a un lado y a otro. Detrás: repartidos y centrados.
        const at = r ? i - (k - 1) / 2 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), shift = half ? gap / 2 : r || k % 2 ? 0 : -gap / 2, side = !r && i;
        out.push({ x: W / 2 + at * gap + shift, y: side ? y - hr * 0.035 : y, h: side ? hr * 0.92 : hr, row: r, room: gap });
      }
    });
    return out;
  }
  return { rows, place };
});
