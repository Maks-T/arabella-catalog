// Крепёж стекла: стекло 1 в плоскости Z = 0 уходит в −X, скоба с внутренней стороны (−Z), накладки снаружи.
// Угол скобы стоит в точке x = 0, z = −5. Второе плечо получается из первого зеркалом и поворотом вокруг неё.
export default async (K) => {
  const { M, G, Manifold, CrossSection, poly, ext, rod, disc, box, boxAt, rrect, lathe, hexCut, mesh, group, save, spec, cutPath } = K;
  const Z = G + 1, D = Math.PI / 180;
  const shape = (W, H, r) => (r === 'arc' ? arc(W, H) : rrect(-W, -H / 2, 0, H / 2, [r, 0, 0, r]));
  /** Свободный край дугой: серия 70x */
  const arc = (W, H) => { const p = [[0, -H / 2]], R = 34; for (let k = 0; k <= 16; k++) { const a = (-50 + (k * 100) / 16) * D; p.unshift([-W + R - R * Math.cos(a), Math.max(-H / 2, Math.min(H / 2, R * Math.sin(a) * 1.05))]); } p.unshift([0, H / 2]); return p; };
  /** Пластина от z = 0 наружу */
  function face(W, H, T, style, r, nb) {
    const cs = poly(shape(W, H, r));
    if (style === 'bevel') return Manifold.hull([ext(cs, T - 2.8), ext(poly(rrect(-W + 4, -H / 2 + 4, nb ? 0 : -4, H / 2 - 4, [0, 0, 0, 0])), T)]); // nb: у стены фаски нет
    if (style === 'dome') {
      const e = 2, top = [[-W, 0], [0, 0]]; for (let k = 0; k <= 24; k++) { const u = k / 24; top.push([-W * u, e + (T - e) * (1 - (2 * u - 1) ** 2)]); }
      const b = Manifold.extrude(poly(top), H).rotate([90, 0, 0]).translate([0, H / 2, 0]); return b;
    }
    if (r === 'arc') return Manifold.hull([ext(cs, T - 3.3), ext(cs.offset(-3.6, 'Round', 2, 32), T)]);
    const c = 0.5; return Manifold.hull([ext(cs, T - c), ext(cs.offset(-c, 'Round', 2, 32), T)]);
  }
  const pad = (W, H, r) => ext(poly(shape(W, H, r)).offset(-0.8, 'Round', 2, 32), 1);
  const put = (list, f) => list.map(([m, k]) => [f(m), k]);
  const nodes = (l) => l.map(([m, k]) => mesh(m, k));
  const sink = (d = 5) => lathe([[0, -1], [d, -1], [d, 0], [d * 0.52, d * 0.48], [d * 0.52, 30], [0, 30]], 40);
  /** Винт с потайной головкой: гнездо и сам винт, поверхность z = 0, наружу +Z */
  const head = (R = 5.8) => [lathe([[0, 1], [R, 1], [R, 0], [R - 2.6, -2.6], [R - 2.6, -12], [0, -12]], 48), lathe([[0, -0.3], [R - 0.3, -0.3], [R - 2.9, -2.9], [R - 2.9, -3.2], [0, -3.2]], 48).subtract(hexCut(R * 0.8, -2.4, 1))];

  /** Стекло плеча: кромка на расстоянии edge от угла; пара накладка + прокладки + втулки */
  function glassSide(o) {
    const P = o.P ?? o.A, x0 = o.P0 ?? 0, list = []; // накладка от x0 до x0 + P
    let f = face(P, o.H, o.To ?? o.T, o.style, o.r, o.nb).translate([-x0, 0, Z]);
    list.push([pad(P, o.H, o.r).translate([-x0, 0, G]), M.rubber], [pad(P, o.H, o.r).translate([-x0, 0, -Z]), M.rubber]);
    for (const y of o.ys) {
      if (o.screw === 'front') { const [cut, s] = head(), t = Z + (o.To ?? o.T); f = f.subtract(cut.translate([-o.u, y, t])); list.push([s.translate([-o.u, y, t]), M.face]); }
      if (!o.cut) list.push([rod(o.R - 1, -Z, Z, 40).translate([-o.u, y, 0]), M.metal]);
    }
    if (o.cut) list.push([box(-(o.u - o.d) - 0 - o.cut[0] - 0.5, -o.cut[1] + 0.8, -Z, -1, o.cut[1] - 0.8, Z, 0.3), M.metal]);
    list.push([f, M.metal]);
    return list;
  }
  /** Скоба: плечи A и B, угол поворота второго плеча a (0 — прямая) */
  function bracket(o, a, B, rB) {
    const T = o.Tb ?? o.T, R = o.R1 ?? 5, H = o.H;
    const spin = (m) => m.mirror([1, 0, 0]).translate([0, 0, Z]).rotate([0, a, 0]).translate([0, 0, -Z]);
    // План в осях (x, z)
    const s = Math.sin(a * D), c = Math.cos(a * D);
    const one = [[-o.A, -Z - T], [0, -Z - T], [0, -Z], [-o.A, -Z]], two = [[0, -T], [B, -T], [B, 0], [0, 0]].map(([x, z]) => [x * c + z * s, -x * s + z * c - Z]);
    const cs = CrossSection.union([poly(one), poly(two)]);
    let b = Manifold.extrude(a ? cs.offset(R, 'Round', 2, 64).offset(-R, 'Round', 2, 64) : cs.offset(0.01, 'Miter').offset(-0.01, 'Miter'), H).rotate([90, 0, 0]).translate([0, H / 2, 0]).mirror([0, 0, 1]);
    if (b.boundingBox().max[2] > 0.1) b = b.mirror([0, 0, 1]);
    const keep = (W, r) => (r ? ext(CrossSection.union([poly(shape(W, H, r)), poly([[-1, -H], [400, -H], [400, H], [-1, H]])]), 800, -400) : null);
    const k1 = keep(o.A, o.r), k2 = keep(B, rB ?? o.r);
    if (a === 0) { if (k1) b = b.intersect(k1); if (k2) b = b.intersect(k2.mirror([1, 0, 0])); } else { if (k1) b = b.intersect(k1); if (k2) b = b.intersect(spin(k2)); }
    if (o.r === 'arc') { // фаска по свободному краю плеча с наружной стороны
      const waste = (W) => { const S = CrossSection.union([poly(shape(W, H, 'arc')), poly([[-1, -H / 2], [60, -H / 2], [60, H / 2], [-1, H / 2]])]); return ext(poly(rrect(-W - 1, -H, a ? -R - 1 : 0.5, H, [0, 0, 0, 0])), 3.3, -Z - T).subtract(Manifold.hull([ext(S, 0.5, -Z - T + 3.3), ext(S.offset(-3.6, 'Round', 2, 32), 0.01, -Z - T)])); };
      b = b.subtract(waste(o.A)).subtract(spin(waste(B)));
    }
    return [b, spin, T];
  }
  const at2 = (a) => [+(Z * Math.sin(a * D)).toFixed(2), +(-Z + Z * Math.cos(a * D)).toFixed(2)];
  const pane = (e, o, d = o.d, u = o.u) => ({ pane: [-u + d - 95, -u + d, -(o.H / 2 + 45), o.H / 2 + 45], ...(o.cut ? { cut: [-u + d - o.cut[0], -o.cut[1], o.cut[1]], cutp: cutPath(-u + d, ...o.cut) } : { holes: o.ys.map((y) => [-u, y, o.R]) }) });
  /** Второе стекло: то же, но зеркально по X */
  const pane2 = (o, a, d) => { const p = pane(0, o, d); return { pane: [-p.pane[1], -p.pane[0], p.pane[2], p.pane[3]], ...(p.holes ? { holes: p.holes.map(([x, y, r]) => [-x, y, r]) } : { cut: p.cut }), at: at2(a), turn: a }; };
  const backScrews = (b, list, o, T, f = (m) => m) => { // винты с внутренней стороны
    if (o.screw !== 'back') return b;
    for (const y of o.ys) { const [cut, s] = head().map((m) => f(m.mirror([0, 0, 1]).translate([-o.u, y, -Z - T]))); b = b.subtract(cut); list.push([s, M.face]); }
    return b;
  };
  /**
   * kind: 'u' скоба вокруг кромки у стены, 'wall90', 'wall180', 90, 135, 180 стекло-стекло, 'tee' три стекла.
   * A плечо скобы, P накладка, H высота, T толщина, u от угла до отверстия, d от кромки стекла до отверстия (d1 у перекрывающего стекла), R радиус отверстия
   */
  return async function clamp(sku, o) {
    o = { A: 45, H: 45, T: 4, u: 22, d: 22, R: 8, r: 0, ys: [0], style: 'flat', ...o };
    const est = [...(o.est ?? [])], view = o.view ?? { u: [0.9, 0.42, 1.1], wall90: [0.9, 0.5, 1.1], wall180: [-0.8, 0.45, 1.2], 180: [0.8, 0.45, 1.2], 135: [0.4, 0.45, 1.1], 90: [0.8, 0.5, 1.1], tee: [0.7, 0.7, -1.1] }[o.kind];
    if (o.kind === 'u') {
      // Стена при x = 0, кромка стекла в gap от неё
      const gap = o.gap ?? 4, list = glassSide({ ...o, d: 0, cut: null, P: o.A }), F = M.metal;
      let back = face(o.A, o.H, o.Tb ?? o.T, o.back ?? 'flat', o.r, o.nb).translate([0, 0, Z]).mirror([0, 0, 1]);
      const at = o.web ? [0] : [0];
      let core = o.web ? box(-gap + 1, -o.H / 2, -Z - 0.5, 0, o.H / 2, Z + 0.5, 0.2)
        : o.core ? box(-gap - o.core[0], -o.core[1], -Z, 0, o.core[1], Z, 0.3) : CrossSection.hull([CrossSection.circle(o.w / 2, 48).translate([-o.u, 0]), poly([[-1, -o.w / 2], [0, -o.w / 2], [0, o.w / 2], [-1, o.w / 2]])]);
      if (!o.web && !o.core) core = ext(core, 2 * Z, -Z);
      for (const y of o.wys ?? [0]) core = o.web ? core.subtract(sink(4).rotate([0, 90, 0]).translate([-gap + 1, y, 0])).subtract(rod(2.5, -30, 1, 32).rotate([0, 90, 0]).translate([0, y, 0]))
        // Винт в стену: сквозное отверстие и гнездо под головку со стороны стекла
        : core.subtract(rod(2.9, -60, 1, 32).rotate([0, 90, 0]).translate([0, y, 0])).subtract(rod(4.5, -60, -5, 40).rotate([0, 90, 0]).translate([0, y, 0]));
      list.push([core, F]);
      if (o.web) back = back.add(boxAt(-gap + 1, -o.H / 2, -Z - 1, 0, o.H / 2, -Z + 0.5));
      list.push([back, F]);
      const p = { pane: [-100, -gap, -(o.H / 2 + 45), o.H / 2 + 45] };
      if (o.web) p.holes = [[-o.u, 0, o.R]]; else if (o.core) { p.cut = [-gap - 41, -31, 31]; p.cutp = cutPath(-gap, 41, 31, { c: [37, 28.5, 8] }); } else { const cd = o.cd ?? o.u; p.cut = [-gap - cd - o.R, -o.R, o.R]; p.cutp = cutPath(-gap, cd + o.R, o.R, { c: [cd, 0, o.R], wide: o.wide });; }
      if (o.web || o.core) { const i = list.findIndex(([m, k]) => k === F && Math.abs(m.boundingBox().min[2] + Z) < 0.01 && Math.abs(m.boundingBox().max[2] - Z) < 0.01 && m !== core); if (o.core && i >= 0) list.splice(i, 1); }
      spec(sku, { photo: view, ...p }, o.dims, est);
      return save(sku, ...nodes(list));
    }
    if (o.kind === 'tee') {
      const L = o.L / 2, off = Z, corner = { ...o, A: L - off, u: o.u }, list = [];
      let [b, spin, T] = bracket(corner, 90, o.B, o.r);
      const u3 = o.u3 ?? o.u, side = [];
      const two = put([[pad(o.B, o.H, o.r).translate([0, 0, -Z]), M.rubber]], spin);
      b = backScrews(b, side, { ...o, screw: 'back' }, T); b = backScrews(b, side, { ...o, u: u3, screw: 'back' }, T, spin);
      side.push([b, M.metal], [pad(L - off, o.H, o.r).translate([0, 0, -Z]), M.rubber], [rod(o.R - 1, -Z, Z, 40).translate([-o.u, 0, 0]), M.metal], ...two);
      list.push(...put(side, (m) => m.translate([-off, 0, 0])), ...put(side, (m) => m.translate([-off, 0, 0]).mirror([1, 0, 0])));
      const long = CrossSection.union([poly(shape(L, o.H, o.r)), poly(shape(L, o.H, o.r).map(([x, y]) => [-x, y])), poly([[-1, -o.H / 2], [1, -o.H / 2], [1, o.H / 2], [-1, o.H / 2]])]);
      list.push([Manifold.hull([ext(long, o.T - 0.5), ext(long.offset(-0.5, 'Round', 2, 32), o.T)]).translate([0, 0, Z]), M.metal], [ext(long.offset(-0.8, 'Round', 2, 32), 1).translate([0, 0, G]), M.rubber]);
      list.push([rod(o.R - 1, -Z, Z, 40).rotate([0, 90, 0]).translate([0, 0, -Z - u3]), M.metal]);
      const h = o.H / 2 + 45, X = off + o.u, e = -X + o.d;
      spec(sku, { photo: view, pane: [e - 95, e, -h, h], holes: [[-X, 0, o.R]], pane2: { pane: [-e, -e + 95, -h, h], holes: [[X, 0, o.R]] }, pane3: { pane: [u3 - o.d3, u3 - o.d3 + 95, -h, h], holes: [[u3, 0, o.R]], at: [0, -Z], turn: 90 } }, o.dims, est);
      return save(sku, ...nodes(list));
    }
    const wall = String(o.kind).startsWith('wall'), a = wall ? (o.kind === 'wall90' ? 90 : 0) : 180 - o.kind, B = o.B ?? o.A;
    const list = glassSide(o), back = [];
    let [b, spin, T] = bracket(o, a, B, o.rB);
    b = backScrews(b, back, o, T);
    const extra = {};
    if (wall) {
      for (const [x, y, len = 0] of o.wall) {
        const k = sink(o.ws ?? 4.6), one = (dx) => k.translate([-x + dx, y, -Z - T]);
        b = b.subtract(spin(len ? Manifold.hull([one(-len / 2), one(len / 2)]) : one(0)));
      }
    } else {
      list.push(...put(glassSide(o), spin)); b = backScrews(b, back, o, T, spin);
      extra.pane2 = pane2(o, a, o.d2 ?? o.d);
    }
    list.push([b, M.metal], ...back);
    spec(sku, { photo: view, ...pane(0, o), ...extra }, o.dims, est);
    await save(sku, ...nodes(list));
  };
};
