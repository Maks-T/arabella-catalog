// Петли с выносной осью (шарнир снаружи стекла): накладка с чертежа вытянута по высоте, у оси поделена между половинами.
// Всё строится в осях вида сверху с чертежа: x вправо, z вверх по листу, y по высоте от середины.
// down: корпус на виде сверху внизу; turn: дверь на чертеже справа, петля разворачивается на 180° вокруг оси.
import { readFile } from 'node:fs/promises';
export default async (K) => {
  const { M, G, Manifold, poly, ext, rod, disc, boxAt, hexCut, mesh, group, save, spec } = K, D = Math.PI / 180;
  const shapes = JSON.parse(await readFile(new URL('./butt-shapes.json', import.meta.url)));
  const all = (l) => l.reduce((a, b) => a.add(b));
  /** Вытянуть контур плана по высоте */
  const P = (pts, y0, y1) => ext(poly(pts.map(([x, z]) => [x, -z])), y1 - y0).rotate([-90, 0, 0]).translate([0, y0, 0]);
  const at = (pts, dx, dz) => pts.map(([x, z]) => [x + dx, z + dz]);
  const flipX = (pts, x) => pts.map(([a, z]) => [2 * x - a, z]);
  const cyl = (x, z, r, y0, y1, n = 96) => rod(r, y0, y1, n).rotate([-90, 0, 0]).translate([x, 0, z]);
  const B = (x0, x1, y0, y1, z0, z1) => boxAt(x0, y0, z0, x1, y1, z1);
  const big = 300;
  /** Скруглить углы на виде спереди: [x0, x1, полувысота, r левых, r правых] */
  const round = (m, x0, x1, h, rl, rr) => m.intersect(ext(poly(K.rrect(x0, -h, x1, h, [rl, rr, rr, rl])), big).translate([0, 0, -big / 2]));
  const L = shapes;

  async function butt(sku, o) {
    const { ax, H, zg, eL, eR } = o, [xa, za] = ax, gz = o.pt ? o.pt / 2 : G, s = o.turn ? -1 : 1, u = (o.down ? -1 : 1) * s;
    const place = (m) => { let q = m.translate([-xa, 0, -za]); if (o.down) q = q.mirror([0, 0, 1]); if (o.turn) q = q.rotate([0, 180, 0]); return o.right ? q.mirror([0, 1, 0]) : q; };
    // Прокладки, прижимные пластины, проставки в отверстиях стекла и винты
    const zf = o.down ? zg - gz : zg + gz, zb = o.down ? zg + gz : zg - gz, out = o.down ? -1 : 1;
    const slab = (x0, x1, a, b, h) => B(x0, x1, -h, h, Math.min(a, b), Math.max(a, b));
    const pts = (h) => h.pts ?? [-o.sy, o.sy].map((y) => [h.hole, y]); // центры отверстий в стекле
    const side = (body, h) => {
      if (h.raw) return [[body, M.metal], ...h.raw];
      const l = [[body, M.metal]], { pad, back, hole } = h; let f = body;
      const p0 = o.pf ?? 1.4, p1 = o.pb ?? 1.5, i = o.inset ?? 2;
      if (pad) l.push([slab(pad[0], pad[1], zf, zf + out * p0, H - i), M.rubber]);
      const t = o.bt ?? 5, z1 = zb - out * p1; let b = slab(back[0], back[1], z1, z1 - out * t, H);
      if (h.step) b = b.subtract(B(h.step[0], h.step[1], -H - 1, H + 1, ...[z1 - out * (h.step[2] ?? t / 2), z1 + out * 1].sort((a, c) => a - c)));
      if (h.lip) b = b.add(slab(h.lip[0], h.lip[1], z1 - out * t, z1 - out * (t + h.lip[2]), H)).add(slab(back[0], back[1], z1, z1 - out * 0.1, H));
      if (h.cut) b = h.cut(b);
      if (h.rb) b = round(b, back[0], back[1], H, ...h.rb);
      l.push([slab(...(h.padb ?? [back[0] + 2, back[1] - 2]), zb, z1, H - i), M.rubber]);
      if (h.rp) for (const k of pad ? [1, 2] : [1]) l[k][0] = round(l[k][0], h.padb[0], h.padb[1], H - i, ...h.rp);
      const ys = h.slot ? [[h.hole, 0]] : pts(h), r = Math.min(o.dh / 2 - 0.6, o.rp ?? 99);
      for (const [px, y] of ys) {
        const post = h.slot ? Manifold.hull([-h.slot / 2, h.slot / 2].map((k) => rod(r, 0, 2 * gz, 40).translate([hole, k, zg - gz]))) : rod(r, 0, 2 * gz, 40).translate([px, y, zg - gz]);
        l.push([post, M.plastic]);
      }
      const head = (x, y, zz, dir, d) => { // головка в зенковке; dir — куда смотрит
        const c = rod(d / 2, -1.6, 30, 48), k = disc(d / 2 - 0.35, -2, -0.4, 0.3, 48).subtract(hexCut(h.hex ?? d * 0.45, -1.5, 5));
        const m = (q) => (dir < 0 ? q.mirror([0, 0, 1]) : q).translate([x, y, zz]); return [m(c), m(k)];
      };
      if (h.screws) for (const [x, y, zz] of h.screws) { const [c, k] = head(x, y, zz, out, h.sd ?? 11.7); f = f.subtract(c); l.push([k, M.face]); }
      else for (const [px, y] of h.slot ? [-o.sb, o.sb].map((v) => [hole, v]) : ys) { const [c, k] = head(px, y, z1 - out * t, -out, 11); b = b.subtract(c); l.push([k, M.face]); }
      if (o.seams) for (const x of h.seam ?? []) f = f.subtract(B(x - 0.15, x + 0.15, -H - 1, H + 1, ...[zf + out * (o.T - 0.35), zf + out * 60].sort((a, c) => a - c)));
      l[0][0] = f; l.push([b, M.metal]); return l;
    };
    const doorX = o.turn ? 'R' : 'L', fixX = o.turn ? 'L' : 'R';
    const door = side(o.door, o[doorX]), wall = o.wall ? o.wall : side(o.fix, o[fixX]);
    const put = (l) => l.map(([m, k]) => [place(m), k]), D1 = put(door), W1 = put(wall);
    const pin = o.pin === undefined ? null : place(cyl(xa, za, o.pin, -H + 0.3, H - 0.3, 48));
    // Стёкла
    const ex = (x) => +((x - xa) * s).toFixed(2), gat = [0, +((zg - za) * u).toFixed(2)], far = 95;
    const holes = (h) => (h.slot ? [[ex(h.hole), 0, o.dh / 2, h.slot]] : pts(h).map(([x, y]) => [ex(x), y, o.dh / 2])); // четвёртое число: длина прорези
    const e1 = ex(o.turn ? eR : eL), hd = o[doorX], gl = { pane: [e1 - far, e1, -(H + 45), H + 45], holes: holes(hd), at: gat };
    if (o.pt) gl.pt = o.pt;
    const glass = [];
    const pane = (a, b, h) => { let m = B(a, b, -H - 20, H + 20, gat[1] - gz, gat[1] + gz); return m; };
    glass.push(pane(e1 - far, e1));
    const res = { swing: true, ...gl };
    if (!o.wall) { const e2 = ex(o.turn ? eL : eR), h = o[fixX]; res.pane2 = { pane: [e2, e2 + far, -(H + 45), H + 45], holes: holes(h), at: gat, ...(o.pt && { pt: o.pt }) }; glass.push(pane(e2, e2 + far)); }
    // Ход двери
    const hard = (l) => l.filter(([, k]) => k !== M.plastic).map(([m]) => m), dm = [...hard(D1), glass[0]], wm = [...hard(W1), ...(glass[1] ? [glass[1]] : [])];
    const hit = (a) => dm.reduce((q, d) => { const r = d.rotate([0, a, 0]); return Math.max(q, ...wm.map((w) => r.intersect(w).volume())); }, 0);
    const v0 = hit(0); if (v0 > 1.5) console.log(`${sku}: ПЕРЕСЕЧЕНИЕ в закрытом положении`, v0.toFixed(1), dm.map((d) => wm.map((w) => +d.intersect(w).volume().toFixed(1)).join()).join(' | '));
    const lim = [-1, 1].map((k) => { let a = 0; while (a < (o.max ?? 90) && hit(k * (a + 5)) < 1.5) a += 5; return k * a; });
    if (lim[0] > -90 || lim[1] < 90) { res.range = lim; }
    console.log(sku, 'ход', lim.join('…'));
    if (process.env.HIT) for (const [i, k] of [[0, -1], [1, 1]]) if (Math.abs(lim[i]) < 90) dm.forEach((d, a) => wm.forEach((w, b) => { const q = d.rotate([0, lim[i] + 5 * k, 0]).intersect(w), v = q.volume(); if (v > 1) { const c = q.boundingBox(); console.log('  hit', lim[i] + 5 * k, a, b, v.toFixed(1), c.min.map(Math.round).join(), c.max.map(Math.round).join()); } }));
    const z = 1.15 * s;
    spec(sku, { photo: o.photo ?? (o.wall ? [-0.75, 0.5, z] : [0.55, 0.5, z]), ...res }, o.dims, ['Место оси: по чертежу', ...(o.est ?? [])]);
    const N = (l) => l.map(([m, k]) => mesh(m, k));
    await save(sku, group('door', ...N(D1)), group('wall', ...N(W1), ...(pin ? [mesh(pin, M.face)] : [])));
  }
  return { butt, P, at, flipX, cyl, B, all, round, L, M, rod, disc, hexCut, Manifold, ext, poly, big, K };
};
