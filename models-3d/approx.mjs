// Детали, которым на чертеже не хватает размеров: недостающее взято с аналогов и пропорций рисунка, это отмечено в est.
export default async (K) => {
  const { M, G, Manifold, CrossSection, poly, ext, rod, disc, lathe, box, boxAt, rrect, hexCut, mesh, group, save, spec, drill, sweep, ribbon, seal, SEAL, butt: B } = K;
  const { P, cyl, butt } = B;
  const rough = 'Модель приблизительная';
  const alongX = (m) => m.rotate([0, 90, 0]);
  /** Винт на поверхности, смотрит вдоль −Y, +Y, −Z или +Z */
  const face = { up: (x, y, z) => (m) => m.rotate([-90, 0, 0]).translate([x, y, z]), out: (x, y, z) => (m) => m.translate([x, y, z]) };
  /** Труба Ø2r вдоль Z с концом, скруглённым вокруг оси (0, z = 0) */
  const roundEnd = (r, L) => rod(r, 0, L, 96).add(rod(r, -r, 0.01, 96).intersect(cyl(0, 0, r, -r, r, 96))).intersect(Manifold.hull([cyl(0, 0, r, -r, r, 96), boxAt(-r, -r, L - 1, r, r, L)]));

  /* A-722E: стена при x = 0, стекло уходит в −X. Накладки 45 × 45 как у A-722 */
  {
    const H = 22.5, k = 1.4144, X = (y) => -(156.9 - y) / k, Z = (x) => (x - 470.7) / k, f = G + 1.4;
    const front = box(X(84.7), -H, -f - 4, X(148.4), H, -f, 0.3), xh = X(117.27);
    const cone = Manifold.hull([rod(5.7, 0, 0.01, 48), rod(3, -2.7, -2.69, 48)]);
    const screw = Manifold.hull([rod(5.5, -0.15, 0, 48), rod(2.9, -2.6, -2.59, 48)]).subtract(hexCut(5, -1.8, 1));
    const flip = (m) => m.mirror([0, 0, 1]).translate([xh, 0, -f - 4]);
    const ax = [-5, f + 5], r = 5, n = 5, w = (2 * H) / n; // шарнир: пять звеньев
    const link = (i) => { const y = -H + i * w; return [y + (i ? 0.15 : 0), y + w - (i < n - 1 ? 0.15 : 0)]; };
    const hinge = (odd) => [...Array(n).keys()].filter((i) => i % 2 === odd).map(link);
    const gaps = (m, odd) => hinge(1 - odd).reduce((q, [a, b]) => q.subtract(cyl(...ax, r + 0.3, a - 0.15, b + 0.15, 96)), m);
    let back = box(X(84.7), -H, f, -10.6, H, f + 4.5, 0.3), wall = box(-4.6, -H, f + 5, 0, H, f + 51, 0.3);
    back = gaps(back.add(boxAt(-11, -H, f, -5, H, f + 4.5)), 0).add(hinge(0).map(([a, b]) => cyl(...ax, r, a, b, 96)).reduce((a, b) => a.add(b)));
    wall = gaps(wall, 1).add(hinge(1).map(([a, b]) => cyl(...ax, r, a, b, 96).add(boxAt(-4.6, a, ax[1], 0, b, ax[1] + 8))).reduce((a, b) => a.add(b)));
    const zc = f + 29.8, toX = (m) => m.rotate([0, -90, 0]).translate([-4.6, 0, zc]); // лицевая сторона смотрит в −X
    wall = wall.subtract(toX(rod(12.6, -1.4, 1, 72).add(rod(10.25, -2.6, 0, 72)).add(Manifold.hull([rod(10.25, -2.6, -2.59, 72), rod(7.4, -5, -4.99, 72)]))));
    const lid = toX(disc(12.4, -1.3, 0, 0.15, 72)), pin = [disc(3, H - 0.6, H + 0.4, 0.2, 40).subtract(hexCut(3, H - 0.4, H + 1))].map((m) => m.rotate([-90, 0, 0]).translate([ax[0], 0, ax[1]]))[0];
    const pad = (a, b) => boxAt(X(86.2), -H + 1, a, X(141.3), H - 1, b);
    spec('A-722E', { photo: [-1, 0.6, 1], pane: [-110, -6, -75, 75], hole: [-28, 0, 9] }, ['Отверстие в стекле Ø18 в 22 мм от кромки', 'Накладка на стекле 45 мм, на стене 51 мм', 'Крышка Ø25 закрывает винт в стене'],
      [rough, 'Ширина 45 мм взята с A-722, на чертеже её нет', 'Толщины и шарнир: по масштабу чертежа, число звеньев условное']);
    await save('A-722E', mesh(front.subtract(flip(cone)), M.metal), mesh(flip(screw), M.face), mesh(pad(-f, -G), M.rubber), mesh(pad(G, f), M.rubber), mesh(rod(8.4, -G, G, 48).translate([xh, 0, 0]), M.plastic),
      mesh(back, M.metal), mesh(wall, M.metal), mesh(lid, M.face), mesh(pin, M.face));
  }

  /* A-SKR-39: две рамки на скотче по обе стороны стекла */
  {
    const frame = (o, z0, z1) => ext(poly(rrect(-30 + o, -50 + o, 30 - o, 50 - o, [0.3, 0.3, 0.3, 0.3])).subtract(poly(rrect(-15 - o, -30 - o, 15 + o, 30 + o, [7, 7, 7, 7]))), z1 - z0, z0);
    const c = 0.35, half = [[Manifold.union([frame(0, G + 1, G + 10 - c), frame(c, G + 9, G + 10)]), M.metal], [frame(0.6, G, G + 1), M.pvcGrey]];
    spec('A-SKR-39', { photo: [0.9, 0.45, 1.1], pane: [-90, 90, -110, 110] }, ['Рамка 100 × 60 × 10 мм', 'Окно 60 × 30 мм, углы R7', 'Клеится на скотч, отверстий в стекле нет'], ['Скотч 1 мм: по масштабу чертежа']);
    await save('A-SKR-39', group('front', ...half.map(([m, k]) => mesh(m, k))), group('back', ...half.map(([m, k]) => mesh(m.mirror([0, 0, 1]), k))));
  }

  /* A-L-2401: неподвижная половина с длинной лицевой пластиной, дверь поворачивается вокруг её дальнего края */
  {
    const H = 30, ax = [126.3, 7.8], S = 26.5;
    const slab = (x0, x1, z0, z1, y0 = -H, y1 = H) => boxAt(x0, y0, z0, x1, y1, z1);
    const ears = [[-H, -S], [S, H]].map(([a, b]) => P([[116, 2], [130, 2], [130, 7.8], [126.3, 11.5], [120, 11.5]], a, b)).reduce((a, b) => a.add(b));
    const fix = slab(0, 130, 0, 2.8).add(slab(0, 60, 0, 11.9)).add(slab(59, 70, 0, 11.9)).add(ears);
    const door = slab(70.6, 126.3, 3.3, 11.9, -S + 0.3, S - 0.3).add(cyl(...ax, 3.7, -S + 0.3, S - 0.3)).subtract(slab(122.6, 140, 0, 7.8).subtract(cyl(...ax, 3.7, -H, H))).add(slab(70.6, 115.2, 3.3, 11.9)).subtract(slab(126.31, 140, 7.8, 20).subtract(cyl(...ax, 3.7, -H, H)));
    await butt('A-L-2401', { ax, H, down: true, turn: true, door, fix, zg: 17.9, eL: 62, eR: 68, dh: 16, pf: 1.9, pb: 1.9, bt: 6.7, pin: 2, photo: [0.8, 0.5, 1.15],
      L: { pad: [2, 58], back: [0, 60], pts: [[12, 0], [42, 0]], step: [54.7, 61] }, R: { pad: [72, 114], back: [70, 130], pts: [[88, 0], [118, 0]], step: [69, 75.3] },
      dims: ['Длина 130 мм, высота 60 мм', 'Между стёклами 6 мм', 'Отверстия в стекле 4 × Ø16 в 20 и 50 мм от кромки'], est: ['Толщины и шарнир: по масштабу чертежа', 'Проушины шарнира 3,5 мм: на чертеже не показаны', 'Винты с обратной стороны: на чертеже только их центры'] });
  }

  /* A-SF-02B: ось в нуле. Глухое стекло (x от 10) спереди, подвижное заходит за него на 71 мм */
  {
    const zf = -12, zm = 12, plate = (o, z0, z1) => ext(poly(rrect(26 + o, -20 + o, 86 - o, 20 - o, [0.4, 20 - o, 20 - o, 0.4])), z1 - z0, z0);
    const plates = (z0, z1) => Manifold.hull([plate(0, z0 + 0.4, z1 - 0.4), plate(0.4, z0, z1)]);
    const lug = (y0, y1) => Manifold.hull([cyl(0, 0, 6, y0, y1), boxAt(25, y0, -6.8, 27, y1, -1.6)]);
    const wall = plates(-6.8, -1.4).add(lug(13.2, 19.5)).add(lug(-19.5, -13.2)), front = plates(-22.4, -17.2);
    const arm = Manifold.hull([cyl(0, 0, 5.6, -12.8, 12.8), boxAt(-11, -12.8, -4, -9, 12.8, 6)]).add(Manifold.hull([box(-22, -19.5, -7, -9, 19.5, 3.5, 0.6), box(-26, -15, -2, -14, 15, 4.5, 0.6)]))
      .add(Manifold.hull([boxAt(-26, -13, -2, -15, 13, 3), disc(14, 2, 3.2, 0.3).translate([-25, 0, 0])]));
    const near = disc(20, 2.6, 7, 0.5, 96).translate([-25, 0, 0]), far = disc(20, zm + 5, zm + 10.5, 0.6, 96).translate([-25, 0, 0]);
    const clear = cyl(0, 0, 6.5, -21, -13).add(cyl(0, 0, 6.5, 13, 21)), body = arm.subtract(clear);
    const post = [36, 66].map((x) => rod(6.4, zf - G, zf + G, 40).translate([x, 0, 0]));
    const hard = [[body, near, far, boxAt(-90, -50, zm - G, 81, 50, zm + G)], [wall, front, boxAt(10, -50, zf - G, 90, 50, zf + G)]];
    const hit = (a) => Math.max(...hard[0].flatMap((d) => hard[1].map((w) => d.rotate([0, a, 0]).intersect(w).volume())));
    if (hit(0) > 1.5) console.log('A-SF-02B: ПЕРЕСЕЧЕНИЕ', hit(0));
    const lim = [-1, 1].map((k) => { let a = 0; while (a < 90 && hit(k * (a + 5)) < 1.5) a += 5; return k * a; }); console.log('A-SF-02B ход', lim.join('…'));
    spec('A-SF-02B', { photo: [0.6, 0.45, -1.1], swing: true, ...(lim[0] > -90 || lim[1] < 90 ? { range: lim } : {}), pane: [-110, 81, -75, 75], hole: [-25, 0, 7], at: [0, zm], pane2: { pane: [10, 130, -75, 75], holes: [[36, 0, 7], [66, 0, 7]], at: [0, zf] } },
      ['Накладка 60 × 40 мм, от края до оси 86 мм', 'Диск Ø40 мм, проушина 39 мм', 'Отверстия Ø14: в глухом стекле в 26 и 56 мм от кромки, в подвижном в 106 мм', 'Створка заходит за глухое стекло на 71 мм, между ними 16 мм'],
      [rough + ': на чертеже только общий вид', 'Толщины и форма плеча: по пропорциям рисунка и фото', 'Петля для гнутого стекла, показана на прямом']);
    const pin = cyl(0, 0, 3, -19.8, 19.8, 40), pads = [[plate(1.5, zf - G - 1.2, zf - G), 0], [plate(1.5, zf + G, zf + G + 1.4), 0]];
    await save('A-SF-02B', group('door', mesh(body.add(near), M.metal), mesh(far, M.metal), mesh(rod(19, 7, zm - G, 72).translate([-25, 0, 0]), M.rubber), mesh(rod(19, zm + G, zm + 5, 72).translate([-25, 0, 0]), M.rubber), mesh(rod(6.4, zm - G, zm + G, 40).translate([-25, 0, 0]), M.plastic)),
      group('wall', mesh(wall, M.metal), mesh(front, M.metal), ...pads.map(([m]) => mesh(m, M.rubber)), ...post.map((m) => mesh(m, M.plastic)), mesh(pin, M.face)));
  }

  /* A-Z-5515: как A-915, гильзы Ø28 глубиной 29 */
  {
    const R = 14, D = 48.5, cup = [[0, 9], [8.7, 9], [8.7, 12]];
    for (let k = 1; k <= 8; k++) { const t = (k * Math.PI) / 16; cup.push([8.7 + (R - 9.1) * Math.sin(t), 12 + 5 * (1 - Math.cos(t))]); }
    cup.push([R, 17.6], [R, D - 0.4], [R - 0.4, D], [0, D]);
    const ball = Manifold.sphere(13.5, 72), low = ball.intersect(boxAt(-20, -20, -20, 20, -0.1, 20)), hole = Manifold.sphere(13.8, 72).intersect(boxAt(-20, -0.1, -20, 20, 20, 20));
    const shell = lathe(cup, 80).subtract(rod(9.75, D - 29, D + 1, 64)).rotate([0, -90, 0]).subtract(hole).add(low);
    const [a, ka] = drill(shell, [[2.2, 4, face.out(-D + 5, 0, R)]]), [b0, kb] = drill(shell.rotate([0, 0, 180]), [[2.2, 4, face.out(D - 5, 0, R)]]);
    const pin = disc(5, 9.3, 12.2, 0.4, 48).subtract(hexCut(5, 10, 13)).rotate([-90, 0, 0]), b = b0.subtract(rod(5.2, 9.5, 14, 48).rotate([-90, 0, 0]));
    sweep('A-Z-5515', [a], [b]);
    spec('A-Z-5515', { photo: [0.5, 0.7, 1], swing: 'bend' }, ['Гильзы Ø28 мм под трубу Ø19, глубина 29 мм'], ['Длина 97 мм взята с A-SC-3A-19: в таблице 34 мм до оси, это меньше глубины гильзы с шаром', 'Шар Ø27 и шейка: как у A-915']);
    await save('A-Z-5515', group('door', mesh(a, M.metal), ...ka), group('wall', mesh(b, M.metal), mesh(pin, M.face), ...kb));
  }

  /* A-SC-2A-19: корпус на трубе вдоль X, под ним поворотный упор. Высота 58, масштаб чертежа 3,724 точки на мм */
  {
    const R = 14.75, top = 15.6, bot = -13.7, foot = top - 58, P0 = [[0, bot], [R - 0.3, bot], [R, bot + 0.3], [R, top - 1.9]];
    for (let i = 5; i >= 0; i--) { const y = (R * i) / 6; P0.push([y, top - 1.9 * (y / R) ** 2]); }
    const up = (m) => m.rotate([-90, 0, 0]);
    const [body, k] = drill(up(lathe(P0, 96)).subtract(alongX(rod(9.5, -30, 30, 72))), [[3, 4, face.up(0, top, 0)]]);
    const b0 = bot - 0.2, collar = up(lathe([[0, b0 - 6], [12.9, b0 - 6], [12.9, b0 - 3], [14.4, b0 - 0.6], [14.4, b0], [0, b0]], 96));
    const plate = box(-9, foot, -12.9, 9, b0 - 5, -6.2, 0.4), hole = rod(2.7, -20, 0, 6).translate([0, foot + 9.9, 0]);
    spec('A-SC-2A-19', { photo: [1, 0.45, 0.75] }, ['Под трубу Ø19, высота 58 мм', 'Поворотная часть Ø25 мм'], ['Корпус Ø29,5, упор 6,7 мм и отверстия: по масштабу чертежа', 'Ширина упора 18 мм: по фото']);
    await save('A-SC-2A-19', mesh(body, M.metal), ...k, mesh(collar.add(plate).subtract(hole), M.metal));
  }

  /* A-SC-8 и A-Z-5512: гильза со срезом 45°. Острый конец у стены при x = 0, труба уходит в −X */
  for (const [sku, A, D, C, L, pipe] of [['A-SC-8-19', 19.5, 27, 33, 60, 19], ['A-SC-8-22', 22.5, 30, 35, 65, 22], ['A-Z-5512', 19.5, 30, 34, 60, 19]]) {
    const r = D / 2, q = Math.SQRT1_2, xm = -(L - C) / 2; // середина среза
    let b = alongX(disc(r, -L, 30, 0.5, 96)).subtract(alongX(rod(A / 2, -L - 1, -L + C - 7, 72)));
    // Срез: длинная сторона при −Z, в конце деталь отражается к +Z, шаг среза L − C на диаметр
    b = b.subtract(ext(poly([[0, -r], [-(L - C), r], [-(L - C), r + 5], [60, r + 5], [60, -r - 5], [((L - C) * 5) / D, -r - 5]]), 80, -40).rotate([90, 0, 0]));
    const dir = Math.atan2(D, L - C), nx = -Math.sin(dir), nz = -Math.cos(dir); // от стены внутрь гильзы
    const bore = (rad, a, c) => rod(rad, a, c, 48).rotate([0, (Math.atan2(nx, nz) * 180) / Math.PI, 0]).translate([xm, 0, 0]);
    b = b.subtract(bore(2.7, -5, 60)).subtract(bore(5.6, 4.5, 60));
    const [m, k] = drill(b.mirror([0, 0, 1]), [[2.4, 3.4, (v) => v.rotate([90, 0, 0]).translate([-L + 7, -r, 0])], [2.4, 3.4, (v) => v.rotate([90, 0, 0]).translate([-L + 18, -r, 0])]]);
    spec(sku, { photo: [0.9, -0.5, 0.3] }, [`Под трубу Ø${pipe}, наружный Ø${D} мм`, `Длина ${L} мм, короткая сторона ${C} мм`, 'Срез 45°'], ['Отверстие под винт в стену, стопорные винты и глубина гнезда: по рисунку и фото']);
    await save(sku, mesh(m, M.metal), ...k);
  }

  /** Поворотная гильза на язычке: ось поворота вдоль Y, труба уходит в +Z */
  const swivel = (d, D, y, zp, zEnd) => {
    const r = D / 2, L = zEnd - zp;
    const t = roundEnd(r, L).subtract(rod(d / 2, 13.5, L + 1, 72)).subtract(cyl(0, 0, r + 1, -r - 1, -r + 1.7, 96));
    const [b, k] = drill(t, [[2.1, 3, face.up(0, r, L - 14)]]);
    const head = disc(4.6, r - 0.7, r + 1, 0.4, 40).subtract(boxAt(-3.4, -0.6, r + 0.2, 3.4, 0.6, r + 3)).subtract(boxAt(-0.6, -3.4, r + 0.2, 0.6, 3.4, r + 3)).rotate([-90, 0, 0]);
    const seat = b.subtract(rod(4.9, r - 0.9, r + 3, 40).rotate([-90, 0, 0])), to = (m) => m.translate([0, y, zp]);
    const set = group('screws', ...k); set.position.set(0, y / 1000, zp / 1000);
    return { nodes: [mesh(to(seat), M.metal), mesh(to(head), M.face), set], floor: y - r + 1.5 };
  };
  /** Язычок толщиной t под гильзой от плоскости z0 */
  const tongue = (y1, t, z0, zp, w, r) => Manifold.hull([cyl(0, zp, r, y1 - t, y1), boxAt(-w, y1 - t, z0, w, y1, z0 + 1)]);

  /* A-SC-10: пластина на стене. Строится от стены z = 0 в +Z, потом стена встаёт на x = 0, труба уходит в −X */
  for (const [sku, d, D] of [['A-SC-10-19', 19, 25], ['A-SC-10-22', 22, 28]]) {
    const zp = 8 + D / 2, y = 3, s = swivel(d, D, y, zp, 63);
    let p = box(-17.5, -17.5, 0, 17.5, 17.5, 4, 0.5).add(tongue(s.floor, 4, 3, zp, 14, 13));
    for (const x of [-12.7, 12.7]) p = p.subtract(rod(2.4, -1, 5, 32).translate([x, 3, 0])).subtract(Manifold.hull([rod(2.4, 2, 2.01, 32), rod(4.4, 4, 4.1, 32)]).translate([x, 3, 0]));
    const all = group('mount', mesh(p, M.metal), ...s.nodes); all.rotation.y = -Math.PI / 2;
    spec(sku, { photo: [-1, 0.55, 0.65] }, [`Под трубу Ø${d}, наружный Ø${D} мм`, 'От стены 63 мм, гильза 55 мм', 'Ширина пластины 35 мм'], [rough + ': на чертеже общий вид и таблица', 'Высота пластины 35 мм, язычок и винты: по пропорциям рисунка и фото']);
    await save(sku, all);
  }

  /* A-SC-11: зажим на верхнюю кромку стекла (y = 0), гильза сбоку */
  for (const [sku, d, D] of [['A-SC-11-19', 19, 25], ['A-SC-11-22', 22, 28]]) {
    const W = 10.5, zp = W + 1 + D / 2, y = 6 - D / 2, s = swivel(d, D, y, zp, zp - D / 2 + 55);
    let c = box(-17.5, -29, -W, 17.5, 6, W, 0.5).subtract(boxAt(-20, -40, -5.5, 20, 0.5, 5.5));
    for (const k of [-1, 1]) c = c.subtract(ext(poly([[k * (W + 1), -24], [k * (W + 1), -31], [k * 5.4, -31], [k * 6, -29]]), 50, -25).rotate([0, -90, 0]).mirror([1, 0, 0]));
    c = c.add(tongue(s.floor, 4, W - 1, zp, 14, 13));
    const [b, k] = drill(c, [[2.8, 4, face.out(0, s.floor - 10, W)]]);
    const pads = [-1, 1].map((q) => boxAt(-16.5, -27, q > 0 ? G : -5.5, 16.5, -0.5, q > 0 ? 5.5 : -G));
    spec(sku, { photo: [0.8, 0.55, 1], pane: [-70, 70, -110, 0] }, [`Под трубу Ø${d}, наружный Ø${D} мм`, 'Гильза 55 мм, зажим толщиной 21 мм', 'Стекло 6…10 мм'], [rough + ': на чертеже общий вид и таблица', 'Размеры C и L в таблице не сходятся с рисунком: 55 мм взято для гильзы, как у A-SC-10, 21 мм для толщины зажима', 'Зажим 35 × 35 мм: по пропорциям рисунка и A-SC-10']);
    await save(sku, mesh(b, M.metal), ...k, ...pads.map((m) => mesh(m, M.rubber)), ...s.nodes);
  }

  /* A-B-ST-4213: контур с чертежа. Стекло входит снизу (кромка y = 0), штанга лежит плашмя вдоль X */
  {
    const w = 15, Y = (u) => 44 - u, Zv = (v) => v - 11.5;
    const o = [[0, 0], [60, 0], [60, 5.15], [44, 5.15], [44, 17.85], [60, 17.85], [60, 23], [21, 23], [21, 40], [0, 40]];
    // Контур (z, y) выдавлен вдоль X
    const pr = (pts, x0, x1) => ext(poly(pts.map(([u, v]) => [-Zv(v), Y(u)])), x1 - x0).rotate([0, 90, 0]).translate([x0, 0, 0]);
    const inner = [[4.7, 4.7], [16.8, 4.7], [16.8, 35.3], [4.7, 35.3]];
    const body = pr(o, -w, w).subtract(pr(inner, -w - 1, w + 1));
    const [b, k] = drill(body, [-6, 6].flatMap((x) => [[2.5, 3, face.out(x, Y(10.5), Zv(40))], [3, 3, face.out(x, Y(52), Zv(23))]]));
    spec('A-B-ST-4213', { photo: [0.9, 0.55, 1], pane: [-70, 70, -110, 0] }, ['Контур 60 × 40 мм из чертежа', 'Гнездо под штангу 31 × 12 мм', 'Паз под стекло 13,5 мм, глубина 16 мм'], ['Длина вдоль штанги 30 мм: на чертеже её нет, взята по фото', 'Место винтов: по фото']);
    const pads = [boxAt(-w + 0.6, -15, -6.3, w - 0.6, -0.3, -G), boxAt(-w + 0.6, -15, G, w - 0.6, -0.3, 6.3)];
    await save('A-B-ST-4213', mesh(b, M.metal), ...k, ...pads.map((m) => mesh(m, M.rubber)));
  }

  /* A-SR-95: телескопическая штанга вдоль Z. Стекло при z = 0, срез у стены на другом конце. Между винтами 300 мм */
  {
    const r = 13.5, L = 300, zw = L + r, C = 33; // zw: острый конец
    const pipe = (rad, a, b, c = 0.4) => disc(rad, a, b, c, 96);
    let sleeve = pipe(r, zw - 60, zw + 20).subtract(rod(11.1, zw - 61, zw - 60 + C - 7, 72));
    sleeve = sleeve.subtract(ext(poly([[-(zw), r], [-(zw - 27), -r], [-(zw - 27), -r - 5], [-(zw + 40), -r - 5], [-(zw + 40), r + 5], [-(zw + 5), r + 5]]), 80, -40).rotate([0, 90, 0]));
    const q = 45, bore = (rad, a, b) => rod(rad, a, b, 48).rotate([-90 - q, 0, 0]).translate([0, 0, zw - 13.5]);
    sleeve = sleeve.subtract(bore(2.7, -5, 60)).subtract(bore(5.6, 4.5, 60));
    const outer = pipe(11, 62, zw - 40), ring = pipe(12, 58, 64, 0.8), inner = pipe(8.2, 6, 70);
    let knob = pipe(8.2, -13, 7, 1.2); for (const z of [-10, -6.4, -2.8]) knob = knob.subtract(rod(9, z, z + 1, 64).subtract(rod(7.2, z - 1, z + 2, 64)));
    const bar = inner.add(knob), dot = (rad, z) => disc(4, rad - 0.6, rad + 1.4, 0.4, 40).subtract(boxAt(-5, -0.5, rad + 0.7, 5, 0.5, rad + 3)).rotate([-90, 0, 0]).translate([0, 0, z]);
    const neck = rod(6.5, 0, 6, 48).rotate([90, 0, 0]).translate([0, -7, 0]);
    let clamp = box(-11, -45, -11.5, 11, -12, 11.5, 0.5).subtract(boxAt(-12, -50, -7, 12, -17, 7));
    clamp = clamp.subtract(ext(poly([[-11.6, -40], [-7, -46], [-12, -46]]), 40, -20).rotate([0, -90, 0]).mirror([1, 0, 0])).subtract(ext(poly([[11.6, -40], [7, -46], [12, -46]]), 40, -20).rotate([0, -90, 0]).mirror([1, 0, 0]));
    const [c, k] = drill(clamp.add(neck), [[3, 3, face.out(0, -31, 11.5)]]);
    const pads = [boxAt(-10, -44, G, 10, -17.5, 7), boxAt(-10, -44, -7, 10, -17.5, -G)];
    spec('A-SR-95', { photo: [1, 0.5, -0.6], pane: [-110, 110, -140, -17] }, ['Длина регулируется от 270 до 450 мм, показана 300', 'Стекло 6…12 мм, срез у стены 45°'], [rough + ': на чертеже общий вид и длина', 'Гильза у стены Ø27 взята с A-SC-8-19, трубы Ø22 и Ø16 и зажим: по пропорциям рисунка']);
    await save('A-SR-95', group('mount', mesh(sleeve, M.metal)), group('bar', mesh(outer.add(ring), M.metal), mesh(bar, M.metal), mesh(dot(11, 78), M.face), mesh(dot(11, 92), M.face), mesh(dot(8.2, 0), M.face)), group('clamp', mesh(c, M.metal), ...k, ...pads.map((m) => mesh(m, M.rubber))));
  }

  /* A-PS-30: крестовина с коробом в углу. Первое стекло в −X (Z = 0), второе в +Z */
  {
    const h = 4.8, x0 = 0.9, xc = x0 + h, end = x0 - 0.6 - 11, line = (...p) => ribbon(p, 1.2);
    const arm = (f) => [line(f(x0, h), f(-4, h + 0.25), f(-8, h + 0.05), f(end, h - 0.2)), line(f(x0, -h), f(-4, -h - 0.25), f(-8, -h - 0.05), f(end, -h + 0.2))];
    const one = arm((x, z) => [x, -z]), two = arm((x, z) => [xc + z, h + x0 - x]); // контур в (x, z)
    const cs = CrossSection.union([...one, ...two, line([x0, h], [x0, -h], [x0 + 2 * h, -h], [x0 + 2 * h, h], [x0, h])]);
    spec('A-PS-30', { photo: [0.6, 1, 0.8], profile: true, pane: [-60, 0], pane2: { pane: [0, 60], at: [xc, h + 0.9], turn: -90 } }, ['Стык стёкол под 90°, стекло 8 мм', 'Длина 2200 или 3000 мм'], ['На чертеже стекло около 5 мм: паз и короб раздвинуты под 8 мм', 'Полки 11 мм от короба, толщина 1,2 мм: по масштабу чертежа']);
    await seal('A-PS-30', [2200, 3000], [[cs, M.pvc, 'pvc']]);
  }
};
