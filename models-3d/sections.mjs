// Погонные детали и мелочь к профилям: сечения сняты с векторных чертежей PDF
export default async (K) => {
  const { M, G, Manifold, CrossSection, poly, ext, rod, box, boxAt, rrect, lathe, mesh, group, save, spec, seal, seal3, ribbon, middle, contours, svgDir, biggest, SEAL } = K;
  const pr = async (sku, lengths, layers, view, dims, est, extra = {}) => { spec(sku, { photo: view, profile: true, ...extra }, dims, est); await seal(sku, lengths, layers); };
  const read = (f) => contours(`${svgDir}/${f}.svg`, 8, 1);
  const cut = 'Разрез из чертежа', sc = 'Остальной контур: по масштабу чертежа', thin = 'Стекло на чертеже тоньше 8 мм: паз раздвинут под 8 мм';
  /** Контур, нарисованный отдельными отрезками, в одну замкнутую линию */
  const join = (subs) => {
    const rest = subs.map((s) => [...s]), out = rest.shift(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    while (rest.length) {
      const e = out.at(-1); let best = [Infinity];
      rest.forEach((s, i) => { for (const r of [0, 1]) { const d = far(e, r ? s.at(-1) : s[0]); if (d < best[0]) best = [d, i, r]; } });
      if (best[0] > 3) break;
      const [s] = rest.splice(best[1], 1); out.push(...(best[2] ? s.reverse() : s));
    }
    return out.filter((p, i) => !i || far(p, out[i - 1]) > 0.02);
  };
  const T = (pts, f) => poly(pts.map(f));
  const top = [0.7, 4.5, 1.1], slant = [0.7, 0.75, 1];

  // Нижние уплотнители A-PS-3C и 3G: тот же профиль, что A-PS-3, ножка 8 и 12 мм
  for (const [sku, dx, leg] of [['A-PS-3C', 193.2, 8], ['A-PS-3G', 381.2, 12]]) {
    const s = 5 / 10.3, q = seal3(sku, 'p148', s, [[131.25 + dx, 374.1], [0, 1]]), a = q.side(13.9), x = 131.2 + dx;
    await pr(sku, [2200, 2500], [[CrossSection.union([a.chan(19), a.lip(10, 11, 15), a.lip(16, 17, 18), q.area([[x - 0.5, 375.6], [x + 0.5, 375.6], [x + 0.5, 375.9 + leg / s], [x - 0.5, 375.9 + leg / s]])]), M.pvc, 'pvc']],
      top, [cut, `Ножка ${leg} мм`], [sc, thin], { pane: [-60, 0] });
  }
  // A-PS-12, 13C, 13E: профиль A-PS-13G, язык своей длины
  for (const [sku, tongue, lengths] of [['A-PS-12', 6, [2200, 2500]], ['A-PS-13C', 20, [2200, 2500, 3000]], ['A-PS-13E', 30, [2200]]]) {
    const s = 25 / 35.3, mid = 136.95, shift = (13.9 * s - 8) / 2, c = read('A-PS-13G-p149');
    const map = ([x, y]) => { const v = (x - mid) * s; return [(166.2 - y) * s, v - Math.sign(v) * shift]; }, end = 149.1 + tongue / s;
    const lip = [[148.4, 164.3], [end, 164.3], [end + 0.6, 164.9], [end, 165.5], [(149.1 + end) / 2, 166], [148.4, 166]];
    await pr(sku, lengths, [[CrossSection.union([T(biggest(c[11]), map), T(lip, map), ...[[8, 9], [13, 14]].map(([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.45))]), M.pvc, 'pvc']],
      [0.7, 1, 0.5], [cut, `Язык до второго стекла ${tongue} мм`], ['На чертеже стекло 10 мм, паз сужен под 8 мм'], { pane: [-60, 0], pane2: { pane: [-13.7, 60], at: [0, +(tongue + 11.4).toFixed(1)], turn: 0 } });
  }
  // A-PS-2C: притвор 135° с упругим лепестком
  {
    const q = seal3('A-PS-2C', 'p148', 15 / 29.07, [[513.6, 199.95], [1, 0]]), a = q.side(14.3);
    await pr('A-PS-2C', [2200, 2500], [[CrossSection.union([a.chan(19), a.lip(2, 3, 4), a.lip(5, 6, 7), q.area(q.c[18][0])]), M.pvc, 'pvc']], [0.6, 1, 0.7], [cut, 'Второе стекло под 135°, лепесток 15 мм'], [sc, thin], { pane: [-60, 0], pane2: { pane: [0, 60], at: [6.6, -2.3], turn: 45 } });
  }
  // A-PS-8MC: пара с магнитами, 26 мм между стёклами
  {
    const kx = 26 / 44.9, ky = 24 / 44.9, map = ([x, y]) => [(x - 476.4) * kx, (y - 175.75) * ky], c = read('A-PS-8MC-p150');
    const rib = ([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.5), off = (p) => p.map(([x, y]) => map([x + 281.05, y + 12.1]));
    const magnet = CrossSection.union(c[1].filter((q) => q.length > 3).map((q) => T(q, map)));
    const b1 = poly(off([[212.8, 158.6], [207.9, 163.4], [218.2, 173.7], [223.1, 168.9]])).subtract(magnet), b2 = poly(off([[217.4, 153.9], [212.9, 158.4], [223.2, 168.7], [227.7, 164.2]])).subtract(magnet);
    const l = (...p) => ribbon(off(p), 0.5);
    await pr('A-PS-8MC', [2200], [[CrossSection.union([T(biggest(c[56]), map), b1, ...[[5, 8], [6, 7], [11, 12], [18, 19]].map(rib), l([221.6, 169.7], [222.4, 169.4])]), M.pvc, 'pvc'],
      [CrossSection.union([T(biggest(c[54]), map), b2, ...[[24, 27], [25, 26], [30, 31], [37, 38]].map(rib), l([213.6, 157.9], [214.2, 157.4])]), M.pvc, 'pvc'], [magnet, M.magnet, 'magnet']],
      [0.25, 1, 0.9], [cut, 'Между стёклами 26 мм, стекло 8 мм'], ['Толщина лепестков 0,5 мм: по масштабу чертежа'], { pane: [-60, 0], pane2: { pane: [26, 86] } });
  }
  // p151-3 (A-PS-62M): та же пара, но на клеящей ленте
  {
    const kx = 26 / 59.1, ky = 8 / 26.9, c = read('A-PS-62M-8-p151'), map = ([x, y]) => [(x - 371.6) * kx, (y - 550.65) * ky];
    const rib = ([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.5), magnet = CrossSection.union(c[1].filter((q) => q.length > 3).map((q) => T(q, map)));
    const k = 23.3 / 17.7, off = (p) => p.map(([x, y]) => map([389.5 + (x - 209) * k, 539.1 + (y - 155) * k])), l = (...p) => ribbon(off(p), 0.5);
    const b1 = poly(off([[212.8, 158.6], [207.9, 163.4], [218.2, 173.7], [223.1, 168.9]])).subtract(magnet), b2 = poly(off([[217.4, 153.9], [212.9, 158.4], [223.2, 168.7], [227.7, 164.2]])).subtract(magnet);
    const side = (x) => poly([[x, -4], [x + 1.1, -4], [x + 1.1, 4], [x, 4]]);
    await pr('p151-3', [2500], [[CrossSection.union([side(0.1), b1, ...[[5, 8], [6, 7], [9, 10], [16, 17]].map(rib), l([221.6, 169.7], [222.4, 169.4])]), M.pvc, 'pvc'],
      [CrossSection.union([side(24.8), b2, ...[[22, 25], [23, 24], [26, 27], [33, 34]].map(rib), l([213.6, 157.9], [214.2, 157.4])]), M.pvc, 'pvc'], [magnet, M.magnet, 'magnet']],
      [0.25, 1, 0.9], [cut, 'Между стёклами 26 мм, стекло 8 мм'], ['Толщина лепестков 0,5 мм: по масштабу чертежа', 'Клеящая плёнка отдельно не показана'], { pane: [-60, 0], pane2: { pane: [26, 86] } });
  }
  // p151 и p151-2 (A-PS-61): стык двух стёкол, 3 мм между кромками
  for (const [sku, H] of [['p151', 10], ['p151-2', 12]]) {
    const h = H / 2, one = [[-4.1, -h], [4.1, -h], [1.35, -h + 2.6], [1.35, h - 2.6], [4.1, h], [-4.1, h], [-1.35, h - 2.6], [-1.35, -h + 2.6]];
    await pr(sku, [2500], [[poly(one), M.pvc, 'pvc']], slant, [`Стекло ${H} мм`, 'Между стёклами 3 мм'], ['Скосы у кромок: по масштабу чертежа', 'Клеящая плёнка отдельно не показана']);
  }
  // p151-4 (A-PS-44M-A): трубка D-образного сечения на плёнке, зазор 6 мм
  {
    const D = (r, w, x) => { const p = []; for (let k = 0; k <= 24; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 24; p.push([x + w * Math.cos(a), r * Math.sin(a)]); } return poly(p); };
    await pr('p151-4', [2500], [[D(4, 4.9, 0.5).subtract(D(3.4, 3.8, 1.1)), M.pvc, 'pvc']], slant, ['Стекло 8 мм', 'Зазор между стёклами 6 мм'], ['Трубка 4,9 × 8 мм, стенка 0,6 мм: по масштабу чертежа', 'Клеящая плёнка отдельно не показана'], { pane: [-60, 0], pane2: { pane: [6, 66] } });
  }
  // A-PS-15: вкладыш, исполнение под стекло 8 мм
  {
    const s = 19 / 52.9, c = read('A-PS-15-p149');
    await pr('A-PS-15', [2200], [[T(biggest(c[9]), ([x, y]) => [(287.4 - y) * s + 1.5, (x - 227) * s]), M.pvc, 'pvc']], slant, ['Разрез из чертежа, 15 × 19 мм', 'Под стекло 8 мм'], ['В каталоге есть и под стекло 10 мм, 17 × 19 мм', sc], { pane: [-60, 0] });
  }

  // Алюминиевые профили. Пол или стена при x = 0, стекло уходит в −X
  const metal = async (sku, lengths, pts, map, dims, est = [sc], extra = {}, more = []) => pr(sku, lengths, [[T(pts, map), M.metal, 'metal'], ...more], slant, dims, est, extra);
  {
    const s = 13 / 41.2;
    await metal('A-S-120', [2200], join(read('A-S-120-p118')[2]), ([x, y]) => [-(553.5 - y) * s, (x - 497.3) * s], ['Разрез из чертежа, 13 × 16 мм', 'Дно паза в 8 мм от низа', 'Длина 2200 мм'], [sc], { pane: [-80, -8.5] });
    const l = 13 / 43;
    await metal('A-S-120L', [2200], join(read('A-S-120L-p118')[0]), ([x, y]) => [-(668.6 - y) * l, (x - 496.9) * l], ['Разрез из чертежа, 13 × 16 мм', 'Дно паза в 8 мм от низа', 'Длина 2200 мм'], [sc], { pane: [-80, -8.5] });
    const c = 13 / 45.6;
    await metal('A-S-130', [1000], read('A-S-130-p118')[0][0], ([x, y]) => [-(782.9 - y) * c, (x - 498) * c], ['Разрез из чертежа, 13 × 9 мм', 'Длина 1000 мм']);
  }
  {
    const s = 17 / 44.4, c = read('A-M-100-p118'), map = ([x, y]) => [-(307 - y) * s, (x - 485.1) * s];
    const gasket = join(c.slice(1, 65).filter((q) => q.length).map((q) => q[0]));
    await metal('A-M-100', [2200, 2500], join(c[0]), map, ['Разрез из чертежа, 17 × 30 мм', 'Кромка стекла в 8 мм от стены', 'Длина 2200 или 2500 мм'], [sc], { pane: [-90, -8] }, [[T(gasket, map), M.rubber, 'rubber']]);
  }
  {
    const s = 16.5 / 46.7, c = read('A-500A225-p119'), map = ([x, y]) => [-(150 - y) * s, (x - 486.3) * s];
    await metal('A-500A225', [2000, 2200, 2500], c[0][0], map, ['Разрез из чертежа, 16,5 × 21 мм', 'Паз 8,5 мм', 'Длина 2000, 2200 или 2500 мм'], ['Какая часть из стали, на чертеже не подписано: обе показаны металлом', sc], { pane: [-80, -3.5] }, [[T(c[24][0], map), M.metal, 'metal']]);
  }
  {
    const s = 29 / 81.8, c = read('A-P-015-p122');
    await metal('A-P-015', [2200, 2700], c[46][0], ([x, y]) => [-(150 - y) * s, (x - 492.8) * s], ['Разрез из чертежа, 29 × 16 мм', 'Длина 2200 или 2700 мм'], ['Уплотнитель из комплекта не показан', sc]);
    const k = 21 / 78, d = read('A-P-016-p122');
    await metal('A-P-016', [2200, 2700], d[81][0], ([x, y]) => [(454 - x) * k + 13, (586 - y) * k], ['Разрез из чертежа, 21 × 13 мм', 'Паз под стекло 8,5 мм', 'Длина 2200 или 2700 мм'], ['Показан один профиль из двух, без магнитной вставки', sc]);
  }
  {
    const half = (y) => rrect(-10, y - 0.875, 10, y + 0.875, [0.87, 0.87, 0.87, 0.87]);
    await pr('A-M-15-180', [2200], [[CrossSection.union([poly(half(5.125)), poly(half(-5.125)), poly([[-1, -5], [1, -5], [1, 5], [-1, 5]])]), M.metal, 'metal']], slant, ['Профиль 20 × 12 мм', 'Паз 8,5 мм, перемычка 2 мм', 'Длина 2200 мм'], ['Скругление краёв: по чертежу'], { pane: [-90, -2], pane2: { pane: [2, 92] } });
  }

  // Уголки к профилям A-S-120: оболочка 17 мм шириной, 20 мм высотой, снизу открыта
  const L = (w, e, inset, r) => { // контур уголка: плечи длиной e, внешний угол в нуле
    const p = [[-e, inset], [-e, w - inset], [-w + inset, w - inset], [-w + inset, e], [-inset, e]];
    for (let k = 0; k <= 10; k++) { const a = (k * Math.PI) / 20; p.push([-r - inset * 0 + (r - inset) * Math.cos(a), r - (r - inset) * Math.sin(a)]); }
    return p;
  };
  const up = (m) => m.rotate([-90, 0, 0]);
  for (const [sku, h, v] of [['A-S-0-0', 0, 0], ['A-S-0-1', 0, 1], ['A-S-1-0', 1, 0], ['A-S-1-1', 1, 1]]) {
    let b = ext(poly(L(17, 28.3, 0, 7)), 20).subtract(ext(poly(L(17, 29, 1.6, 7)), 18.4, -0.01));
    if (h) b = b.subtract(boxAt(-29, 4.4, 10, -4.4, 12.6, 21));
    if (v) b = b.subtract(boxAt(-12.6, 4.4, 10, -4.4, 29, 21));
    spec(sku, { photo: [-0.8, 0.9, -0.9] }, ['Ширина плеча 17 мм, высота 20 мм', h || v ? 'Прорезь под стекло сверху' : 'Верх сплошной'], ['Длина плеч 28 мм, стенка 1,6 мм, прорезь 8 мм: по масштабу чертежа']);
    await save(sku, mesh(up(b), M.metal));
  }
  {
    const b = box(-12.5, -10, 0, 12.5, 10, 20, 0.8).subtract(boxAt(-11, -8.6, -1, 14, 8.6, 18.6));
    spec('A-S-10', { photo: [0.9, 0.7, 1] }, ['Размер 25 × 20 × 20 мм'], ['Стенка 1,5 мм и закрытый задний торец: по чертежу и фото']);
    await save('A-S-10', mesh(up(b), M.metal));
  }
  for (const [sku, x0, view] of [['A-S-12', 19.4, [-0.8, 0.8, 1]], ['A-S-15', 0, [-0.8, 0.8, 1]]]) {
    const W = 25.8, x = (v) => x0 + v, mid = x(W / 2);
    const plan = CrossSection.circle(38, 128).translate([x(38), 0]).intersect(CrossSection.circle(38, 128).translate([x(W - 38), 0])).intersect(poly([[x(0), -10], [x(W), -10], [x(W), 10], [x(0), 10]]));
    let b = ext(plan, 19).intersect(box(x(-1), -10, 0, x(W + 1), 10, 19, 1)).subtract(boxAt(x(8.6), -11, 4.6, x(17.2), 11, 20)).subtract(lathe([[0, 30], [4.6, 30], [4.6, 4.7], [2.6, 2.6], [2.6, -1], [0, -1]].reverse(), 40).translate([mid, 0, 0]));
    if (x0) b = b.add(box(0, -10, 0, x(4), 10, 3.2, 0.3)).add(box(0, -10, 0, 3, 10, 5.4, 0.3));
    spec(sku, { photo: view }, [x0 ? 'Размер 45 × 20 × 19 мм' : 'Размер 26 × 20 × 19 мм'], ['Паз 8,6 мм, дно 4,6 мм, отверстие под винт: по масштабу чертежа']);
    await save(sku, mesh(up(b.translate([-mid, 0, 0])), M.metal));
  }

  // Накладки на порог A-69070: оболочка по его сечению
  {
    const s = 15 / 42.4, base = poly(read('A-69070-p121')[30][0].map(([x, y]) => [(x - 456.9) * s, (178.7 - y) * s])), bb = base.bounds();
    const out = base.offset(1.1, 'Round', 2, 24), cs = out.subtract(base.offset(0.15, 'Round', 2, 24)).intersect(poly([[-40, bb.min[1]], [40, bb.min[1]], [40, 40], [-40, 40]]));
    const b2 = cs.bounds(), w = b2.max[0] - b2.min[0], hump = base.toPolygons()[0].reduce((a, p) => (p[1] > a[1] ? p : a))[0] > 0;
    const norm = (hump ? cs : cs.mirror([1, 0])).translate([hump ? -b2.min[0] : b2.max[0], -b2.min[1]]); // трубка у внешнего края, ширина 0…w
    for (const [sku, deg, ro, leg, text] of [['A-69-90', 90, 24, 10, 'Плечи по 34 мм, из них 10 мм прямые'], ['A-69-135', 45, 23.3, 10, 'От угла до конца плеча 16 мм по оси, 10 мм прямые']]) {
      const ri = ro - w, turn = Manifold.revolve(norm.translate([ri, 0]), 160, deg), arm = Manifold.extrude(norm.translate([ri, 0]), leg + 0.02).rotate([90, 0, 0]);
      const b = turn.add(arm.translate([0, 0.01, 0])).add(arm.mirror([0, 1, 0]).translate([0, -0.01, 0]).rotate([0, 0, deg]));
      const c = b.boundingBox();
      spec(sku, { photo: [0.9, 1, 0.7] }, ['Сечение по профилю A-69070, около 17 × 10 мм', text, `Угол ${deg === 90 ? 90 : 135}°`], ['Стенка 1 мм: по масштабу чертежа', 'Трубка профиля с внешней стороны угла: по фото', 'Штифты для соединения не показаны']);
      await save(sku, mesh(up(b.translate([-(c.min[0] + c.max[0]) / 2, -(c.min[1] + c.max[1]) / 2, 0])), M.metal));
    }
    const one = Manifold.extrude(norm, 24).add(Manifold.extrude((hump ? out : out.mirror([1, 0])).intersect(poly([[-40, bb.min[1]], [40, bb.min[1]], [40, 40], [-40, 40]])).translate([hump ? -b2.min[0] : b2.max[0], -b2.min[1]]), 1.1));
    spec('A-69-L-R', { photo: [0.6, 0.7, 1] }, ['Длина 24 мм, ширина 18 мм, высота 10 мм', 'Показана пара: левая и правая'], ['Контур по сечению профиля A-69070', 'Стенка 1 мм: по масштабу чертежа']);
    await save('A-69-L-R', group('left', mesh(one.translate([-w - 4, 0, 0]), M.metal)), group('right', mesh(one.mirror([1, 0, 0]).translate([w + 4, 0, 0]), M.metal)));
  }
  // A-M-15C-10: как A-M-15C-8, пластина под стекло 10 мм
  {
    const cap = box(-21, -8.25, -2, 0, 8.25, 0, 0.2).rotate([-90, 0, 0]).mirror([0, 1, 0]);
    const arm = ext(poly(rrect(-26, -4, 0, 4, [1.5, 0, 0, 1.5])), 1).subtract(rod(3.2, -1, 2, 40).translate([-20.5, 0, 0])).rotate([0, 0, 90]).rotate([0, 90, 0]);
    spec('A-M-15C-10', { photo: [-1, 0.8, 0.9] }, ['Пластина 16,5 × 21 × 2 мм'], ['Уголок 26 × 8 × 1 мм и отверстие Ø6,4: как у A-M-15C-8']);
    await save('A-M-15C-10', mesh(cap, M.metal), mesh(arm.translate([-3.2, 0, 0]).add(boxAt(-14, -1, -4, -2.2, 0, 4)), M.metal));
  }
  // A-6915: брусок-упор, показан отрезок с двумя отверстиями
  {
    let b = box(-4, -50, 0, 4, 50, 10, 0.8);
    for (const y of [-30, 30]) b = b.subtract(lathe([[0, -1], [2, -1], [2, 8.5], [3.6, 10], [3.6, 12], [0, 12]], 40).translate([0, y, 0]));
    spec('A-6915', { photo: [0.9, 0.5, 1] }, ['Сечение 8 × 10 мм', 'Отверстия Ø4 с зенковкой'], ['Показан отрезок 100 мм. Длина детали 2150 или 2500 мм, на ней семь отверстий, их шаг в PDF не указан']);
    await save('A-6915', mesh(b, M.metal));
  }
  // A-SF-M010: держатель стекла 150 × 300 мм
  for (const [sku, dir] of [['A-SF-M010L', 1], ['A-SF-M010R', -1]]) {
    let b = box(-10.5, 0, 0, 10.5, 300, 25, 0.5).subtract(boxAt(-6.5, -1, -1, 6.5, 301, 21)).add(box(-10.5, 0, 0, 139.5, 7, 25, 0.5).subtract(boxAt(-6.5, 1, -1, 6.5, 8, 21)));
    for (const x of [55, 105]) b = b.subtract(Manifold.hull([-6, 6].map((d) => rod(3, -1, 9, 32).rotate([-90, 0, 0]).translate([x + d, 0, 12.5]))));
    for (const y of [55, 150, 270]) b = b.subtract(rod(2, 5, 12, 24).rotate([0, 90, 0]).translate([0, y, 10]));
    b = b.translate([0, -150, 0]).rotate([-90, 0, 0]); if (dir < 0) b = b.mirror([1, 0, 0]);
    spec(sku, { photo: [dir * 0.9, 0.7, -0.8] }, ['Плечи 150 × 300 мм, высота 25 мм', 'Сечение 21 мм, паз 13 мм, плечо к стене толщиной 7 мм'], ['Места отверстий: по рисунку']);
    await save(sku, mesh(b, M.metal));
  }

  // A-PS-16, 17, 18C, 23, 25: в PDF эти чертежи без отдельных контуров, сечение обведено по странице 149
  {
    const tr = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./sections-trace.json', import.meta.url)));
    /** Обведённые области; f переводит точку рисунка в мм */
    const solid = (id, f, keep = () => true) => { const l = tr[id].filter((q) => keep(q.p)), of = (h) => l.filter((q) => q.hole === h).map((q) => T(q.p, f)); const a = CrossSection.union(of(0)), h = of(1); return h.length ? a.subtract(CrossSection.union(h)) : a; };
    const rb = (pts, f, t) => ribbon(pts.map(f), t);
    const traced = 'Контур обведён по странице PDF, точность около 0,1 мм';
    {
      const s = 11 / 104, f = ([x, y]) => [(y - 317) * s, (x - 162) * s], c = f([162, 402]), arc = []; for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; arc.push([u * u * 221 + 2 * u * t * 252 + t * t * 317, u * u * 329 + 2 * u * t * 384 + t * t * 419]); }
      const ring = CrossSection.circle(31 * s, 64).subtract(CrossSection.circle(26 * s, 64)).translate(c);
      await pr('A-PS-16', [2200], [[CrossSection.union([solid('16', f), rb([[162, 327], [162, 373]], f, 0.8).subtract(CrossSection.circle(28 * s, 64).translate(c)), ring, rb(arc, f, 0.6), rb([[117, 235], [122, 255]], f, 0.5), rb([[207, 235], [202, 255]], f, 0.5)]), M.pvc, 'pvc']],
        top, [cut, 'От стекла до пола 11 мм', 'Трубка и отбойник воды'], [traced, sc], { pane: [-60, 0] });
    }
    {
      const s = 8 / 115, f = ([x, y]) => [(y - 474) * s, (x - 114.5) * s];
      await pr('A-PS-17', [2200], [[CrossSection.union([solid('17', f), rb([[47, 345], [54, 379]], f, 0.5), rb([[182, 345], [175, 379]], f, 0.5)]), M.pvc, 'pvc']], [0.7, 1.2, 1], [cut, 'Под стекло 8 мм'], [traced, 'Размеров на чертеже нет, масштаб по стеклу 8 мм'], { pane: [-60, 0] });
    }
    // Паз под другое стекло раздвинут или сужен до 8 мм: половинки сечения смещены от середины
    const fit = (s, x0, y0, half) => ([x, y]) => { const v = (y - y0) * s; return [(x - x0) * s, v + Math.sign(v) * Math.min(Math.abs(v) / half, 1) * (4 - half)]; };
    {
      const s = 18 / 198, f = fit(s, 309, 250, 31 * s);
      await pr('A-PS-18C', [2200, 2500, 3000], [[CrossSection.union([solid('18C', f), T([[318, 193], [516, 193], [520, 197], [516, 201], [318, 208]], f), rb([[225, 214], [258, 217]], f, 0.5), rb([[225, 288], [258, 285]], f, 0.5)]), M.pvc, 'pvc']],
        [0.4, 1, 0.8], [cut, 'Язык на второе стекло 18 мм'], [traced, thin], { pane: [-60, 0], pane2: { pane: [2.1, 62.1] } });
    }
    {
      const s = 22 / 200, f = fit(s, 313, 153.5, 46.5 * s);
      await pr('A-PS-23', [2500], [[solid('23', f), M.pvc, 'pvc']], [0.4, 1, 0.8], [cut, 'Ширина 22 мм, стык под 180°'], [traced, 'На чертеже стекло 10 мм, паз сужен под 8 мм'], { pane: [-60, 0], pane2: { pane: [1.6, 61.6] } });
    }
    {
      const s = 8 / 84.9, side = (k) => ([x, y]) => [k * 17.5 + (x - (301 + k * 116)) * s, (y - 170) * s], mid = ([x, y]) => [((x - 301) * 35) / 232, (y - 170) * s];
      const half = (k) => { const f = side(k); return solid('25', f, (p) => Math.sign(p[0][0] - 301) === k); };
      const W = [[187, 170], [241, 116], [252, 110], [265, 116], [294, 195], [301, 199], [308, 195], [337, 116], [350, 110], [361, 116], [415, 170]];
      const e = (k) => { const [x, z] = side(k)([301 + k * 123.3, 177.2]); return [+x.toFixed(2), +z.toFixed(2)]; };
      await pr('A-PS-25', [2200, 2500], [[CrossSection.union([half(-1), half(1), rb(W, mid, 0.7)]), M.pvc, 'pvc']], [0.25, 1, 0.9], [cut, 'Между стёклами 35 мм', 'Гармошка гнётся под нужный угол'], [traced, 'Показан угол с чертежа, при другом угле гармошка гнётся'],
        { pane: [-60, 0], at: e(-1), turn: 45, pane2: { pane: [0, 60], at: e(1), turn: -45 } });
    }
  }
};
