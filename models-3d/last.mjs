// Последние детали с пригодным чертежом: A-321, A-Z-8411, A-SH-S122, A-SF-09D, A-SF-13D, A-PS-58M.
export default async (K) => {
  const { M, G, Manifold, CrossSection, poly, rod, disc, lathe, boxAt, hexCut, mesh, group, save, spec, seal3, seal, SEAL, hinge, butt: B } = K;
  const base = { T: 4, pad: 2, E: 12, H: 27.5, style: 'flat', barrel: 6.2, playY: 1.2, play: 0.6, notch: { len: 22, y: [[-16, 16]] }, seam: { len: 21.7, y: [-15.9, 15.9] }, kind: 'wall', front: true };

  /* A-321: вырез сужается к концу и соединён прорезью с отверстием Ø17 */
  {
    const up = [[0, 23], [23, 23]], r = 7, tilt = Math.atan2(3, 21);
    for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - tilt - ((Math.PI / 2 - tilt) * i) / 8; up.push([44 + r * Math.cos(a), 13 + r * Math.sin(a)]); }
    up.push([51, 1]);
    const a0 = Math.asin(1 / 8.5); for (let i = 0; i <= 20; i++) { const a = Math.PI - a0 - ((Math.PI - a0) * i) / 20; up.push([68 + 8.5 * Math.cos(a), 8.5 * Math.sin(a)]); }
    const raw = [...up.map(([x, y]) => [x, -y]), ...up.slice(0, -1).reverse()];
    await hinge('A-321', { ...base, pad: 0.6, H: 27, W: 81, shape: 'wedge', hx: 66, hg: 68, ge: 12, g: 1.2, barrel: 4, boltY: 10.5, cut: [51, 23, { raw }], screws: [[-39, 0], [-66, 0]],
      dims: ['Накладка 81 мм, от стены 87 мм', 'Пластина 55 × 41 мм, отверстия через 40 мм', 'Вырез в стекле 51 × 46 мм, отверстие Ø17 в 68 мм от кромки'],
      est: ['Толщины, прорезь 2 мм и винты: по масштабу чертежа'],
      plate: { z0: 10.5, z1: 31.5, h: 27.5, t: 4.5, r: 0.5, hole: [5.5, 9.5], tongue: [-9.5, 10.6, 15], at: [[21, -20], [21, 20]] } });
  }
  /* A-Z-8411: накладка серии 84, пластина с одним винтом с другой стороны стекла */
  await hinge('A-Z-8411', { ...base, W: 112, shape: 'long', hx: 97, hg: 97, g: 0.6, cut: [63.5, 22.5, { c: [41, 0, 22.5] }], holes: [[97, 0, 10]], screws: [[-37.5, 0], [-97, 0]],
    dims: ['Накладка 112 × 55 мм', 'Винты в 37,5 и 97 мм от края', 'Вырез в стекле 63,5 × 45 мм и отверстие Ø20', 'Пластина 60,5 × 55 мм, три отверстия'], est: ['Толщина накладок 4 мм и форма пластины: по масштабу чертежа'],
    plate: { z0: 11.35, z1: 30.2, h: 27.5, t: 4.5, r: 0.3, hole: [5.2, 11], tongue: [-30.3, 11.4, 14.7], at: [[20.4, -20], [20.4, 20], [-20.2, 0]] } });

  /* A-SH-S122: ось вынесена от стекла. План: x от стены, z поперёк стекла */
  {
    const { butt, P, cyl, B: box } = B, H = 45, ax = [14.3, 51.7], n = 21.9;
    const ear = P([[0, 45], [0, 55], [12.7, 58.2], [14.3, 58.4], [14.3, 45]], -H, H).add(cyl(...ax, 6.7, -H, H)).subtract(box(6, 40, -n - 0.8, n + 0.8, 40, 60));
    const wall = P([[0, 0], [6, 0], [6, 55], [0, 55]], -H, H).subtract(cyl(19, 35.5, 15, -H - 1, H + 1, 128)).add(ear).subtract(cyl(...ax, 7.2, -n - 0.8, n + 0.8, 96));
    const door = P([[22, 45], [27, 45], [27, 45.25], [57, 45.25], [57, 51], [22, 51]], -H, H).add(P([[14.3, 45], [23, 45], [23, 51], [14.3, 51]], -n, n)).add(cyl(...ax, 6.7, -n, n));
    await butt('A-SH-S122', { ax, H, turn: true, door, wall: [[wall, M.metal]], zg: 40.25, eR: 8, sy: 25, dh: 14, pin: 3, pf: 1, pb: 1, bt: 5.75,
      R: { pad: [24, 55], back: [22, 57], hole: 42, screws: [], step: [21, 27, 2.75] },
      dims: ['Высота 90 мм, от стены 57 мм, ширина 55 мм', 'Накладки 35 × 90 мм', 'От стены до стекла 8 мм', 'Отверстия в стекле 2 × Ø14 в 34 мм от кромки, через 50 мм'],
      est: ['Толщины и шарнир: по масштабу чертежа', 'Стекло на чертеже 6,5 мм: под 8 мм накладки тоньше на 1,75 мм', 'Отверстия в стену и винты: на чертеже не показаны'] });
  }

  /* A-SF-09D и A-SF-13D: труба Ø20 с точечными держателями, ось шарнира вертикальная. x от оси к двери, z от трубы к стеклу */
  {
    const zg = 22, zf = zg - G, zb = zg + G, X = (m, x) => m.translate([x, 0, 0]);
    const tubeX = (x0, x1, r = 10) => rod(r, x0, x1, 96).rotate([0, 90, 0]);
    const eye = (r, h) => rod(r, -h, h, 96).rotate([90, 0, 0]);
    const cone = [[0, -2], [7.5, -2], [7.5, 0]]; for (let i = 0; i <= 10; i++) { const a = i / 10; cone.push([7.5 + 5 * a ** 1.35, 10 * a]); } cone.push([12.5, 16.5], [0, 16.5]);
    const holder = (x) => [[X(lathe(cone, 72), x), M.metal], [X(rod(12, 16.5, zf, 64), x), M.rubber], [X(rod(4.75, zf, zb, 40), x), M.plastic], [X(rod(12, zb, zb + 1.5, 64), x), M.rubber],
      [X(disc(12.5, zb + 1.5, zb + 6, 0.4, 72).subtract(hexCut(5, zb + 4, 60)), x), M.metal]];
    // Половина с язычком: труба входит между щёк вилки
    const tongue = tubeX(9.9, 80).subtract(eye(10, 30)).add(tubeX(-5.4, 20).intersect(boxAt(-6, -3.9, -10, 20, 3.9, 10)).subtract(boxAt(-20, -30, -30, 0, 30, 30).subtract(eye(5.5, 40).add(boxAt(0, -30, -30, 1, 30, 30)))));
    const door = [[tongue, M.metal], ...holder(36), ...holder(66)];
    // Вилка: щёки сверху и снизу язычка, конец по дуге
    const fork = (x0) => tubeX(x0, 8).intersect(boxAt(x0, -10, -8.65, 8, 10, 8.65)).intersect(eye(6.4, 20).scale([1, 1, 1.6]).add(boxAt(x0, -20, -20, 0, 20, 20))).subtract(boxAt(-9.6, -4.2, -20, 20, 4.2, 20));
    const pin = [[eye(2.9, 9.2), M.face]];
    const place = (l) => l.map(([m, k]) => [m.rotate([0, 180, 0]), k]);
    const slab = (x0, x1) => boxAt(x0, -50, zf, x1, 50, zb);
    const make = async (sku, fix, glass, extra, dims, est, photo) => {
      const hard = (l) => l.filter(([, k]) => k !== M.plastic && k !== M.face).map(([m]) => m), dm = [...hard(place(door)), slab(-14, 90).rotate([0, 180, 0])];
      if (glass) dm[dm.length - 1] = slab(3, 90).rotate([0, 180, 0]);
      const wm = [...hard(place(fix)), ...(glass ? [glass.rotate([0, 180, 0])] : [boxAt(20, -100, -200, 30, 100, 200)])];
      const hit = (a) => Math.max(...dm.flatMap((d) => wm.map((w) => d.rotate([0, a, 0]).intersect(w).volume())));
      if (hit(0) > 1.5) console.log(sku, 'ПЕРЕСЕЧЕНИЕ', hit(0).toFixed(1));
      const lim = [-1, 1].map((k) => { let a = 0; while (a < 90 && hit(k * (a + 5)) < 1.5) a += 5; return k * a; });
      console.log(sku, 'ход', lim.join('…'));
      const e = glass ? -3 : 14;
      spec(sku, { photo, swing: true, ...(lim[0] > -90 || lim[1] < 90 ? { range: lim } : {}), pane: [e - 110, e, -75, 75], holes: [[-36, 0, 6], [-66, 0, 6]], at: [0, -zg], ...extra }, dims, est);
      await save(sku, group('door', ...place(door).map(([m, k]) => mesh(m, k))), group('wall', ...place([...fix, ...pin]).map(([m, k]) => mesh(m, k))));
    };
    const common = ['Держатели, вилка и скругления: по масштабу чертежа', 'На чертеже стекло 6 мм, показано 8 мм'];
    // Фланец у стены при x = −20
    let flange = tubeX(-20, -15, 32.5).add(tubeX(-15, -12, 15)).add(fork(-12.5));
    const scr = [];
    for (const a of [90, 210, 330]) {
      const y = 23 * Math.sin((a * Math.PI) / 180), z = 23 * Math.cos((a * Math.PI) / 180), hole = Manifold.hull([rod(2.6, -17.6, -17.5, 32), rod(5, -15, -14.9, 32)]).add(rod(2.6, -21, -15, 32)).rotate([0, 90, 0]);
      flange = flange.subtract(hole.translate([0, y, z]));
    }
    await make('A-SF-09D', [[flange, M.metal]], null, {}, ['От стены 100 мм, труба Ø20, фланец Ø65 мм', 'Ось в 20 мм от стены', 'Отверстия в стекле 2 × Ø12 в 50 мм от кромки, через 30 мм'], [...common, 'Три отверстия во фланце: по фото'], [-0.75, 0.5, 1.15]);
    const mir = (l) => l.map(([m, k]) => [m.mirror([1, 0, 0]), k]);
    const half = tubeX(-80, -10).add(fork(-10.5));
    await make('A-SF-13D', [[half, M.metal], ...mir([...holder(36), ...holder(66)])], slab(-90, -3), { pane2: { pane: [3, 113, -75, 75], holes: [[36, 0, 6], [66, 0, 6]], at: [0, -zg] } },
      ['Длина 160 мм, труба Ø20 мм', 'Между стёклами 6 мм', 'Отверстия в стекле 4 × Ø12 в 33 мм от кромки, через 30 мм'], [...common, 'Показан вариант без скоса кромки'], [0.55, 0.5, 1.15]);
  }

  /* A-PS-58M: магнитный притвор трёх стёкол. Ширина 31 мм даёт масштаб; ножки среднего профиля укорочены до размера 10 мм */
  {
    const q = seal3('A-PS-58M', 'p150', 31 / 52.3, [[469.1, 698.5], [1, 0]]), { c } = q, cut = 719.2 - 698.5 - 10 / (31 / 52.3), y0 = 706.6, k = 1 - cut / 11;
    const low = ([x, y]) => [x, y < y0 ? y : y < y0 + 11 ? y0 + (y - y0) * k : y - cut];
    for (const i of [102, 103, 104, 105, 106, 107, 108]) c[i] = c[i].map((l) => l.map(low));
    const L = q.side(9.6), R = q.side(9.6, [[521.4, 698.5], [-1, 0]]), C = q.side(9.7, [[495.25, 719.2 - cut], [0, -1]]);
    const flip = (l) => l.map(([x, y]) => [990.44 - x, y]);
    const box = [[497.83, 692.7], [501.24, 689.29], [501.7, 689.1], [502.12, 689.29], [510.98, 698.15], [511.2, 698.6], [510.99, 699.04], [507.57, 702.45]];
    const mr = q.area(c[1][0]), ml = q.area(c[1][3]), mc = q.area(c[1][1]).add(q.area(c[1][2]));
    const right = CrossSection.union([R.chan(89), q.area(box), ...[[30, 41], [40, 31], [29, 42], [28, 87]].map((r) => q.rib(...r)), R.lip(36, 37), R.lip(78, 79)]).subtract(mr);
    const left = CrossSection.union([L.chan(90), q.area(flip(box)), ...[[61, 70], [69, 62], [60, 71], [59, 72]].map((r) => q.rib(...r)), L.lip(81, 82), L.lip(84, 85)]).subtract(ml);
    const half = [[495.22, 691.05], [496.2, 691.2], [496.89, 691.77], [509.07, 703.95], [509.5, 704.7], [508.9, 704.75], [504.9, 708.62], [495.22, 698.95]], leg = [[509.2, 704.4], [509.5, 706.6], [507.2, 717.9]].map(low), foot = [[506.6, 715.4], [505, 715.4], [504, 718.2], [507, 718.2]].map(low);
    const mid = CrossSection.union([C.chan(108), q.area(half), q.area(flip(half)), q.line(...leg), q.line(...flip(leg)), q.area(foot), q.area(flip(foot)), C.lip(102, 103), C.lip(105, 106)]).subtract(mc);
    console.log('A-PS-58M, третье стекло', q.map([495.25, 719.2 - cut]), [left, right, mid].map((m) => m.decompose().length));
    await seal('A-PS-58M', SEAL, [[left, M.pvc, 'pvc'], [right, M.pvc, 'pvc'], [mid, M.pvc, 'pvc'], [CrossSection.union([ml, mr, mc]), M.magnet, 'magnet']]);
    spec('A-PS-58M', { photo: [0.25, 1, 0.9], profile: true, pane: [-60, 0], pane2: { pane: [31, 91] }, pane3: { pane: [0, 60], at: [15.5, 10], turn: -90 } }, ['Разрез из чертежа', 'Между стёклами 31 мм', 'До среднего стекла 10 мм от оси двух других'],
      ['Толщина лепестков 0,5 мм: по масштабу чертежа', 'Стекло на чертеже тоньше 8 мм: паз раздвинут под 8 мм', 'Ножки среднего профиля короче, чем нарисованы: взят размер 10 мм']);
  }
};
