// Кнобы и ручки, которые предлагает конструктор. Стекло 8 мм в плоскости Z = 0, ось болта в начале координат
export default async (K) => {
  const { M, G, Manifold, poly, ext, rod, disc, box, boxAt, lathe, mesh, group, save, spec, drill, contours, svgDir, bow } = K;
  const flip = (m) => m.mirror([0, 0, 1]), Z0 = G + 1, near = 0.01;
  const put = (list, f = (m) => m) => list.map(([m, k]) => mesh(f(m), k));
  const bolt = (r, x = 0, y = 0) => [rod(r, -G - 2, G + 2, 32).translate([x, y, 0]), M.metal];
  const washer = (r, k = M.rubber) => [rod(r, G, Z0, 96), k];
  const hole = (d) => `Отверстие в стекле Ø${d}`, SC = 'по масштабу чертежа';
  const clean = (p) => p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > near);

  /** Кноб: half спереди, back сзади (по умолчанию такой же). items: [артикул, размеры, допущения, Ø отверстия] */
  async function knob(items, half, bolts, { back = half, turn, view = {} } = {}) {
    for (const [sku, dims, est, d, extra = {}] of items)
      spec(sku, { ...(sku === items[0][0] ? {} : { file: items[0][0] }), photo: [0.9, 0.35, 0.9], pane: [-60, 60, -60, 60], hole: [0, 0, d / 2], ...view, ...extra }, [...dims, hole(d)], est);
    await save(items[0][0], group('front', ...put(half)), group('back', ...put(back, turn ?? flip)), group('bolts', ...put(bolts)));
  }
  /** Половина контура вращения из чертежа: точки ниже оси cy, от стекла x0 наружу */
  function outline(file, index, cy, x0, kx, ky, L) {
    let p = contours(`${svgDir}/${file}.svg`, 6, 1)[index][0].map(([x, y]) => [(y - cy) / ky, Math.abs(x - x0) / kx]);
    const start = p.findIndex((q, i) => q[0] > 0 && p[(i + p.length - 1) % p.length][0] <= 0);
    p = [...p.slice(start), ...p.slice(0, start)].filter((q) => q[0] > 0);
    if (p[0][1] > p.at(-1)[1]) p.reverse();
    return lathe([[0, Z0], ...clean([[p[0][0], 0], ...p.filter((q) => q[0] > 1.5)]).map(([r, z]) => [r, Z0 + z]), [0, Z0 + L]], 128);
  }

  /* A-Z-5103: грибок Ø40, буртик у стекла */
  {
    const c = contours(`${svgDir}/A-Z-5103-p137.svg`, 8, 1)[3].filter((s) => s.every(([, y]) => y > 439.1)), kx = 35.37 / 25, ky = 55.78 / 40;
    const pts = [[0, Z0], [11.15, Z0], [11.15, Z0 + 3]];
    const run = c.map((s) => s.map(([x, y]) => [(y - 439.12) / ky, Z0 + (441.08 - x) / kx])).map((s) => (s[0][1] > s.at(-1)[1] ? s.reverse() : s)).filter((s) => s.at(-1)[1] - s[0][1] > 1).sort((a, b) => a[0][1] - b[0][1]);
    for (const s of run) for (const q of s) if (q[1] >= pts.at(-1)[1] - 1e-3) pts.push(q);
    const e = pts.at(-1); // торец: дуга от кромки до Z0 + 25
    for (let i = 1; i <= 12; i++) { const r = e[0] * (1 - i / 12); pts.push([r, Z0 + 25 - (Z0 + 25 - e[1]) * (r / e[0]) ** 2]); }
    await knob([['A-Z-5103', ['Диаметр 40 мм, длина 25 мм'], ['Контур и буртик Ø22: ' + SC, 'Есть диаметр 50 мм, показан 40'], 12]], [[lathe(clean(pts), 128), M.metal], washer(9.6)], [bolt(4)]);
  }

  /* A-H-691 и такие же: катушка Ø32 × 26 */
  {
    const est = ['Контур: ' + SC], cap = ['Диаметр 32 мм, длина 26 мм'];
    await knob([['A-H-691', cap, [...est, 'Диаметр отверстия в PDF не указан, взят как у AX-691'], 10], ['A-SK-01', cap, [...est, 'Диаметр отверстия в PDF не указан, взят как у AX-691'], 10],
      ['AX-691', cap, [...est, 'В описании 30 × 26, на чертеже диаметр 32'], 10], ['AT-SK-01', cap, [...est, 'В описании 30 × 26, на чертеже диаметр 32'], 10]],
    [[outline('A-H-691-p135', 41, 575.76, 454.86, 46.17 / 26, 56.59 / 32, 26), M.metal], washer(14.4)], [bolt(3)]);
  }
  /* A-606: катушка с узким воротником у стекла */
  await knob([['A-606', ['Длина 24 мм'], ['Диаметр 30 мм и контур: ' + SC], 10]], [[outline('A-606-p137', 22, 544.01, 437.51, 44.84 / 24, 44.84 / 24, 24), M.metal], washer(13.6)], [bolt(3.4)]);

  /* Цилиндр с двумя канавками и выпуклым торцом, пропорции чертежа A-H-694 */
  const ribbed = (D, L) => {
    const s = L / 48.46, R = D / 2, q = R * (22.45 / 25.4), z = (v) => Z0 + v * s;
    const P = [[0, z(0)], [R, z(0)], [R, z(8.48)], [q, z(8.48)], [q, z(14.41)], [R, z(14.41)], [R, z(27.11)], [q, z(27.11)], [q, z(33.05)], [R, z(33.05)], [R, z(46.77)]];
    for (let i = 5; i >= 0; i--) { const y = (R * i) / 6; P.push([y, z(48.46 - 1.69 * (y / R) ** 2)]); }
    return lathe(P, 128);
  };
  const two = ['Канавки и выпуклый торец: ' + SC, 'Есть размер 50 × 44, показан 30 × 29'];
  await knob([['A-H-694', ['Диаметр 30 мм, длина 29 мм'], two, 9], ['A-SK-02', ['Диаметр 30 мм, длина 29 мм'], two, 9]], [[ribbed(30, 29), M.metal], washer(15)], [bolt(4)]);
  const button = [[disc(15, Z0, Z0 + 5, 0.4, 128), M.metal], washer(15)];
  await knob([['A-H-694S', ['Диаметр 30 мм, длина 29 мм', 'Сзади заглушка Ø30 × 5 мм'], [two[0]], 9]], [[ribbed(30, 29), M.metal], washer(15)], [bolt(4)], { back: button });

  /* Цилиндр с выемкой под палец, пропорции чертежа A-H-696. Выемка смотрит в +X */
  const dimple = (D, L) => {
    const R = D / 2, kz = L / 47.86, kr = R / 25.4, P = [[0, Z0], [R, Z0], [R, Z0 + 46.03 * kz]];
    for (let i = 5; i >= 0; i--) { const y = (R * i) / 6; P.push([y, Z0 + (47.86 - 1.83 * (y / R) ** 2) * kz]); }
    const a = 11.625 * kz, d = 7.94 * kr, r = (a * a + d * d) / (2 * d);
    return lathe(P, 128).subtract(rod(r, -D, D, 128).rotate([90, 0, 0]).translate([R - d + r, 0, Z0 + 23.015 * kz]));
  };
  await knob([['A-H-696', ['Диаметр 32 мм, длина 30 мм'], ['Выемка: ' + SC, 'Есть размеры 40 × 44 и 50 × 44, показан 32 × 30'], 12]], [[dimple(32, 30), M.metal], washer(16)], [bolt(5)]);
  await knob([['A-H-696S', ['Диаметр 32 мм, длина 30 мм', 'Сзади заглушка толщиной 5 мм'], ['Выемка: ' + SC, 'Есть размеры 22 × 30 и 30 × 28, показан 32 × 30'], 9]], [[dimple(32, 30), M.metal], washer(16)], [bolt(4)], { back: [[disc(16, Z0, Z0 + 5, 0.4, 128), M.metal], washer(16)] });
  await knob([['AX-696', ['Диаметр 29 мм, длина 30 мм'], ['Выемка: ' + SC], 10], ['AT-SK-09', ['Диаметр 29 мм, длина 30 мм'], ['Выемка: ' + SC], 10]], [[dimple(29, 30), M.metal], washer(14.5)], [bolt(4)]);

  /* A-H-697: конус из колец */
  {
    const kx = 54.82 / 33, ky = 58.47 / 32, z = (x) => Z0 + (487.74 - x) / kx, r = (y) => (y - 772.94) / ky, P = [[0, Z0], [8.1, Z0]];
    for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 8; P.push([8.1 + 0.9 * Math.cos(a), Z0 + 0.95 + 0.95 * Math.sin(a)]); }
    P.push([7.5, z(484.6)]);
    const rings = [[[481.89, 786.64], [479.31, 788.24], [476.71, 789.82], [474.09, 791.36], [471.44, 792.83], [468.74, 794.22]], [[466.54, 795.26], [464.75, 796.04], [462.94, 796.77], [461.12, 797.46], [459.27, 798.1], [457.41, 798.7]],
      [[455.21, 799.34], [453.41, 799.82], [451.59, 800.25], [449.76, 800.63], [447.93, 800.97], [446.09, 801.26]], [[443.88, 801.54], [442.43, 801.69], [440.97, 801.83], [439.51, 801.95], [438.04, 802.06], [436.58, 802.17]]];
    rings.forEach((ring, i) => {
      if (i) { const a = rings[i - 1].at(-1), b = ring[0]; P.push([r(a[1]) - 0.8, z(a[0])], [r(b[1]) - 0.8, z(b[0])]); }
      for (const [x, y] of ring) P.push([r(y), z(x)]);
    });
    for (let i = 7; i >= 0; i--) { const y = (16 * i) / 8; P.push([y, Z0 + 33 - (3.65 / kx) * (y / 16) ** 2]); }
    await knob([['A-H-697', ['Диаметр 32 мм, длина 33 мм', 'Воротник Ø18 мм'], ['Кольца конуса: ' + SC, 'Глубина канавок 0,8 мм'], 9]], [[lathe(clean(P), 128), M.metal], washer(14.1)], [bolt(4)]);
  }

  /* A-SK-04: цилиндр Ø50 × 45 с плоским срезом 13 мм, срез смотрит в +X */
  {
    const cut = [[12, Z0 - 1], [30, Z0 - 1], [30, Z0 + 37], [25, Z0 + 37]];
    for (let i = 1; i <= 24; i++) { const a = Math.PI / 2 + (Math.PI / 2) * (i / 24); cut.push([25 + 13 * Math.cos(a), Z0 + 24 + 13 * Math.sin(a)]); }
    const body = disc(25, Z0, Z0 + 45, 0.4, 160).subtract(ext(poly(cut), 80, -40).rotate([90, 0, 0]));
    await knob([['A-SK-04', ['Диаметр 50 мм, длина 45 мм'], ['Срез глубиной 13 мм: ' + SC], 12]], [[body, M.metal], [rod(16, G, Z0, 64).intersect(boxAt(-30, -30, 0, 11.5, 30, 9)), M.rubber]], [bolt(3)]);
  }

  /* Квадратные */
  {
    const [stem, screws] = drill(box(-7.5, -7.5, Z0, 7.5, 7.5, Z0 + 19.5, 0.3), [[2, 4, (m) => m.rotate([0, 90, 0]).translate([7.5, 0, Z0 + 8])]]);
    const head = box(-13, -13, Z0 + 19, 13, 13, Z0 + 29, 0.4), pad = boxAt(-7, -7, G, 7, 7, Z0);
    spec('A-L-2851', { photo: [0.9, 0.35, 0.9], pane: [-60, 60, -60, 60], hole: [0, 0, 5] }, ['Квадрат 26 × 26 мм, шейка 15 × 15 мм', 'Длина 29 мм, болт M6', hole(10)], ['Толщина квадрата 10 мм: ' + SC, 'Стопорный винт: по фото']);
    await save('A-L-2851', group('front', mesh(Manifold.union([stem, head]), M.metal), ...screws, mesh(pad, M.rubber)), group('back', ...put([[Manifold.union([box(-7.5, -7.5, Z0, 7.5, 7.5, Z0 + 19.5, 0.3), head]), M.metal], [pad, M.rubber]], flip)), group('bolts', ...put([bolt(3)])));
  }
  await knob([['A-L-2852', ['Г-образная, 30 × 30 × 30 мм, болт M6'], ['Верх 14 мм и отверстие в 7 мм от верха: ' + SC], 10]],
    [[box(-15, -7, Z0, 15, 7, Z0 + 30, 0.4).add(box(-15, -23, Z0 + 20, 15, 6, Z0 + 30, 0.4)), M.metal], [boxAt(-14, -6, G, 14, 6, Z0), M.rubber]], [bolt(3)], { view: { photo: [0.9, 0.35, 0.75] } });
  {
    const a = 16.5 / 2, d = 4.8, r = (a * a + d * d) / (2 * d);
    const body = box(-12.5, -12.5, Z0, 12.5, 12.5, Z0 + 25, 0.3).subtract(rod(r, -30, 30, 128).rotate([90, 0, 0]).translate([12.5 - d + r, 0, Z0 + 12.3]));
    await knob([['A-615', ['Куб 25 × 25 × 25 мм, болт M10'], ['Выемка глубиной 4,8 мм: ' + SC, 'На фото есть узкая канавка, на чертеже её нет'], 10]], [[body, M.metal], [boxAt(-9, -9, G, 9, 9, Z0), M.rubber]], [bolt(4.9)]);
  }

  /* Профильные ручки: разрез в плоскости XZ, вытянут по Y. Захват в сторону +X */
  const prism = (pts, h) => ext(poly(clean(pts)), h, -h / 2).rotate([90, 0, 0]);
  {
    const kx = 73.46 / 70, c = contours(`${svgDir}/A-T-35-p137.svg`, 6, 1)[34][0].map(([x, y]) => [(x - 471.36) / kx, Z0 + (y - 765.02) / kx]);
    const half = [[prism(c, 50), M.metal], [boxAt(-11.5, -24.5, G, 11.5, 24.5, Z0), M.rubber]], Y = [-15, 15];
    spec('A-T-35', { photo: [0.9, 0.55, 0.9], pane: [-12, 90, -70, 70], holes: Y.map((y) => [0, y, 5]) }, ['Размер 70 × 50 мм, вылет 30 мм', 'Захват 45 мм', '2 отверстия Ø10 через 30 мм'], ['Толщина захвата 4,5 мм и скругления: ' + SC]);
    await save('A-T-35', group('front', ...put(half)), group('back', ...put(half, flip)), group('bolts', ...put(Y.map((y) => bolt(4, 0, y)))));
  }
  {
    const s = contours(`${svgDir}/A-SK-40-p134.svg`, 6, 1), kx = 59.4 / 35, ky = 36.6 / 22, g = 0.9;
    const P = [[476.89, 732.32], [500.66, 732.32], ...s[17][0], [528.07, 699.72], ...[...s[23][0]].reverse().slice(1), [532.07, 695.98], ...[...s[16][0]].reverse(), [473.96, 706.94], [476.88, 707.67]];
    const body = prism(P.map(([x, y]) => [(x - 488.75) / kx, G + g + (732.32 - y) / ky]), 65);
    const half = [[body, M.metal], [boxAt(-6.5, -32, G, 6.5, 32, G + g), M.rubber]], Y = [-22.5, 22.5];
    spec('A-SK-40', { photo: [0.9, 0.5, 0.9], pane: [-12, 70, -70, 70], holes: Y.map((y) => [0, y, 4.5]) }, ['Размер 35 × 65 мм, вылет 22 мм', '2 отверстия Ø9 через 45 мм'], ['Разрез: ' + SC, 'Расстояние от отверстия до кромки стекла задаёт заказчик']);
    await save('A-SK-40', group('front', ...put(half)), group('back', ...put(half, flip)), group('bolts', ...put(Y.map((y) => bolt(2.2, 0, y)))));
  }

  /* Стеклянные кнобы: огранка из чертежа */
  const slab = (pts, z) => ext(poly(pts), 0.02, z);
  const octa = (ap, turn = 0) => Array.from({ length: 8 }, (_, i) => { const a = (Math.PI / 4) * i + (turn ? 0 : Math.PI / 8), R = turn ? ap : ap / Math.cos(Math.PI / 8); return [R * Math.cos(a), R * Math.sin(a)]; });
  const chop = (h, k) => [[h, -k], [h, k], [k, h], [-k, h], [-h, k], [-h, -k], [-k, -h], [k, -h]];
  {
    const z = (x) => Z0 + ((x - 461.53) * 37) / 65.04;
    const gem = Manifold.hull([slab(chop(12, 9.5), z(494.05)), slab(chop(18.5, 12.5), z(500.89)), slab(chop(18.5, 12.5), z(521.43)), slab(chop(12, 9.5), Z0 + 36.98)]);
    await knob([['A-SGK-02', ['Стекло 37 × 37 мм, длина 37 мм'], ['Огранка и основание 20 × 20 мм: ' + SC], 9]], [[gem, M.crystal], [box(-10, -10, Z0, 10, 10, z(494.05), 0.3), M.metal], [boxAt(-9.5, -9.5, G, 9.5, 9.5, Z0), M.rubber]], [bolt(3)]);
  }
  {
    const z = (x) => Z0 + ((x - 463.78) * 33) / 60.47, k = 40 / 71.25;
    const gem = Manifold.hull([slab(octa(21 * k), z(491.18)), slab(octa(20), z(502.14)), slab(octa(20), z(512.17)), slab(octa(20, 1), z(518.28)), slab(octa(29.66 * k, 1), Z0 + 32.98)]);
    await knob([['A-SGK-03', ['Стекло Ø40 мм, длина 33 мм'], ['Огранка и основание Ø22,6: ' + SC], 9]], [[gem, M.crystal], [disc(11.3, Z0, z(491.18), 0.3, 96), M.metal], washer(10.8)], [bolt(3)]);
  }

  /* AX-788: овальная ручка, две дуги по сторонам стекла */
  {
    const arc = (half, h) => { const R = (half * half + h * h) / (2 * h); return (y) => (Math.abs(y) >= half ? 0 : Math.sqrt(R * R - y * y) - R + h); };
    const top = arc(100, 35), low = arc(65.5, 23), b = 0.6; // b: прокладка
    // Полуширина: 7,5 в середине, 15,7 у концов, дальше круг Ø35 вокруг отверстия
    const wide = (y) => { const a = Math.abs(y), t = 7.5 + 8.2 * (a / 75) ** 2; return a < 75 ? t : Math.sqrt(Math.max(0, 17.5 ** 2 - (a - 82.5) ** 2)); };
    const cut = (y) => {
      const o = Math.max(top(y), 0.15), i = low(y), w = Math.max(wide(y), 0.3), c = i + (o - i) * 0.45, p = 1 - 0.85 * Math.min(1, Math.max(0, (Math.abs(y) - 52) / 13)), pts = [];
      for (let n = 0; n < 40; n++) { const t = (Math.PI * 2 * n) / 40, s = Math.sin(t); pts.push([w * Math.cos(t), G + b + (s >= 0 ? c + (o - c) * s : c - (c - i) * Math.abs(s) ** p)]); }
      return pts.map(([x, z]) => [x, y, z]);
    };
    const ys = []; for (let y = -99.9; y < 99.95; y += y < -76 || y > 74 ? 1.11 : 2.5) ys.push(y); ys.push(99.9);
    const cuts = ys.map(cut), body = Manifold.union(cuts.slice(1).map((c, n) => Manifold.hull([...cuts[n], ...c]))), Y = [-82.5, 82.5];
    const half = [[body, M.metal], ...Y.map((y) => [rod(16.5, G, G + b, 64).translate([0, y, 0]), M.rubber])];
    spec('AX-788', { photo: [0.9, 0.35, 1], pane: [-90, 90, -140, 140], holes: Y.map((y) => [0, y, 3]) }, ['Длина 200 мм, вылет 35 мм', 'Между отверстиями 165 мм, отверстия Ø6'], ['Ширина 15 мм в середине и 35 мм у концов: ' + SC, 'Скругление сечения: по фото']);
    await save('AX-788', group('front', ...put(half)), group('back', ...put(half, flip)), group('bolts', ...put(Y.map((y) => bolt(1.75, 0, y)))));
  }

  /* A-DH-800E: скоба Ø25 с кнобом на одном конце и заглушкой на другом */
  {
    const A = 425, at = (m) => m.translate([-A / 2, 0, 0]), z = G + 3.8;
    const kn = [[0, z], [12.5, z], [12.5, z + 15]];
    for (let i = 1; i <= 8; i++) { const a = (Math.PI / 2) * (i / 8); kn.push([12.5 + 8.5 * (1 - Math.cos(a)), z + 15 + 9.5 * Math.sin(a)]); }
    kn.push([22.2, z + 26.5], [22.2, z + 28.5], [21.4, z + 29.4], [0, z + 29.4]);
    const ring = (x) => [[disc(14.6, Z0, z, 0.5), M.metal], [rod(13.6, G, Z0, 48), M.rubber]].map(([m, k]) => [m.translate([x, 0, 0]), k]);
    spec('A-DH-800E', { photo: [-0.45, 0.5, -1], pane: [-270, 270, -90, 90], holes: [-A / 2, A / 2].map((x) => [x, 0, 7]) }, ['Между отверстиями 425 мм', 'Труба Ø25, вылет 70 мм', 'Отверстия в стекле Ø14'], ['Кноб Ø44 × 30 мм и заглушка Ø32 × 14 мм: ' + SC]);
    await save('A-DH-800E', group('front', ...put(bow(A, 70, 12.5, 32), at)),
      group('back', ...put([[lathe(kn, 96).translate([A, 0, 0]), M.metal], ...ring(A), [disc(16, z, z + 14, 0.8), M.metal], ...ring(0)], (m) => at(flip(m)))), group('bolts', ...put([bolt(6), bolt(6, A)], at)));
  }

  /* Та же форма, что у готовых моделей */
  const same = (sku, file, view, dims, est) => spec(sku, { file, ...view }, dims, est);
  const kv = (d) => ({ photo: [0.9, 0.35, 0.9], pane: [-60, 60, -60, 60], hole: [0, 0, d / 2] });
  same('A-H-693', 'AX-693', kv(10), ['Диаметр 30 мм, длина 30 мм'], ['Конус Ø17,6: ' + SC, 'Диаметр отверстия в PDF не указан, взят как у AX-693']);
  same('A-H-695', 'A-SK-05', { ...kv(12), pane: [-70, 70, -70, 70] }, ['Диаметр 50 мм, длина 30 мм', hole(12)], ['Контур: ' + SC, 'Есть размеры 38 × 20 и 50 × 45, показан 50 × 30']);
  same('A-H-698', 'AT-SK-33', kv(9), ['Шар R16, длина 38 мм', hole(9)], ['Шейка Ø12 и кольцо Ø18: ' + SC, 'Две шайбы по 1,5 мм: одна резиновая, по фото']);
  same('A-SK-39', 'AT-SK-39', kv(10), ['Квадрат 35 × 35 × 10 мм, шейка Ø20', 'Длина 22 мм, болт M6', hole(10)], ['Прокладка: по фото', 'У покрытия PSS другие размеры: 14, 36 и Ø22 мм']);
  same('A-H-626', 'A-DH-801', { photo: [0.45, 0.35, 1], pane: [-290, 290, -150, 170] }, ['Между отверстиями 450 и 200 мм', 'Труба Ø19, вылет 63 мм', 'Отверстия в стекле Ø10'], ['Заглушки и кольца: ' + SC, 'Ручка и полотенцедержатель под углом 90°, как на фото. На чертеже они в одной плоскости', 'Есть размер 475 × 275 с трубой Ø25']);
};
