// Геометрия в мм с точными нормалями. Y вверх, стена в плоскости Z = 0.
import * as T from 'three';
const V = (x, y, z) => new T.Vector3(x, y, z);

export class Part {
  constructor() { this.m = {}; }
  tri(mat, verts, idx) {
    const t = (this.m[mat] ??= { p: [], n: [], i: [] }), b = t.p.length / 3;
    for (const [p, n] of verts) { t.p.push(p.x, p.y, p.z); t.n.push(n.x, n.y, n.z); }
    for (const i of idx) t.i.push(i + b);
    return this;
  }
  /** Вставить другую деталь: поворот в градусах (порядок XYZ), затем сдвиг */
  add(o, at = [0, 0, 0], rot = [0, 0, 0]) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(...rot.map((a) => (a * Math.PI) / 180)));
    for (const k in o.m) {
      const s = o.m[k], v = [];
      for (let i = 0; i < s.p.length; i += 3) v.push([V(...s.p.slice(i, i + 3)).applyQuaternion(q).add(V(...at)), V(...s.n.slice(i, i + 3)).applyQuaternion(q)]);
      this.tri(k, v, s.i);
    }
    return this;
  }
}

/** Профиль [радиус, высота, скругление]: прямые участки и дуги с точными нормалями */
export function profile(pts, arc = 3) {
  const P = pts.map(([r, y]) => new T.Vector2(r, y)), out = [];
  const nrm = (a, b) => new T.Vector2(b.y - a.y, a.x - b.x).normalize();
  let from = P[0];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], n = nrm(a, b), f = pts[i][2];
    if (!f || i === P.length - 1) { out.push([[from, n], [b, n]]); from = b; continue; }
    const c = P[i + 1], u = a.clone().sub(b).normalize(), w = c.clone().sub(b).normalize(), n2 = nrm(b, c);
    const half = Math.acos(T.MathUtils.clamp(u.dot(w), -1, 1)) / 2, d = f / Math.tan(half);
    const s = b.clone().addScaledVector(u, d), e = b.clone().addScaledVector(w, d);
    out.push([[from, n], [s, n]]);
    const mid = b.clone().addScaledVector(u.clone().add(w).normalize(), f / Math.sin(half));
    const sg = Math.sign(s.clone().sub(mid).dot(n)), ring = [];
    const a0 = Math.atan2(n.y, n.x); let da = Math.atan2(n2.y, n2.x) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    for (let k = 0; k <= arc; k++) { const m = new T.Vector2(Math.cos(a0 + (da * k) / arc), Math.sin(a0 + (da * k) / arc)); ring.push([mid.clone().addScaledVector(m, f * sg), m]); }
    out.push(ring); from = e;
  }
  return out;
}

/**
 * Тело по профилю вокруг оси Y, снизу вверх. hx, hz раздвигают углы: 0, 0 — круглое,
 * иначе прямоугольник со скруглением, радиус угла равен радиусу профиля. Торцы закрыты.
 */
