// Ручки, кнобы и крепления, добавленные по списку артикулов. Стекло 8 мм в плоскости Z = 0
export default async (K) => {
  const { M, G, Manifold, poly, ext, rod, disc, box, boxAt, rrect, lathe, mesh, group, save, spec, drill, contours, svgDir } = K;
  const flip = (m) => m.mirror([0, 0, 1]), id = (m) => m;
  const put = (list, f = id) => list.map(([m, k]) => mesh(f(m), k));
  const bolt = (r, x = 0) => [rod(r, -G - 2, G + 2, 32).translate([x, 0, 0]), M.metal];

  /* Скобы. Ось X вдоль ручки, отверстия при x = 0 и x = A */
  /** Скоба: труба или планка w (поперёк) × t (вылет), опоры длиной f вдоль ручки, вылет B, у стекла прокладка g */
  function bow(A, B, { w, t, f, g = 1, screw = 0, pad = 0.7, ring, c = 0.4 }) {
    const h = f / 2, z0 = G + g, z1 = G + B, list = [], s = screw || 1;
    let b = box(-h, -w / 2, z0, A + h, w / 2, z1, c).subtract(boxAt(h, -w, z0 - 1, A - h, w, z1 - t));
    if (screw) {
      const k = drill(b, [0, A].map((x) => [s, 4, (m) => m.rotate([90, 0, 0]).translate([x, -w / 2, z0 + 9])]));
      b = k[0]; list.push(...k[1].map((m) => [m]));
    }
    for (const x of [0, A]) list.push([ring ? rod(ring, G, z0, 48).translate([x, 0, 0]) : boxAt(x - h + pad, -w / 2 + pad, G, x + h - pad, w / 2 - pad, z0), ring ? M.pvcGrey : M.rubber]);
    return [[b, M.metal], ...list];
  }
  const nodes = (list, at) => list.map(([m, k]) => {
    if (k) return mesh(at(m), k);
    return m; // готовая сетка винта
  });
  const cap = (x, w, f, t) => [[box(x - f / 2, -w / 2, G + 1, x + f / 2, w / 2, G + 1 + t, 0.4), M.metal], [boxAt(x - f / 2 + 0.7, -w / 2 + 0.7, G, x + f / 2 - 0.7, w / 2 - 0.7, G + 1), M.rubber]];
  /** Кноб S с выемкой под палец; side: +1 выемка наружу (+X), −1 внутрь ручки. Хорда a·2 и глубина d, середина в zc */
  const notch = (x, w, f, S, a, d, zc, side) => {
    const r = (a * a + d * d) / (2 * d), z0 = G + 1;
    return [[box(x - f / 2, -w / 2, z0, x + f / 2, w / 2, z0 + S, 0.4).subtract(rod(r, -w, w, 128).rotate([90, 0, 0]).translate([x + side * (f / 2 - d + r), 0, z0 + zc])), M.metal], cap(x, w, f, 4)[1]];
  };
  async function handle(sku, front, back, bolts, mid, vert, pane) {
    const at = (m) => (vert ? m.translate([-mid, 0, 0]).rotate([0, 0, 90]) : m.translate([-mid, 0, 0]));
    await save(sku, group('front', ...nodes(front, at)), group('back', ...nodes(back, (m) => at(flip(m)))), group('bolts', ...put(bolts, at)));
  }
  const holes = (r, mid, vert, ...xs) => xs.map((x) => (vert ? [0, x - mid, r] : [x - mid, 0, r]));
  const sq = (d) => ({ w: d, t: d, f: d });

  for (const [sku, A, B, L] of [['A-L-2856', 456, 60, 475], ['A-HD-2856', 437, 60, 456]]) {
    const half = bow(A, B, sq(19));
    spec(sku, { photo: [0.4, 0.7, 1], pane: [-280, 280, -90, 90], holes: holes(6, A / 2, 0, 0, A) },
      [`Между отверстиями ${A} мм, длина ${L} мм`, `Труба 19 × 19 мм, вылет ${B} мм`, 'Отверстия в стекле Ø12'], sku === 'A-HD-2856' ? ['Есть размер 473 с трубой 20 × 20, показан 437'] : []);
    await handle(sku, half, half, [bolt(4), bolt(4, A)], A / 2);
  }
  {
    const A = 480, C = 230, d = 20;
    spec('A-HD-2850', { photo: [0.4, 0.7, 1], pane: [-310, 310, -90, 90], holes: holes(6, A / 2, 0, 0, A - C, A) },
      ['Между отверстиями 480 и 230 мм, длина 500 мм', 'Труба 20 × 20 мм, вылет 60 мм', 'Отверстия в стекле Ø12'], ['Есть вариант с трубой 19 × 19', 'Заглушки 4 мм: по масштабу чертежа']);
    await handle('A-HD-2850', [...bow(A, 60, sq(d)), ...cap(A - C, d, d, 4)], [...bow(C, 60, sq(d)).map(([m, k]) => [m.translate([A - C, 0, 0]), k]), ...cap(0, d, d, 4)], [bolt(4), bolt(4, A - C), bolt(4, A)], A / 2);
  }
  {
    const A = 455, s = 30 / 4.5;
    spec('A-HD-2855', { photo: [-0.5, 0.6, -1], pane: [-290, 290, -90, 90], holes: holes(6, A / 2, 0, 0, A) },
      ['Между отверстиями 455 мм, длина 474 мм', 'Труба 19 × 19 мм, вылет 62 мм, кноб 30 мм', 'Отверстия в стекле Ø12'], ['Есть размеры 472 и 440 (без кноба), показан 455', 'Выемка в кнобе и заглушка: по масштабу чертежа']);
    await handle('A-HD-2855', bow(A, 62, sq(19)), [...cap(0, 19, 19, 4), ...notch(A, 19, 19, 30, 1.25 * s, 0.52 * s, 1.75 * s, 1)], [bolt(4), bolt(4, A)], A / 2);
  }
  {
    const A = 192, half = bow(A, 33, { w: 23, t: 5, f: 35, screw: 2 });
    spec('A-824', { photo: [0.9, 0.35, 1], pane: [-110, 110, -160, 160], holes: holes(4, A / 2, 1, 0, A) },
      ['Между отверстиями 192 мм, длина 227 мм', 'Планка 5 × 23 мм, вылет 33 мм', 'Отверстия в стекле Ø8'], ['Опоры 35 мм: из длины и расстояния между отверстиями', 'Стопорные винты: по фото']);
    const at = (m) => m.translate([-A / 2, 0, 0]).rotate([0, 0, 90]);
    const grubs = (m) => { const g = group('screws', m); g.rotation.z = Math.PI / 2; g.position.set(0, -A / 2000, 0); return g; };
    const side = (f, mir) => half.map(([m, k]) => (k ? mesh(f(m), k) : (() => { const g = grubs(m); if (mir) g.scale.z = -1; return g; })()));
    await save('A-824', group('front', ...side(at)), group('back', ...side((m) => at(flip(m)), true)), group('bolts', ...put([bolt(3), bolt(3, A)], at)));
  }
  {
    const A = 190, f = 37;
    // Выемка по чертежу: ширина 8,7 из 17,6, глубина 1,2 из 11; середина на 0,68 длины кноба от стекла
    spec('A-824L', { photo: [0.9, 0.5, -1], pane: [-110, 110, -160, 160], holes: holes(4, A / 2, 1, 0, A) },
      ['Между отверстиями 190 мм, длина 227 мм', 'Планка 5 × 23 мм, вылет 33 мм, кноб 28 мм', 'Отверстия в стекле Ø8'], ['Опоры 37 мм: из длины и расстояния между отверстиями, на фото нижняя тоньше', 'Верхняя заглушка 11 мм: по фото', 'Выемка в кнобе: по масштабу чертежа']);
    await handle('A-824L', bow(A, 33, { w: 23, t: 5, f }), [...cap(A, 23, f, 11), ...notch(0, 23, f, 28, 7, 3, 18, 1)], [bolt(3), bolt(3, A)], A / 2, true);
  }
  {
    const A = 200, half = bow(A, 50, { w: 20, t: 10, f: 20, g: 3, ring: 8 });
    spec('A-824A', { photo: [0.9, 0.35, 1], pane: [-110, 110, -160, 160], holes: holes(7, A / 2, 1, 0, A) },
      ['Между отверстиями 200 мм, длина 220 мм', 'Планка 10 × 20 мм, вылет 50 мм', 'Отверстия в стекле Ø14'], ['Кольца у стекла Ø16 × 3 мм: по фото']);
    await handle('A-824A', half, half, [bolt(5), bolt(5, A)], A / 2, true);
  }

  /* Кнобы: контур вращения из чертежа, одинаковые с двух сторон */
  async function knob(skus, half, r, dims, est, extra = {}) {
    for (const sku of skus) spec(sku, { ...(sku === skus[0] ? {} : { file: skus[0] }), photo: [0.9, 0.35, 0.9], pane: [-60, 60, -60, 60], hole: [0, 0, 5], ...extra }, dims, est);
    await save(skus[0], group('front', ...put(half)), group('back', ...put(half, flip)), group('bolts', ...put([bolt(r)])));
  }
  const h10 = 'Отверстие в стекле Ø10';
  {
    const s = 29 / 48.46, z = (v) => G + 1 + v * s, R = 14.5, q = 12.81, P = [[0, z(0)], [R, z(0)], [R, z(8.48)], [q, z(8.48)], [q, z(14.41)], [R, z(14.41)], [R, z(27.11)], [q, z(27.11)], [q, z(33.05)], [R, z(33.05)], [R, z(46.77)]];
    for (let i = 5; i >= 0; i--) { const y = (R * i) / 6; P.push([y, z(48.46 - 1.69 * (y / R) ** 2)]); }
    await knob(['AX-694', 'AT-SK-02'], [[lathe(P, 128), M.metal], [rod(R, G, G + 1, 96), M.rubber]], 4, ['Диаметр 29 мм, длина 29 мм', h10], ['Канавки и выпуклый торец: по масштабу чертежа']);
  }
  {
    const c = contours(`${svgDir}/AX-695-p146.svg`, 6, 1)[16][0], kx = 22 / 47.62, ky = 34 / 79.34;
    const P = c.filter(([, y]) => y > 439.47).map(([x, y]) => [(y - 439.47) * ky, G + 1 + (456.9 - x) * kx]);
    await knob(['AX-695', 'AT-SK-05', 'AX-SK-05'], [[lathe([[0, G + 1], ...P, [0, G + 23]], 128), M.metal], [rod(8.2, G, G + 1, 64), M.rubber]], 4, ['Диаметр 34 мм, длина 22 мм', h10], ['Контур: по масштабу чертежа', 'Есть размер 38 × 20, показан 34 × 22']);
  }
  await knob(['AX-693'], [[lathe([[0, G + 1], [8.8, G + 1], [15, G + 16], [15, G + 30.6], [14.6, G + 31], [0, G + 31]], 128), M.metal], [rod(15, G, G + 1, 96), M.pvcGrey]], 3, ['Диаметр 30 мм, длина 30 мм', h10], ['Конус Ø17,6: по масштабу чертежа']);
  {
    const z0 = G + 3, zc = z0 + 22, P = [[0, z0], [7.5, z0]];
    for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 12; P.push([7.5 + 1.5 * Math.cos(a), z0 + 1.5 + 1.5 * Math.sin(a)]); }
    P.push([6, z0 + 3]);
    const a0 = Math.asin(6 / 16);
    for (let i = 0; i <= 32; i++) { const a = a0 + ((Math.PI - a0) * i) / 32; P.push([i === 32 ? 0 : 16 * Math.sin(a), zc - 16 * Math.cos(a)]); }
    await knob(['AT-SK-33', 'AX-H-698'], [[lathe(P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.01), 96), M.metal], [rod(8, G + 1.5, G + 3, 64), M.metal], [rod(8, G, G + 1.5, 64), M.rubber]], 4, ['Шар R16, длина 38 мм', h10], ['Шейка Ø12 и кольцо Ø18: по масштабу чертежа', 'Две шайбы по 1,5 мм: одна резиновая, по фото']);
  }
  {
    const z0 = G + 1, sq2 = box(-17.5, -17.5, z0 + 12, 17.5, 17.5, z0 + 22, 0.8);
    await knob(['AT-SK-39', 'AX-SK-39'], [[Manifold.union([rod(10, z0, z0 + 12.5, 96), sq2]), M.metal], [rod(9, G, G + 1, 64), M.rubber]], 3, ['Квадрат 35 × 35 × 10 мм, шейка Ø20', 'Длина 22 мм, болт M6', h10], ['Прокладка: по фото']);
  }

  /* A-B-ST-4200-1L: уголок из трубы 30 × 10, стенка 2 мм */
  {
    const L = 300, H = 200;
    const bar = (o) => { const a = [[-o, -o], [L, -o], [L, 30 + o - 0], [30 + o, 30 + o], [30 + o, H], [-o, H]]; return poly(a); };
    const outer = ext(bar(0), 10, -5), inner = ext(poly([[2, 2], [L + 1, 2], [L + 1, 28], [28, 28], [28, H + 1], [2, H + 1]]), 6, -3);
    spec('A-B-ST-4200-1L', { photo: [0.5, 0.6, 1] }, ['Плечи 200 × 300 мм', 'Труба 30 × 10 мм, стенка 2 мм'], ['Есть размер 200 × 500, показан 200 × 300', 'Плечи измерены по наружному углу']);
    await save('A-B-ST-4200-1L', mesh(outer.subtract(inner).translate([-L / 2, -H / 2, 0]), M.metal));
  }

  /* A-65UR / UL: уголок 25 мм. Длинное плечо держит стекло в пазу, короткое крепится к стене x = 0, винты под накладками на магнитах */
  for (const [sku, sx] of [['A-65UR', 1], ['A-65UL', -1]]) {
    const L = 250, S = 140, T = 12.5, zo = -9.3, zi = 11.4; // стенки паза 4,3 и 6,4 мм, паз 10
    const plan = [[-L, zo], [0, zo], [0, zo + S], [-T, zo + S], [-T, zi + 12]];
    for (let i = 1; i <= 12; i++) { const a = (Math.PI / 2) * (i / 12); plan.push([-T - 12 + 12 * Math.cos(a), zi + 12 - 12 * Math.sin(a)]); }
    plan.push([-L, zi]);
    // План в (x, z), высота по Y: кромка стекла у y = 0
    const up = (cs, h, y0) => ext(cs, h).rotate([90, 0, 0]).mirror([0, 1, 0]).translate([0, y0, 0]);
    let b = up(poly(plan.map(([x, z]) => [x, z])), 25, -19.5);
    b = b.subtract(boxAt(-L - 1, -21, -5, 1, 1, 5));
    const long = rrect(-L + 5.7, -17, -L + 123, 3, [4, 4, 4, 4]), short = rrect(45, -17, 135, 3, [4, 4, 4, 4]);
    const g = 0.35, grow = (cs, o) => poly(cs).offset(o, 'Round', 2, 32);
    const cutL = ext(grow(long, g), 5, zi - 3), capL = ext(poly(long), 3, zi - 2.9);
    // Для короткого плеча: контур (z, y) выдавлен вдоль X
    /** Контур [−z, y] выдавлен от x0 на h вдоль +X */
    const zy = (cs, h, x0) => ext(cs, h).rotate([0, 90, 0]).translate([x0, 0, 0]);
    const sh = short.map(([z, y]) => [-(z + zo), y])
    const cutS = zy(grow(sh, g), 5, -T - 2), capS = zy(poly(sh), 3, -T - 0.1);
    b = b.subtract(cutL).subtract(cutS);
    const lin = [boxAt(-L + 1, -19, -5, -0.5, 0.9, -4), boxAt(-L + 1, -19, 4, -0.5, 0.9, 5), boxAt(-L + 1, 0, -4, -0.5, 1, 4)];
    const at = (m) => (sx > 0 ? m : m.mirror([1, 0, 0])).translate([sx * 60, 0, 0]);
    const pane = sx > 0 ? [-240, 60, -120, 0] : [-60, 240, -120, 0];
    spec(sku, { photo: [-0.7 * sx, 0.6, 1], pane }, ['Высота 25 мм, паз под стекло 8…10 мм', 'Плечи 140 × 250 мм'], ['Модель приблизительная: на чертеже только общий вид и два размера', 'Толщина плеч 20,7 и 12,5 мм, глубина паза 20 мм и накладки: по пропорциям рисунка', 'Есть размеры 150 × 300 и 120 × 180']);
    await save(sku, ...put([[b, M.metal], [capL, M.face], [capS, M.face], [Manifold.union(lin), M.rubber]], at));
  }

  /* Штанги с поворотными концами. Ось штанги вдоль Z: стекло в пазу при Z = 0, другой конец на стене */
  const cyl = (r, y0, y1, z, n = 64) => rod(r, 0, y1 - y0, n).rotate([-90, 0, 0]).translate([0, y0, z]);
  const top = (x, y, z) => (m) => m.rotate([-90, 0, 0]).translate([x, y, z]);
  const BAR = +(process.env.BAR ?? 700); // длина штанги; картинки сняты с 330, как на рисунках каталога
  const est0 = ['Модель приблизительная: на чертеже только общий вид, сечение штанги и паз', 'Размеры концов: по пропорциям рисунка и фото', 'Есть длина 1000 мм, показана 700', 'На картинках штанга укорочена, как в каталоге'];
  {
    // A-Z-SR-001S: труба 15, концы 22 × 22. Верх y = 0, наружная грань зажима z = −11
    const L = BAR, a = -11, e = a + L, h = 11, R = 14.4, p = a + 19, W = 22;
    let clamp = Manifold.union([box(-h, -45, a, h, 0, a + 22, 0.4), box(-h, -W, a + 1, h, 0, a + 28, 0.4)]);
    clamp = clamp.subtract(boxAt(-h - 1, -46, a + 5, h + 1, -26, a + 17)).subtract(boxAt(-h - 1, -13.6, a + 7.8, h + 1, -6.2, a + 29));
    let c1 = box(-h, -W, a + 28.3, h, 0, a + 51, 0.4).subtract(cyl(R + 0.2, -W - 1, 1, p, 96));
    c1 = Manifold.union([c1, box(-h, -13.4, a + 12, h, -6.4, a + 40, 0.3).subtract(cyl(0.1, -1, 0, p))]);
    // Округлый конец языка, чтобы он поворачивался в зажиме
    const w0 = e - 38.4, rr = 20, zc = w0 + 36 - rr;
    const tongue = box(-h, -15, w0 + 10, h, 0, w0 + 37, 0.4).intersect(cyl(rr, -16, 1, zc, 128));
    const c2 = Manifold.union([box(-h, -W, w0, h, 0, w0 + 17, 0.4), tongue]);
    const wall = Manifold.union([box(-h, -W, e - 5.2, h, 0, e, 0.4), box(-h, -W, w0 + 17.4, h, -15.3, e, 0.4), box(-h, -W, e - 8, h, 0, e - 1, 0.4)]).subtract(cyl(rr + 0.3, -15.3, 1, zc, 128));
    const [k1, s1] = drill(clamp, [[3.6, 3, top(0, 0, p)]]), [k2, s2] = drill(c1, [[2.6, 3, top(0, 0, a + 42)]]), [k3, s3] = drill(c2, [[2.6, 3, top(0, 0, w0 + 10)], [3.6, 3, top(0, 0, w0 + 25)]]);
    spec('A-Z-SR-001S', { photo: [1, 0.55, -0.6], pane: [-110, 110, -140, -26] }, ['Штанга 15 × 15 мм, длина 700 мм', 'Паз под стекло 6…12 мм'], est0);
    const tube = box(-7.5, -18.5, a + 48, 7.5, -3.5, w0 + 3, 0.5);
    const press = boxAt(-7, -44, G, 7, -27, 5.9), pad = boxAt(-h + 0.6, -44.5, a + 5, h - 0.6, -26, -G);
    await save('A-Z-SR-001S', group('clamp', mesh(k1, M.metal), ...s1, mesh(press, M.rubber), mesh(pad, M.rubber)), group('bar', mesh(tube, M.metal), mesh(k2, M.metal), mesh(k3, M.metal), ...s2, ...s3), group('mount', mesh(wall, M.metal)));
  }
  // A-SR-001S SB: труба 19, концы 25 × 25, круглые накладки с диском и двумя винтами. A-SR-001S: те же концы 22 × 22 под трубу 15
  for (const [sku, W, q0] of [['A-SR-001S-SB', 25, 9.5], ['A-SR-001S', 22, 7.5]]) {
    const u = W / 25;
    const L = BAR, a = -12, e = a + L, h = W / 2, R = 13.8 * u, p = a + 41, t = 7.6 * u;
    const top1 = box(-h, -t, a, h, 0, p + 20, 0.4).intersect(Manifold.union([boxAt(-20, -30, a - 1, 20, 1, p + 5.8), cyl(R, -30, 1, p, 128)]));
    const clamp = Manifold.union([top1, box(-h, -27 * u, a, h, -1, a + 6, 0.4), box(-h, -27 * u, a + 18, h, -1, a + 24.4, 0.4)]);
    const c1 = Manifold.union([box(-h, -W, p, h, 0, a + 80, 0.4), cyl(h, -W, -t - 0.2, p, 128)]).subtract(cyl(R + 0.2, -t - 0.2, 1, p, 128)).subtract(boxAt(-20, -t - 0.2, p - 20, 20, 1, p + 5));
    const w0 = e - 46, q = w0 + 27;
    const c2 = Manifold.union([box(-h, -W, w0, h, 0, q, 0.4), cyl(h, -W, -t - 0.2, q, 128)]).subtract(cyl(R + 0.2, -t - 0.2, 1, q, 128)).subtract(boxAt(-20, -t - 0.2, q - 5.8, 20, 1, q + 30));
    const top2 = box(-h, -t, q - 20, h, 0, e, 0.4).intersect(Manifold.union([boxAt(-20, -30, q - 5.8, 20, 1, e + 1), cyl(R, -30, 1, q, 128)]));
    // Пластина у стены: низ скруглён на всю ширину
    const pl = Manifold.union([box(-h, -W + h, e - 4, h, 0, e, 0.4), disc(h, e - 4, e, 0.4, 96).translate([0, -W + h, 0])]);
    const wall = Manifold.union([top2, pl]);
    const face = (z, s) => [[4.8 * u, 2.4, top(0, 0, z)], [1.7 * u, 2.4, top(-6.5 * u, 0, z + s * 7.5 * u)], [1.7 * u, 2.4, top(6.5 * u, 0, z + s * 7.5 * u)]];
    const set = (z) => [[2, 3, top(-5, 0, z)], [2, 3, top(5, 0, z)]];
    const [k1, s1] = drill(clamp, face(p, 1)), [k2, s2] = drill(c1, set(a + 73)), [k3, s3] = drill(c2, set(w0 + 7)), [k4, s4] = drill(wall, face(q, -1));
    spec(sku, { photo: [1, 0.55, -0.6], pane: [-110, 110, -140, -t] }, [`Штанга ${2 * q0} × ${2 * q0} мм, длина 700 мм`, 'Паз под стекло 6…12 мм'], sku === 'A-SR-001S' ? [...est0, 'Концы как у A-SR-001S SB, уменьшены под трубу 15'] : est0);
    const tube = box(-q0, -h - q0, a + 77, q0, -h + q0, w0 + 3, 0.5);
    const pad = [boxAt(-h + 0.6, -26.5 * u, a + 6, h - 0.6, -t, -G), boxAt(-h + 0.6, -26.5 * u, G, h - 0.6, -t, a + 18)];
    await save(sku, group('clamp', mesh(k1, M.metal), ...s1, ...pad.map((m) => mesh(m, M.rubber))), group('bar', mesh(tube, M.metal), mesh(k2, M.metal), mesh(k3, M.metal), ...s2, ...s3), group('mount', mesh(k4, M.metal), ...s4));
  }
};
