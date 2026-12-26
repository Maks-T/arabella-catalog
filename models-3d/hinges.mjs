// Петли семейств 300, SHT/SHL/SH, AX/AT, A-Z-7x/78/82/84: один построитель, размеры каждой детали из её чертежа.
// Ось вращения двери в нуле вдоль Y, стекло двери уходит в −X. Край накладки двери при x = E.
export default async (K) => {
  const { M, G, Manifold, poly, ext, rod, disc, box, boxAt, rrect, hexCut, mesh, group, save, spec, cutPath } = K;
  const D = Math.PI / 180;

  /** Контур накладки: край у оси при x = 0, уходит в −X */
  const outlines = {
    rect: (W, H, r) => rrect(-W, -H, 0, H, [r, 0, 0, r]),
    long: (W, H) => rrect(-W, -H, 0, H, [9.7, 2, 2, 9.7]),
    wedge: (W, H) => { const h = 23, p = [[-W + 6, h]]; for (let a = 0; a <= 90; a += 15) p.push([-W + 6 - 6 * Math.sin(a * D), h - 6 + 6 * Math.cos(a * D)]); return [[0, H], ...p, ...p.map(([x, y]) => [x, -y]).reverse(), [0, -H]]; },
    taper: (W, H) => { const p = [[0, -H]]; for (let a = -78; a <= 78; a += 6) p.unshift([-W + 22 - 22 * Math.cos(a * D), 22 * Math.sin(a * D)]); p.unshift([0, H]); return p; },
  };
  /** Накладка с прокладкой в местных осях: z от G наружу. Возвращает [прокладка, корпус, ...винты] */
  function leaf(o, { W = o.W, notch, screws, seam }) {
    const { H, T, r = 0, style, shape = 'rect', pad: p = 1 } = o, pts = outlines[shape](W, H, r), cs = poly(pts);
    let b;
    if (style === 'bevel') b = Manifold.hull([ext(cs, T - 2.6), ext(poly(rrect(-W + 4.5, -H + 4.5, -4.5, H - 4.5, [0, 0, 0, 0])), T)]);
    else if (style === 'dome') {
      // Наружная сторона по дуге: у краёв тоньше на 3 мм
      const top = [[-W, 0], [0, 0]]; for (let k = 0; k <= 24; k++) { const u = k / 24; top.push([-W * u, T - 3 + 3 * (1 - (2 * u - 1) ** 2)]); }
      b = Manifold.extrude(poly(top), 2 * H).rotate([90, 0, 0]).translate([0, H, 0]).mirror([0, 0, 1]);
      if (b.boundingBox().min[2] < -0.01) b = b.mirror([0, 0, 1]);
    } else { const c = shape === 'rect' ? 0.3 : 1.5; b = Manifold.hull([ext(cs, T - c), ext(cs.offset(-c, 'Round', 2, 32), T)]); }
    // Фаска вдоль края у оси
    if (o.edge) b = b.subtract(Manifold.extrude(poly([[-o.edge, T], [1, T - o.edge - 1], [1, T + 1], [-o.edge, T + 1]]), 2 * H + 2).rotate([90, 0, 0]).translate([0, H + 1, 0]));
    let pad = ext(cs.offset(-1, 'Round', 2, 32), p);
    for (const [y0, y1] of notch?.y ?? []) {
      b = b.subtract(boxAt(-notch.len, y0, -1, 1, y1, 20)); pad = pad.subtract(boxAt(-notch.len - 1, y0 - 1, -1, 1, y1 + 1, 20));
    }
    // Шов вокруг неподвижной центральной части
    if (seam) { const [y0, y1] = seam.y, L = seam.len; b = b.subtract(boxAt(-L, y0, T - 0.7, 1, y1, 20).subtract(boxAt(-L + 0.35, y0 + 0.35, 0, 2, y1 - 0.35, 21))); }
    const items = [];
    if (screws) for (const [x, y] of o.screws) {
      const f = o.style === 'dome' ? T - 3 + 3 * (1 - (2 * (-x / W) - 1) ** 2) : T;
      b = b.subtract(rod(5.75, f - 1.6, 20, 48).translate([x, y, 0]));
      items.push(disc(5.4, f - 2, f - 0.3, 0.4, 48).subtract(hexCut(5, f - 1.4, 20)).translate([x, y, 0]));
    }
    return [[pad.translate([0, 0, G]), M.rubber], [b.translate([0, 0, G + p]), M.metal], ...items.map((i) => [i.translate([0, 0, G + p]), M.face])];
  }
  const back = (list) => list.map(([m, k]) => [m.mirror([0, 0, 1]), k]);
  const move = (list, f) => list.map(([m, k]) => [f(m), k]);
  const nodes = (list) => list.map(([m, k]) => mesh(m, k));
  /** Отверстие в пластине толщиной t: [z, y, d, D зенковки, длина прорези] */
  const slot = (d, L, z0, z1) => { const e = [-1, 1].map((k) => rod(d / 2, z0, z1, 32).translate([(k * L) / 2, 0, 0])); return L ? Manifold.hull(e) : e[0]; };
  function plateHole(d, dd, L, t) {
    const h = slot(d, L, -1, t + 1);
    if (!dd) return h;
    const s = (dd - d) / 2; // зенковка со стороны стекла
    return h.add(Manifold.hull([slot(d, L, t - s, t - s + 0.01), slot(dd, L, t, t + 0.5)]));
  }

  /** o: kind 180 | 135 | 90 | 'wall', W/H ширина и полувысота накладки, T толщина, screws, hg от кромки стекла до оси выреза, cut [глубина, полувысота, вид], notch, g зазор */
  // У этих петель углы пластины на фото скруглены, на чертеже упрощены до прямых
  const RND = new Set(['A-301', 'A-305', 'A-SHT-C', 'A-SHT-C3', 'AX-301', 'AX-305', 'AT-SHT-C', 'AT-SHT-C3']);
  return async function hinge(sku, o) {
    o = { T: 4.5, pad: 1, H: 45, W: 56, r: 4.5, style: 'bevel', hx: 37, hg: 37, sy: 28.5, g: 6, cut: [41, 31, { c: [37, 28.5, 8] }], notch: { len: 30, y: [[-22.7, 22.7]] }, ...o };
    o.screws ??= [[-o.hx, -o.sy], [-o.hx, o.sy]];
    const Z = G + o.pad + o.T, E = o.E ?? 10, ge = o.ge ?? E - o.hx + o.hg; // половина толщины и кромка стекла двери
    const swing = rod(E + o.g - 0.25, -100, 100, 128).rotate([90, 0, 0]).add(boxAt(-300, -100, -50, 0, 100, 50)); // край скруглён настолько, чтобы дверь проворачивалась
    const door = move([...leaf(o, { notch: o.notch, screws: o.front }), ...back(leaf(o, { notch: o.notch, screws: !o.front }))], (m) => m.translate([E, 0, 0]).intersect(swing));
    const far = Math.max(90, ...(o.holes ?? []).map((h) => h[0] + 35), o.cut[0] + 45), pane = [ge - far, ge, -(o.H + 55), o.H + 55], cut = [ge - o.cut[0], -o.cut[1], o.cut[1]];
    const holes = o.holes?.map(([x, y, r]) => [ge - x, y, r]);
    const gl = boxAt(ge - far, -o.H - 20, -G, ge, o.H + 20, G).subtract(ext(poly(cutPath(ge + 0.01, ...o.cut)), 20).translate([0, 0, -10]).add(boxAt(ge - 0.1, cut[1], -9, ge + 1, cut[2], 9)));
    // Язык: конец скруглён вокруг оси, поэтому дверь проворачивается, а спереди язык доходит до края выреза
    const R = o.notch.len - E - (o.play ?? 0.9), w = Math.min(R, Z);
    const lug = (x1) => o.notch.y.map(([a, b]) => { const y0 = a + (o.playY ?? 0.9), y1 = b - (o.playY ?? 0.9); return rod(R, -y1, -y0, 96).rotate([90, 0, 0]).intersect(boxAt(-R, y0 - 1, -w, R, y1 + 1, w)).add(boxAt(0, y0, -w, x1, y1, w)); });
    const bolt = o.barrel ? [disc(3.2, w - 1.2, w - 0.2, 0.3, 32).subtract(hexCut(3, w - 0.9, 20)).translate([E - o.barrel, o.boltY ?? 0, 0])] : [];
    const carve = (m) => o.barrel ? [-6, 6].reduce((q, y) => q.subtract(boxAt(-R - 1, y - 0.25, w - 1, E + 0.5, y + 0.25, 20)).subtract(boxAt(-R - 1, y - 0.25, -20, E + 0.5, y + 0.25, 1 - w)), m).subtract(rod(3.4, w - 1.2, 30, 32).translate([E - o.barrel, o.boltY ?? 0, 0])) : m;
    const cutSpec = (x1, c) => ({ cut: [+(x1 - c[0]).toFixed(2), -c[1], c[1]], cutp: cutPath(x1, ...c) });
    const wall = [], out = { swing: true, pane, ...cutSpec(ge, o.cut), ...(holes && { holes }) };
    if (o.kind === 'wall') {
      const { z0, z1, h, at, t = 4, fix = [], hole = [5.2], recess, trough } = o.plate, face = E + o.g, r = o.plate.r ?? (RND.has(sku) ? 5 : 0.6), rr = Array(4).fill(r);
      let p = Manifold.hull([ext(poly(rrect(-z1, -h, -z0, h, rr)), t - 0.4), ext(poly(rrect(-z1 + 0.4, -h + 0.4, -z0 - 0.4, h - 0.4, rr)), t)]).mirror([0, 0, 1]).translate([0, 0, t]);
      if (o.plate.tongue) { const [a, b, k] = o.plate.tongue; p = p.add(boxAt(-b, -k, 0, -a, k, t)); } // узкая часть пластины за проушиной
      if (recess) p = p.subtract(boxAt(-recess[1], -recess[2], -1, -recess[0], recess[2], 0.8));
      for (const [z, y, L = 0, ...d] of at) { const q = d.length ? d : hole; p = p.subtract(plateHole(q[0], q[1], L, t).mirror([0, 0, 1]).translate([0, 0, t]).translate([-z, y, 0])); }
      for (const [z, y, rf = 5] of fix) p = p.subtract(rod(rf, t / 2, t + 1, 32).translate([-z, y, 0])).add(disc(rf - 0.4, t / 2 - 0.5, t - 0.4, 0.3, 32).subtract(rf > 6 ? rod(1.25, 0, 9, 24).translate([0, 5, 0]).add(rod(1.25, 0, 9, 24).translate([0, -5, 0])) : hexCut(5, t / 2 + 0.4, 9)).translate([-z, y, 0]));
      p = p.rotate([0, 90, 0]).translate([face, 0, 0]);
      if (trough) p = p.subtract(rod(E + o.g, -200, 200, 128).rotate([90, 0, 0]));
      wall.push([p, M.metal], ...lug(face + 0.5).map((m) => [carve(m), M.metal]), ...bolt.map((m) => [m, M.face]));
    } else {
      const turn = { 180: 180, 135: -135, 90: -90 }[o.kind], Wf = o.Wf ?? o.W, s = Math.sin(turn * D), c = Math.cos(turn * D);
      const fo = { ...o, W: Wf }, sx = o.sf ?? o.screws.map(([x, y]) => [x - (o.kind === 135 ? 1 : 0), y]);
      // Куда приходит начало неподвижной половины
      const corner = 4.4;
      const at = o.kind === 180 ? [E + o.g, 0] : o.kind === 135 ? [E + o.g + s * Z, Z + c * Z] : [E + o.g + Z, Z - corner];
      const put = (m) => m.rotate([0, turn, 0]).translate([at[0], 0, at[1]]);
      const skip = o.kind === 135 ? 13 : 0; // у 135° внутренняя накладка глухой части короче: 18 + 25 мм против 56
      const inner = leaf({ ...fo, screws: sx.map(([x, y]) => [x + skip, y]) }, { W: Wf - skip, screws: !o.front, seam: skip ? null : o.seam }), outer = leaf({ ...fo, screws: sx }, { W: Wf, screws: !!o.front, seam: o.seam });
      const gu = o.kind === 135 ? -12 : o.kind === 90 ? -1 : -(o.hf ?? o.hx) + o.hg; // кромка неподвижного стекла в местных осях
      wall.push(...move([...move(inner, (m) => m.translate([-skip, 0, 0])), ...back(outer)], put));
      const cf = o.cf ?? (o.kind === 135 ? [30, 31, { c: [26, 28.5, 8] }] : o.cut), hy = Math.min(cf[1] - 1, ...o.notch.y.map(([a, b]) => Math.max(-a, b)));
      wall.push([put(boxAt(gu - Math.min(cf[0], 60) + 1.5, -hy, -G - o.pad, -0.5, hy, G + o.pad)), M.metal]);
      if (o.kind === 135) {
        const L = (x, z) => [x * c + z * s + at[0], -x * s + z * c + at[1]];
        const plan = [[E - 1, w], [E - 1, -w], L(-skip - 1, Z), L(-1, -Z)];
        const lugs = lug(E);
        o.notch.y.forEach(([a, b], i) => {
          const wedge = Manifold.hull([a + 0.9, b - 0.91].map((y) => ext(poly(plan.map(([x, z]) => [x, -z])), 0.01).rotate([-90, 0, 0]).translate([0, y, 0])));
          wall.push([carve(lugs[i].add(wedge)), M.metal]);
        });
      } else wall.push(...lug(at[0] - (o.kind === 90 ? Z - 0.5 : 0) + (o.kind === 180 ? 0.4 : 0)).map((m) => [carve(m), M.metal]));
      wall.push(...bolt.map((m) => [m, M.face]));
      // Угловая крышка торца у петель на 90°
      if (o.kind === 90) { const x0 = E + o.g, k = o.edge || o.style === 'bevel' ? 2.6 : 0.4; wall.push([Manifold.hull([boxAt(x0 + k, -o.H, Z - corner, x0 + 2 * Z - k, o.H, Z), boxAt(x0, -o.H, Z - corner, x0 + 2 * Z, o.H, Z - k)]), M.metal]); }
      out.pane2 = { pane: [gu - far, gu, pane[2], pane[3]], ...(o.holesF ? { holes: o.holesF.map(([x, y, r]) => [gu - x, y, r]) } : cutSpec(gu, cf)), ...(o.holesG && { holes: o.holes.map(([x, y, r]) => [gu - x, y, r]) }), at: at.map((v) => +v.toFixed(2)), turn };
    }
    // Свободный ход двери: до какого угла в каждую сторону нет пересечений
    const free = [-1, 1].map((k) => {
      let a = 0;
      for (; a < 90; a += 5) if ([...door.map((d) => d[0]), gl].some((d) => wall.some(([w]) => d.rotate([0, k * (a + 5), 0]).intersect(w).volume() > 1.5))) break;
      return k * a;
    });
    if (free[0] > -90 || free[1] < 90) { out.range = free; console.log(`${sku}: ход двери`, free); }
    const at0 = Math.max(...door.flatMap((d) => wall.map(([w]) => d[0].intersect(w).volume())));
    if (at0 > 1.5) console.log(`${sku}: ПЕРЕСЕЧЕНИЕ в закрытом положении`, at0.toFixed(1));
    const view = o.view ?? { wall: [-1, 0.55, 1.2], 180: [0.8, 0.45, 1.2], 135: [0.45, 0.45, 1.1], 90: [0.8, 0.5, 1.1] }[o.kind];
    spec(sku, { photo: view, ...out }, o.dims, [`Ось вращения в ${E} мм от края накладки`, ...(RND.has(sku) ? ['Скругление углов пластины 5 мм: по фото, на чертеже углы прямые'] : []), ...(o.est ?? [])]);
    await save(sku, group('door', ...nodes(door)), group('wall', ...nodes(wall)));
  };
};