export function body(mat, pts, { hx = 0, hz = 0, seg = 28, arc = 2, caps = true } = {}) {
  const o = new Part(), dir = [];
  const box = hx || hz, q = Math.max(1, Math.round(seg / 4));
  for (let c = 0; c < 4; c++) for (let k = 0; k <= (box ? q : q - 1); k++) {
    const a = ((c + k / q) * Math.PI) / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1;
    dir.push([Math.cos(a), Math.sin(a), sx * hx, sz * hz]);
  }
  const N = dir.length, ringOf = ([p, n]) => dir.map(([c, s, x, z]) => [V(x + c * p.x, p.y, z + s * p.x), V(c * n.x, n.y, s * n.x)]);
  for (const band of profile(pts, arc)) {
    const v = band.flatMap(ringOf), idx = [];
    for (let r = 0; r < band.length - 1; r++) for (let i = 0; i < N; i++) {
      const a = r * N + i, b = r * N + ((i + 1) % N), c = a + N, d = b + N;
      idx.push(a, c, b, b, c, d);
    }
    o.tri(mat, v, idx);
  }
  if (caps) for (const [e, up] of [[pts[0], -1], [pts.at(-1), 1]]) {
    if ((e[0] < 1e-6 && !box) || (caps === 'top' && up < 0)) continue;
    const n = V(0, up, 0), v = [[V(0, e[1], 0), n], ...ringOf([new T.Vector2(e[0], e[1]), new T.Vector2(0, up)]).map(([p]) => [p, n])], idx = [];
    for (let i = 0; i < N; i++) { const a = 1 + i, b = 1 + ((i + 1) % N); up > 0 ? idx.push(0, b, a) : idx.push(0, a, b); }
    o.tri(mat, v, idx);
  }
  return o;
}
/** Цилиндр высотой h со скруглёнными кромками */
export const cyl = (mat, r, h, f = 1, o) => body(mat, [[r - f, 0], [r, 0, f], [r, h, f], [r - f, h]].map((p, i) => (i === 0 || i === 3 ? [p[0] - 0.01, p[1]] : p)), o);
/** Брусок w × h × d, низ на Y = 0; R — углы в плане, f — кромки */
export const box = (mat, w, h, d, R = 2, f = 1, o = {}) => cyl(mat, R, h, Math.min(f, R - 0.02), { seg: 8, arc: 2, hx: w / 2 - R, hz: d / 2 - R, ...o });

/** Путь из прямых с дугами радиуса R в углах */
export function bend(pts, R, seg = 10) {
  const P = pts.map((p) => V(...p)), out = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const u = P[i - 1].clone().sub(P[i]).normalize(), w = P[i + 1].clone().sub(P[i]).normalize();
    const half = Math.acos(u.dot(w)) / 2, d = R / Math.tan(half), c = P[i].clone().addScaledVector(u.clone().add(w).normalize(), R / Math.sin(half));
    const s = P[i].clone().addScaledVector(u, d).sub(c), e = P[i].clone().addScaledVector(w, d).sub(c), ax = s.clone().cross(e).normalize(), an = s.angleTo(e);
    for (let k = 0; k <= seg; k++) out.push(c.clone().add(s.clone().applyAxisAngle(ax, (an * k) / seg)));
  }
  return [...out, P.at(-1)];
}
export const spline = (pts, n) => new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal').getSpacedPoints(n);
/** Труба по точкам: круглая r либо прямоугольная {w, h, r} */
export function pipe(mat, path, s, seg = 18) {
  const P = path.map((p) => (p.isVector3 ? p : V(...p))), sec = [];
  if (typeof s === 'number') for (let i = 0; i < seg; i++) { const a = (i / seg) * 2 * Math.PI; sec.push([Math.cos(a) * s, Math.sin(a) * s, Math.cos(a), Math.sin(a)]); }
  else for (let c = 0; c < 4; c++) for (let k = 0; k <= 2; k++) { const a = ((c + k / 2) * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a); sec.push([(c % 3 ? -1 : 1) * (s.w / 2 - s.r) + x * s.r, (c < 2 ? 1 : -1) * (s.h / 2 - s.r) + y * s.r, x, y]); }
  const N = sec.length, v = [], idx = [], tan = P.map((p, i) => (P[i + 1] ?? p).clone().sub(P[i - 1] ?? p).normalize());
  let u = Math.abs(tan[0].x) > 0.9 ? V(0, 0, 1) : V(1, 0, 0);
  const frames = tan.map((t) => { u = u.clone().addScaledVector(t, -u.dot(t)).normalize(); return [u, t.clone().cross(u)]; });
  P.forEach((p, i) => { const [a, b] = frames[i]; for (const [x, y, nx, ny] of sec) v.push([p.clone().addScaledVector(a, x).addScaledVector(b, y), a.clone().multiplyScalar(nx).addScaledVector(b, ny)]); });
  for (let r = 0; r < P.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + ((i + 1) % N); idx.push(a, b, a + N, b, b + N, a + N); }
  const o = new Part().tri(mat, v, idx);
  for (const [r, sg] of [[0, -1], [P.length - 1, 1]]) {
    const n = tan[r].clone().multiplyScalar(sg), w = [[P[r], n], ...v.slice(r * N, r * N + N).map(([p]) => [p, n])], id = [];
    for (let i = 0; i < N; i++) { const a = 1 + i, b = 1 + ((i + 1) % N); sg > 0 ? id.push(0, a, b) : id.push(0, b, a); }
    o.tri(mat, w, id);
  }
  return o;
}
/** Плоская пластина по контуру в плане [x, z], низ на Y = 0 */
export function plate(mat, outline, h) {
  const sh = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z))), g = new T.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const p = g.attributes.position, n = g.attributes.normal, v = [];
  for (let i = 0; i < p.count; i++) v.push([V().fromBufferAttribute(p, i), V().fromBufferAttribute(n, i)]);
  return new Part().tri(mat, v, v.map((_, i) => i));
}

