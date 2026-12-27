/* Escultor: convierte figuras matemáticas (elipsoides, tubos, cajas, contornos...) en mallas 3D suaves.
   Cada «parte» es una lista de figuras que se funden entre sí como si fueran de arcilla. Solo cálculo: sin DOM ni WebGL,
   para poder probarlo en Node. Ejes: x a los lados, y hacia arriba (suelo en 0), z hacia delante. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sculpt = factory();
})(this, function () {
  'use strict';
  const { sqrt, abs, max, min, hypot, sin, cos, floor, ceil } = Math;

  // ------------------------------------------------ giros: [rx, ry, rz] en radianes -> matriz inversa (por filas)
  function spin(r) {
    if (!r) return null;
    const [a, b, c] = r, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
    // M = Rz·Ry·Rx ; se guarda la traspuesta, que es la inversa
    return [cc * cb, sc * cb, -sb, cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa, cc * sb * ca + sc * sa, sc * sb * ca - cc * sa, cb * ca];
  }
  const local = (f) => { const { c, m } = f; return m ? (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return f.d(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z); } : (x, y, z) => f.d(x - c[0], y - c[1], z - c[2]); };
  function prim(c, bound, d, o) {
    o = o || {};
    const f = { c, m: spin(o.r), d, bound, col: o.col, mat: o.mat, sub: !!o.sub, k: o.k, soft: o.soft };
    f.at = local(f);
    if (o.cut) { const [nx, ny, nz, w] = o.cut, g = f.at; f.at = (x, y, z) => max(g(x, y, z), nx * x + ny * y + nz * z - w); }
    return f;
  }

  // ------------------------------------------------ figuras
  // Elipsoide de centro c y radios r.
  function ball(c, r, o) {
    const [a, b, e] = typeof r === 'number' ? [r, r, r] : r, a2 = a * a, b2 = b * b, e2 = e * e, least = min(a, b, e);
    return prim(c, max(a, b, e), a === b && b === e ? (x, y, z) => sqrt(x * x + y * y + z * z) - a : (x, y, z) => {
      const k0 = sqrt(x * x / a2 + y * y / b2 + z * z / e2); if (k0 < 1e-4) return -least;
      return k0 * (k0 - 1) / sqrt(x * x / (a2 * a2) + y * y / (b2 * b2) + z * z / (e2 * e2));
    }, o);
  }
  // Tubo de a hasta b con un radio en cada punta.
  function limb(a, b, r1, r2, o) {
    if (r2 == null) r2 = r1;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-6, rr = r1 - r2, a2 = max(1e-6, l2 - rr * rr), il2 = 1 / l2;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], ox = mid[0] - a[0], oy = mid[1] - a[1], oz = mid[2] - a[2];
    return prim(mid, sqrt(l2) / 2 + max(r1, r2), (x, y, z) => {
      x += ox; y += oy; z += oz;
      const yy = x * bx + y * by + z * bz, zz = yy - l2, u = x * l2 - bx * yy, v = y * l2 - by * yy, w = z * l2 - bz * yy, x2 = u * u + v * v + w * w, y2 = yy * yy * l2, z2 = zz * zz * l2, k = (rr < 0 ? -1 : 1) * rr * rr * x2;
      if ((zz < 0 ? -1 : 1) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
      if ((yy < 0 ? -1 : 1) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
      return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    }, o);
  }
  // Tubo por varios puntos, con curva suave.
  function tube(pts, r0, r1, o, n) {
    const out = [], q = (i) => pts[max(0, min(pts.length - 1, i))], N = (pts.length - 1) * (n || 4), P = [];
    for (let i = 0; i <= N; i++) { const s = i / N * (pts.length - 1), j = min(pts.length - 2, floor(s)), t = s - j, a = q(j - 1), b = q(j), c = q(j + 1), d = q(j + 2); P.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); }
    const rad = typeof r0 === 'function' ? r0 : (u) => r0 + ((r1 == null ? r0 : r1) - r0) * u;
    for (let i = 0; i < N; i++) out.push(limb(P[i], P[i + 1], rad(i / N), rad((i + 1) / N)));
    // Es una sola figura: así no salen bultos en las uniones.
    const mid = [0, 1, 2].map((e) => (Math.min(...P.map((v) => v[e])) + Math.max(...P.map((v) => v[e]))) / 2), bound = max(...out.map((f) => hypot(f.c[0] - mid[0], f.c[1] - mid[1], f.c[2] - mid[2]) + f.bound));
    return prim(mid, bound, (x, y, z) => { x += mid[0]; y += mid[1]; z += mid[2]; let d = 1e9; for (let i = 0; i < N; i++) d = min(d, out[i].at(x, y, z)); return d; }, o);
  }
  // Caja de medio tamaño h y esquinas redondeadas.
  function box(c, h, rd, o) {
    rd = rd || 0.4; const a = h[0] - rd, b = h[1] - rd, e = h[2] - rd;
    return prim(c, hypot(h[0], h[1], h[2]), (x, y, z) => { const u = abs(x) - a, v = abs(y) - b, w = abs(z) - e, p = max(u, 0), q = max(v, 0), s = max(w, 0); return sqrt(p * p + q * q + s * s) + min(max(u, v, w), 0) - rd; }, o);
  }
  // Aro tumbado: radios R (x) y Rz (z), grosor r y altura ry.
  function ring(c, R, r, o) {
    const Rz = (o && o.rz) || R, ry = (o && o.ry) || r, k = r / ry;
    return prim(c, max(R, Rz) + max(r, ry), (x, y, z) => { const l = sqrt(x * x + z * z * (R / Rz) * (R / Rz)) - R; return (sqrt(l * l + y * y * k * k) - r) * min(1, ry / r, Rz / R); }, o);
  }
  // Cono cortado en vertical: medio alto h, radio abajo r1 y arriba r2.
  function cone(c, h, r1, r2, rd, o) {
    rd = rd || 0.3; const H = max(0.05, h - rd), A = max(0.01, r1 - rd), B = max(0.01, r2 - rd), k2x = B - A, k2y = 2 * H, kk = k2x * k2x + k2y * k2y;
    return prim(c, hypot(h, max(r1, r2)), (x, y, z) => {
      const q = sqrt(x * x + z * z), cx = q - min(q, y < 0 ? A : B), cy = abs(y) - H, t = max(0, min(1, ((B - q) * k2x + (H - y) * k2y) / kk)), bx = q - B + k2x * t, by = y - H + k2y * t;
      return (bx < 0 && cy < 0 ? -1 : 1) * sqrt(min(cx * cx + cy * cy, bx * bx + by * by)) - rd;
    }, o);
  }
  // Contorno plano (lista de puntos) con grosor: alas, estrellas, orejas, rayos...
  function slab(c, pts, th, rd, o) {
    rd = rd || 0.3; const n = pts.length, X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), h = max(0.02, th - rd);
    return prim(c, hypot(max(...pts.map((p) => hypot(p[0], p[1]))), th) + rd, (x, y, z) => {
      let d = (x - X[0]) * (x - X[0]) + (y - Y[0]) * (y - Y[0]), s = 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ex = X[j] - X[i], ey = Y[j] - Y[i], wx = x - X[i], wy = y - Y[i], t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9))), bx = wx - ex * t, by = wy - ey * t;
        d = min(d, bx * bx + by * by);
        const a = y >= Y[i], b = y < Y[j], e = ex * wy > ey * wx; if ((a && b && e) || (!a && !b && !e)) s = -s;
      }
      const u = s * sqrt(d), w = abs(z) - h, p = max(u, 0), q = max(w, 0);
      return min(max(u, w), 0) + sqrt(p * p + q * q) - rd;
    }, o);
  }
  const star = (r, n, k, a) => Array.from({ length: (n || 5) * 2 }, (_, i) => { const q = Math.PI / 2 + (a || 0) + i * Math.PI / (n || 5), l = i % 2 ? r * (k || 0.48) : r; return [cos(q) * l, sin(q) * l]; });
  const both = (f) => [f(-1), f(1)].flat(); // lo mismo a izquierda y derecha

  // ------------------------------------------------ distancia a una parte entera
  function field(list, part) {
    const add = list.filter((f) => !f.sub && !f.free), sub = list.filter((f) => f.sub), free = list.filter((f) => f.free), K = part.k == null ? 0.6 : part.k, disp = part.disp, cut = part.cut;
    return (x, y, z) => {
      let d = 1e9;
      for (let i = 0; i < add.length; i++) { const e = add[i].at(x, y, z), k = add[i].k == null ? K : add[i].k, h = k - abs(d - e); d = h > 0 ? min(d, e) - h * h / (4 * k) : min(d, e); }
      for (let i = 0; i < sub.length; i++) { const e = -sub[i].at(x, y, z), k = sub[i].k == null ? K : sub[i].k, h = k - abs(d - e); d = h > 0 ? max(d, e) + h * h / (4 * k) : max(d, e); }
      // Las figuras «free» se unen después de los recortes: una melena no se corta con la línea del pelo.
      for (let i = 0; i < free.length; i++) { const e = free[i].at(x, y, z), k = free[i].k == null ? K : free[i].k, h = k - abs(d - e); d = h > 0 ? min(d, e) - h * h / (4 * k) : min(d, e); }
      if (disp) d += disp(x, y, z);
      if (cut) for (let i = 0; i < cut.length; i++) d = max(d, cut[i][0] * x + cut[i][1] * y + cut[i][2] * z - cut[i][3]);
      return d;
    };
  }
  const rgb = (h) => { const v = parseInt(String(h).slice(1), 16) || 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };

  // Cuerpo aproximado: da sombra suave donde las partes se juntan (bajo la barbilla, en la axila...).
  const occl = [ball([0, 86, 0], [13.6, 14, 13.4]), ball([0, 57, 0], [11.5, 13, 7.6]), ball([0, 44, 0], [10, 6, 7.4])];

  /* Malla de una parte por «surface nets»: { list, col, mat, bone, cell, k, disp, cut }.
     Devuelve datos sueltos (posición, normal, color, material, huesos, oclusión) listos para juntar. */
  const B = 6;
  function mesh(part) {
    const list = [part.list].flat(9).filter(Boolean), h = part.cell || 0.62, pad = (part.k || 0.6) + h * 2;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const f of list) if (!f.sub) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], f.c[i] - f.bound - pad); hi[i] = max(hi[i], f.c[i] + f.bound + pad); }
    const nb = [0, 1, 2].map((i) => max(1, ceil((hi[i] - lo[i]) / (h * B)))), nx = nb[0] * B + 1, ny = nb[1] * B + 1, nz = nb[2] * B + 1;
    const grid = new Float32Array(nx * ny * nz).fill(9), sx = 1, sy = nx, sz = nx * ny, half = h * B / 2, diag = half * 1.7321, reach = diag * 1.25 + (part.k || 0.6) + (part.amp || 0);
    const live = [];
    // Por bloques: los que quedan lejos de la superficie no se calculan, y en cada uno solo cuentan las figuras cercanas.
    for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const cx = lo[0] + (bx * B + B / 2) * h, cy = lo[1] + (by * B + B / 2) * h, cz = lo[2] + (bz * B + B / 2) * h;
      const near = list.filter((f) => hypot(f.c[0] - cx, f.c[1] - cy, f.c[2] - cz) < f.bound + diag + pad);
      if (!near.some((f) => !f.sub)) continue;
      const F = field(near, part), mid = F(cx, cy, cz); if (abs(mid) > reach + (mid < 0 ? 0 : min(4, mid * 0.35))) { if (mid < 0) for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const at = (bx * B + i) + (by * B + j) * sy + (bz * B + k) * sz; if (grid[at] === 9) grid[at] = -9; } continue; }
      live.push([bx, by, bz, F, near]);
      for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) grid[(bx * B + i) + (by * B + j) * sy + (bz * B + k) * sz] = F(lo[0] + (bx * B + i) * h, lo[1] + (by * B + j) * h, lo[2] + (bz * B + k) * h);
    }
    const pos = [], nrm = [], col = [], mat = [], bone = [], idx = [], vid = new Int32Array(grid.length).fill(-1), base = rgb(part.col || '#ffffff'), M = part.mat || [0.6, 0, 0, 0];
    const add = list.filter((f) => !f.sub), tint = add.some((f) => f.col || f.mat), bf = typeof part.bone === 'function' ? part.bone : null, fixed = [part.bone || 0, part.bone || 0, 1], e = h * 0.4;
    const all = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
    const EDGE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [bx, by, bz, F, near] of live) for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const gx = bx * B + i, gy = by * B + j, gz = bz * B + k, at = gx + gy * sy + gz * sz; let mask = 0;
      for (let q = 0; q < 8; q++) if (grid[at + all[q]] < 0) mask |= 1 << q;
      if (mask === 0 || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of EDGE) { if ((mask >> a & 1) === (mask >> b & 1)) continue; const u = grid[at + all[a]], v = grid[at + all[b]], t = u / (u - v); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      x = lo[0] + (gx + x / n) * h; y = lo[1] + (gy + y / n) * h; z = lo[2] + (gz + z / n) * h;
      let a, b, c, d, l, gX, gY, gZ;
      const grad = () => { a = F(x + e, y - e, z - e); b = F(x - e, y - e, z + e); c = F(x - e, y + e, z - e); d = F(x + e, y + e, z + e); gX = a - b - c + d; gY = -a - b + c + d; gZ = -a + b - c + d; l = hypot(gX, gY, gZ) || 1; gX /= l; gY /= l; gZ /= l; };
      grad(); const off = max(-h * 0.45, min(h * 0.45, F(x, y, z) * 0.9)); x -= gX * off; y -= gY * off; z -= gZ * off; grad();
      vid[at] = pos.length / 3; pos.push(x, y, z); nrm.push(gX, gY, gZ);
      // Oclusión: cuánto espacio libre queda por delante de este punto.
      let ao = 0; for (const [s, w] of [[1.2, 0.3], [3, 0.3], [6, 0.24]]) { const px = x + gX * s, py = y + gY * s, pz = z + gZ * s; let q = F(px, py, pz); if (part.occ !== false) for (const f of occl) q = min(q, f.at(px, py, pz) + 1); ao += w * max(0, min(1, 1 - q / s)); }
      ao = max(0.25, 1 - ao);
      let C = base, m = M;
      if (tint) { let best = 1e9; const dd = near.map((f) => (f.sub ? 1e9 : f.at(x, y, z))); for (const q of dd) best = min(best, q); let r = 0, g = 0, bl = 0, w = 0; near.forEach((f, q) => { if (f.sub) return; const s = Math.exp(-(dd[q] - best) / (f.soft || 0.12)); if (s < 0.01) return; const cc = f.col ? rgb(f.col) : base; r += cc[0] * s; g += cc[1] * s; bl += cc[2] * s; w += s; if (dd[q] === best && f.mat) m = f.mat; }); C = [r / w, g / w, bl / w]; }
      if (part.paint) { const v = part.paint(x, y, z, C, gX, gY, gZ); if (v) C = v; }
      col.push(C[0], C[1], C[2], ao * 255); mat.push(m[0] * 255, m[1] * 255, m[2] * 255, m[3] || 0);
      const q = bf ? bf(x, y, z) : fixed; bone.push(q[0], q[1], q[2] * 255, 0);
    }
    for (const [bx, by, bz] of live) for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) {
      const at = (bx * B + i) + (by * B + j) * sy + (bz * B + k) * sz, o = grid[at] < 0;
      for (const [s, u, v] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]]) {
        if ((grid[at + s] < 0) === o) continue;
        const a = vid[at], b = vid[at - u], c = vid[at - u - v], d = vid[at - v]; if (a < 0 || !(b >= 0) || !(c >= 0) || !(d >= 0)) continue;
        if (o) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
      }
    }
    return { pos, nrm, col, mat, bone, idx, n: pos.length / 3 };
  }
  // Junta varias mallas en una sola.
  function join(list) {
    let n = 0, m = 0; for (const g of list) { n += g.n; m += g.idx.length; }
    const out = { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), col: new Uint8Array(n * 4), mat: new Uint8Array(n * 4), bone: new Uint8Array(n * 4), idx: new Uint32Array(m), n };
    let v = 0, i = 0; for (const g of list) { out.pos.set(g.pos, v * 3); out.nrm.set(g.nrm, v * 3); out.col.set(g.col, v * 4); out.mat.set(g.mat, v * 4); out.bone.set(g.bone, v * 4); for (let q = 0; q < g.idx.length; q++) out.idx[i + q] = g.idx[q] + v; v += g.n; i += g.idx.length; }
    return out;
  }
  return { ball, limb, tube, box, ring, cone, slab, star, both, mesh, join, field, rgb };
});