/** Контур в плане: полуширина w, перед f, зад b, радиусы углов [по X, по Z] спереди и сзади. [x, z, nx, nz] */
export function outline({ w, f, b, rf, rb, e = 2 }, q = 8) {
  const o = [], pw = (v, k) => Math.sign(v) * Math.abs(v) ** k; // e > 2 делает нос тупее

  for (let c = 0; c < 4; c++) {
    const front = c < 2, [rx, rz] = front ? rf : rb, sx = c === 0 || c === 3 ? 1 : -1;
    for (let k = 0; k <= q; k++) {
      const a = ((c + k / q) * Math.PI) / 2, m = front ? e : 2, x0 = Math.cos(a), z0 = Math.sin(a), x = pw(x0, 2 / m), z = pw(z0, 2 / m), ax = pw(x0, 2 - 2 / m) * rz, az = pw(z0, 2 - 2 / m) * rx, n = Math.hypot(ax, az) || 1;
      o.push([sx * (w - rx) + x * rx, (front ? f - rz : b + rz) + z * rz, ax / n, az / n]);
    }
  }
  return o;
}
/** Обшивка по кольцам [{...контур, y}]; каждая полоса гладкая, между полосами кромка. cap: закрыть последнее кольцо, base: первое */
export function loft(mat, bands, { q = 8, sub = 4, cap = true, base = true } = {}) {
  const o = new Part(), keys = ['w', 'f', 'b', 'y'], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const ringAt = (r) => outline(r, q).map(([x, z, nx, nz]) => ({ p: V(x, r.y, z), t: V(-nz, 0, nx) }));
  const all = bands.map((band) => {
    const R = [];
    band.forEach((B, i) => { if (i === band.length - 1) { R.push(B); return; } const A = band[i - 1] ?? B, C = band[i + 1], D = band[i + 2] ?? C, m = band.length > 2 ? sub : 1;
      for (let s = 0; s < m; s++) { const t = s / m, r = { e: B.e }; for (const k of keys) r[k] = cr(A[k], B[k], C[k], D[k], t); for (const k of ['rf', 'rb']) r[k] = [0, 1].map((j) => cr(A[k][j], B[k][j], C[k][j], D[k][j], t)); R.push(r); } });
    return R.map(ringAt);
  });
  const fan = (ring, up, y) => { const c = V(0, 0, 0); ring.forEach((e) => c.add(e.p)); c.divideScalar(ring.length); if (y !== undefined) c.y = y; const n = V(0, up, 0), id = []; for (let i = 0; i < ring.length; i++) { const a = 1 + i, b = 1 + ((i + 1) % ring.length); id.push(0, a, b); } o.tri(mat, [[c, n], ...ring.map((e) => [e.p, n])], id); };
  for (const g of all) {
    const N = g[0].length, v = [], idx = [];
    g.forEach((ring, r) => ring.forEach((e, i) => { const s = (g[r + 1] ?? ring)[i].p.clone().sub((g[r - 1] ?? ring)[i].p); v.push([e.p, s.cross(e.t).normalize()]); }));
    for (let r = 0; r < g.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + ((i + 1) % N); idx.push(a, a + N, b, b, a + N, b + N); }
    o.tri(mat, v, idx);
  }
  if (base) fan(all[0][0], -1); if (cap) fan(all.at(-1).at(-1), 1);
  return o;
}
