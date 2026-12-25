// Соединители и держатели труб и штанг, раздвижные детали. Размеры с подписей чертежа, остальное по его масштабу
export default ({ M, G, Manifold, CrossSection, poly, ext, rod, disc, box, boxAt, lathe, hexCut, mesh, group, save, spec, sweep, drill, onTop, onFront, seal, middle }) => {
  const sc = 'Остальное по масштабу чертежа', deg = Math.PI / 180, n1 = (v) => String(+v.toFixed(1)).replace('.', ',');
  const alongX = (m) => m.rotate([0, 90, 0]), up = (m) => m.rotate([-90, 0, 0]);
  /** Контур (x, y), вытянутый вдоль Z от z0 до z1 */
  const wall = (pts, z0, z1) => ext(poly(pts), z1 - z0, z0);
  /** Контур в плане (x, z), вытянутый вдоль Y */
  const plan = (pts, y0, y1) => Manifold.extrude(poly(pts.map(([x, z]) => [x, -z])), y1 - y0).rotate([-90, 0, 0]).translate([0, y0, 0]);
  /** Пруток радиуса r из точки p в сторону d */
  const bar = (r, p, d, l, seg = 48) => { const L = Math.hypot(...d), [x, y, z] = d.map((v) => v / L); return rod(r, 0, l, seg).rotate([0, Math.acos(z) / deg, 0]).rotate([0, 0, Math.atan2(y, x) / deg]).translate(p); };
  const cyl = (r, h, c = 0.5) => lathe([[0, 0], [r - c, 0], [r, c], [r, h - c], [r - c, h], [0, h]], 96);
  const pane = { pane: [-70, 70, -110, 0] };

  /* Прямой соединитель: гильза 60 мм, снизу винты в 15 мм от торцов, слева резьбовая шайба */
  const sleeve = async (sku, A, B) => {
    const r = A / 2 + 1.1; let b = alongX(cyl(B / 2, 60, 0.4)).subtract(alongX(rod(A / 2, -1, 61, 80))).subtract(alongX(rod(r, -1, 11, 80)));
    const [k, s] = drill(b, [15, 45].map((x) => [1.5, (B - A) / 2 - 0.2, (m) => m.rotate([90, 0, 0]).translate([x, -B / 2, 0])]));
    const ring = alongX(lathe([[5, 2.2], [r - 0.05, 2.2], [r - 0.05, 6.2], [6.2, 6.2], [5, 5]].reverse(), 64));
    const at = (m) => m.translate([-30, 0, 0]);
    spec(sku, { photo: [0.7, -0.35, 1] }, [`Длина 60 мм, Ø${n1(B)} мм`, `Под трубу Ø${n1(A)}`, 'Винты в 15 мм от торцов'], ['Шайба внутри и отверстия винтов Ø3: по масштабу чертежа']);
    await save(sku, mesh(at(k), M.metal), mesh(at(ring), M.metal), ...s.map((q) => (q.position.x = -0.03, q)));
  };

  const tee = async (sku, d, D) => {
    const R = D / 2; let b = alongX(cyl(R, 50, 1)).translate([-25, 0, 0]).add(up(cyl(R, 35, 1)).subtract(up(rod(d / 2, -1, 40, 80))).subtract(boxAt(-20, -20, -20, 20, 5, 20)));
    b = b.subtract(alongX(rod(d / 2, -26, 26, 80)));
    const [k, s] = drill(b, [...[-17, 17].map((x) => [1.5, 5, (m) => m.rotate([90, 0, 0]).translate([x, -R, 0])]), [1.5, 5, onFront(0, 27, R)]]);
    spec(sku, { photo: [0.6, 0.55, 1] }, ['Размер 50 × 50 мм, гильзы Ø30 мм', 'Под трубу Ø19', 'Винты в 8 мм от торцов'], ['Отверстия винтов Ø3: по масштабу чертежа']);
    await save(sku, mesh(k, M.metal), ...s);
  };

  /* Упор трубы в стену. Стена при x = 0 */
  const socket = async (sku, A, B, C) => {
    const RF = B / 2, RB = 0.384 * B, a = A / 2, P = [[0, 0], [RF - 0.3, 0], [RF, 0.3], [RF, 2]];
    for (let i = 1; i <= 12; i++) { const t = (i * Math.PI) / 24; P.push([RF - (RF - RB) * Math.sin(t), 2 + 5.7 * (1 - Math.cos(t))]); }
    for (let i = 0; i <= 6; i++) { const t = (i * Math.PI) / 12; P.push([RB - 2 + 2 * Math.cos(t), C - 2 + 2 * Math.sin(t)]); }
    P.push([0, C]);
    const off = (m) => m.rotate([0, -90, 0]), ri = Math.min(a + 1.8, RB - 1.2), z = C * 0.7375;
    let b = lathe(P, 96).subtract(rod(a, 6.2, C + 1, 80)).subtract(rod(ri, -1, 10, 80));
    const insert = lathe([[2.5, 1.2], [ri, 1.2], [ri, 6.2], [5, 6.2], [5, 5.2], [2.5, 2.7]], 64), parts = [];
    for (const t of [45, 135]) {
      const at = (m) => m.rotate([0, 90, 0]).rotate([0, 0, t]).translate([0, 0, z]);
      b = b.subtract(at(rod(1.6, a - 1, RB + 1, 32)));
      parts.push(mesh(off(at(disc(1.55, a + 0.1, RB - 0.6, 0.2, 32).subtract(hexCut(1.5, RB - 2, RB)))), M.face));
    }
    spec(sku, { photo: [-1, 0.55, 0.7] }, [`Фланец Ø${n1(B)} мм, длина ${n1(C)} мм`, `Под трубу Ø${n1(A)}`], [`Корпус Ø${n1(2 * RB)}, вставка и винты: по масштабу чертежа`]);
    await save(sku, mesh(off(b), M.metal), mesh(off(insert), M.metal), ...parts);
  };

  /* Держатель трубы на верхней кромке стекла: дно паза при y = 0, труба вдоль X */
  const rider = async (sku, A, B, C0, D, E, blind) => {
    const C = C0 || D * 0.727, r = E / 2, n = r * 5 / 6, y0 = C - B, c = 0.4, P = [[0, -B], [n - c, -B], [n, c - B], [n, y0 - 17.9]], sh = y0 - 17.9;
    for (let k = 1; k <= 8; k++) { const t = (k * Math.PI) / 16; P.push([n + (r - n) * (1 - Math.cos(t)), sh + 4.5 * Math.sin(t)]); }
    const top = D - B, R = (r * r + 3.8 ** 2) / 7.6; P.push([r, top - 3.8]);
    for (let k = 1; k <= 12; k++) { const q = r * (1 - k / 12); P.push([q, top - R + Math.sqrt(R * R - q * q)]); }
    let b = up(lathe(P, 96)).subtract(boxAt(-20, -B - 1, -5.3, 20, 0, 5.3)).subtract(alongX(rod(A / 2, blind ? -20 : -20, blind ? r - 3.5 : 20, 80)).translate([0, y0, 0]));
    const t0 = y0 + A / 2;
    b = b.subtract(up(rod(2.55, t0 - 1, top + 2, 32))).subtract(rod(5, 4, 14, 40).translate([0, -B + 10, 0]));
    const set = (q, af, z0, z1) => disc(q, z0, z1, 0.3, 40).subtract(hexCut(af, z1 - 2.5, z1 + 1));
    spec(sku, { photo: blind ? [-1, 0.3, 0.45] : [1, 0.3, 0.45], ...pane }, [`Диаметр ${n1(E)} мм, высота ${n1(D)} мм`, `Отверстие под штангу Ø${n1(A)}${C0 ? ` на высоте ${n1(C)} мм` : ''}`, `Паз под стекло глубиной ${n1(B)} мм`],
      [`Низ Ø${n1(2 * n)}, паз 10,6 мм, винты: по масштабу чертежа`, ...(C0 ? [] : ['Высота оси в каталоге не указана, взята по масштабу']), ...(blind ? ['Дно глухого отверстия 3,5 мм: на чертеже не показано'] : [])]);
    await save(sku, mesh(b, M.metal), mesh(up(set(2.5, 2.5, t0 + 0.2, top - 0.6)), M.face), mesh(set(4.95, 5, 5.1, n - 1.1).translate([0, -B + 10, 0]), M.face), mesh(rod(4, G, 5.2, 32).translate([0, -B + 10, 0]), M.plastic));
  };

  /* Шарнир двух труб: шар разрезан поперёк оси */
  const knee = async (sku, A, B, C, D) => {
    const k = B / 30, R = B / 2, q = 13.5 * k, f = Math.max((D - C) / 21.5, (R + 0.3) / 17.6), y = (v) => v * f, cup = [[0, 9 * f], [8.7 * k, y(9)], [8.7 * k, y(12)]];
    for (let i = 1; i <= 8; i++) { const t = (i * Math.PI) / 16; cup.push([(8.7 + 5.9 * Math.sin(t)) * k, y(12 + 5 * (1 - Math.cos(t)))]); }
    cup.push([R, y(17.6)], [R, D - 0.4], [R - 0.4, D], [0, D]);
    const ball = Manifold.sphere(q, 72), low = ball.intersect(boxAt(-20, -20, -20, 20, -0.1, 20)), hole = Manifold.sphere(q + 0.3, 72).intersect(boxAt(-20, -0.1, -20, 20, 20, 20));
    const shell = lathe(cup, 80).subtract(rod(A / 2, D - C, D + 1, 64)).rotate([0, -90, 0]).subtract(hole).add(low), w = R - A / 2, X = D - 4.3;
    const [a, ka] = drill(shell, [[1.6, w - 0.3, (m) => m.translate([-X, 0, R])]]);
    const [b0, kb] = drill(shell.rotate([0, 0, 180]), [[1.6, w - 0.3, (m) => m.translate([X, 0, R])]]);
    const e = q - 3.7, b = b0.subtract(rod(5.2 * k, e, 14, 48).rotate([-90, 0, 0]));
    const pin = disc(5 * k, e - 0.2, q - 1.3, 0.4, 48).subtract(hexCut(5 * k, e + 0.5, 13)).rotate([-90, 0, 0]);
    sweep(sku, [a], [b]);
    spec(sku, { photo: [0.5, 0.7, 1], swing: 'bend', ...(sku === 'AT-SC-3A-19' && { range: [-80, 80] }) }, [`Длина ${n1(2 * D)} мм, гильзы Ø${n1(B)} мм`, `Под трубу Ø${n1(A)}, глубина ${n1(C)} мм`], ['Шар и шейка: по масштабу чертежа']);
    await save(sku, group('door', mesh(a, M.metal), ...ka), group('wall', mesh(b, M.metal), mesh(pin, M.face), ...kb));
  };

  /* Угол 90° из трубы: внешний угол острый, винты в 10 мм от торцов */
  const elbow = async (sku, A, B, C) => {
    const R = B / 2, half = (r, e) => alongX(rod(r, -C + R - e, 40, 96)).intersect(wall([[-90, -90], [-90, 60], [60, 60]].map(([x, y]) => [x, y]), -40, 40));
    const other = (m) => m.mirror([1, -1, 0]), one = half(R, 0).subtract(half(A / 2, 1));
    const body = half(R, 0).add(other(half(R, 0))).subtract(half(A / 2, 1).add(other(half(A / 2, 1))));
    const p = C - R - 10, [b, s] = drill(body, [[1.6, R - A / 2 - 0.3, onFront(-p, 0, R)], [1.6, R - A / 2 - 0.3, onFront(0, -p, R)]]);
    spec(sku, { photo: [0.5, 0.45, 1] }, [`Плечи ${n1(C)} мм, Ø${n1(B)} мм`, `Под трубу Ø${n1(A)}`, 'Винты в 10 мм от торцов'], ['Отверстия винтов Ø3,2: по масштабу чертежа']);
    await save(sku, mesh(b, M.metal), ...s);
  };

  const single = async () => {
    /* A-Z-5504: угол труб Ø30 и держатель стекла под ним. Ось труб на высоте 56 от низа */
    {
      const R = 15, a = 9.55, y = 35, C = 36, cut = (m) => m.intersect(plan([[-90, 90], [90, 90], [90, -90]].map(([x, z]) => [-x, z]), -40, 90));
      // Плечи вдоль +X и +Z, внешний угол при x = z = −15
      const arm = (r, e) => alongX(rod(r, -R, C + e, 96)).intersect(plan([[-15.01, -15.01], [60, 60], [60, -60], [-15.01, -60]], -40, 40)), two = (r, e) => { const m = arm(r, e); return m.add(m.mirror([1, 0, -1])); };
      let b = two(R, 0).translate([0, y, 0]).add(up(rod(12.5, -21, y - 8, 96))).subtract(two(a, 1).translate([0, y, 0])).subtract(boxAt(-5.5, -22, -20, 5.5, 0, 20));
      const [k, s] = drill(b, [[11.8, 0], [26.5, 0], [0, 11.8], [0, 26.5]].map(([x, z]) => [2.45, 5, onTop(x, y + R, z)]));
      spec('A-Z-5504', { photo: [1, 0.55, 0.8], pane: [-70, 70, -110, 0], turn: 90 }, ['Плечи 51 мм, трубы Ø30 мм', 'Низ Ø25, ось труб на высоте 56 мм', 'Паз под стекло 11 × 21 мм'], ['Под трубу Ø19, винты: по масштабу чертежа', 'Винта у стекла на чертеже нет']);
      await save('A-Z-5504', ...[k].map((m) => mesh(m.rotate([0, 90, 0]), M.metal)), (() => { const g = group('screws', ...s); g.rotation.y = Math.PI / 2; return g; })());
    }
    /* A-800FS: сквозная штанга и паз под стекло со сдвигом 52 мм */
    for (const [sku, q, H] of [['A-800FS-15', 15, 42], ['A-800FS-19', 19, 44]]) {
      const h = H - 22, c = H - 12, body = wall([[0, h], [0, H], [75, H], [75, 0], [53, 0], [53, h]], -10.5, 10.5).subtract(boxAt(12 - q / 2, c - q / 2, -11, 12 + q / 2, c + q / 2, 11)).subtract(boxAt(58, -1, -11, 70, 15, 11));
      const [b, s] = drill(body, [[2.5, 12 - q / 2 - 0.2, onTop(12, H, 0)], [2.5, 4.8, (m) => m.rotate([0, -90, 0]).translate([53, 8, 0])]]);
      const U = (r, e) => { const p = [[64 - r, 0 - e], [64 - r, 14.3 - 5.7]]; for (let i = 0; i <= 16; i++) { const t = Math.PI - (i * Math.PI) / 16; p.push([64 + r * Math.cos(t), 8.6 + r * Math.sin(t)]); } p.push([64 + r, -e]); return p; };
      const liner = wall(U(5.7, 0), -10.5, 10.5).subtract(wall(U(4.8, 1), -11, 11)), at = (m) => m.translate([-64, -13.4, 0]).rotate([0, 90, 0]);
      spec(sku, { photo: [1, 0.6, -0.9], ...pane, pane: [-70, 70, -110, 0] }, [`Размер 75 × ${H} × 21 мм`, `Под штангу ${q} × ${q}, сквозное`, 'От оси штанги до середины стекла 52 мм'], ['Паз 12 мм, прокладка и винты: по масштабу чертежа']);
      await save(sku, mesh(at(b), M.metal), mesh(at(liner), M.rubber), (() => { const g = group('screws', ...s), o = group('at', g); g.position.set(-0.064, -0.0134, 0); o.rotation.y = Math.PI / 2; return o; })());
    }
    /* A-700FS: штанга 15 × 15 входит в торец, дно 3 мм */
    {
      const c = 42 - 11, body = wall([[0, 20], [0, 42], [45, 42], [45, 0], [22, 0], [22, 20]], -11, 11).subtract(boxAt(-1, c - 7.5, -7.5, 42, c + 7.5, 7.5)).subtract(boxAt(28, -1, -12, 39, 18, 12));
      const [b, s] = drill(body, [[2.4, 3.3, onTop(12, 42, 0)], [2.4, 5.6, (m) => m.rotate([0, -90, 0]).translate([22, 8, 0])]]);
      const U = (r, e) => { const p = [[33.5 - r, -e], [33.5 - r, 17.7 - 5.3]]; for (let i = 0; i <= 16; i++) { const t = Math.PI - (i * Math.PI) / 16; p.push([33.5 + r * Math.cos(t), 12.4 + r * Math.sin(t)]); } p.push([33.5 + r, -e]); return p; };
      const liner = wall(U(5.3, 0), -11, 11).subtract(wall(U(4.6, 1), -12, 12)), at = (m) => m.translate([-33.5, -17, 0]).rotate([0, 90, 0]);
      spec('A-700FS', { photo: [0.9, 0.6, 1], pane: [-70, 70, -110, 0] }, ['Размер 45 × 42 × 22 мм', 'Под штангу 15 × 15, глухое'], ['Паз 11 мм, прокладка, винты и дно: по масштабу чертежа']);
      await save('A-700FS', mesh(at(b), M.metal), mesh(at(liner), M.rubber), (() => { const g = group('screws', ...s), o = group('at', g); g.position.set(-0.0335, -0.017, 0); o.rotation.y = Math.PI / 2; return o; })());
    }
    /* A-914AS: голова 27,5, глухое гнездо 19,5 */
    {
      const [b, s] = drill(box(-13.75, 6, -13.75, 13.75, 33.5, 13.75, 0.4).add(boxAt(-9.75, -21, -9.75, 9.75, 7, 9.75)).subtract(boxAt(-15, 10, -9.75, 9.75, 29.5, 9.75)).subtract(boxAt(-15, -22, -6, 15, 0, 6)), [[2.2, 3.7, onTop(0, 33.5, 0)], [3.75, 3.6, onFront(0, -12.9, 9.75)]]);
      spec('A-914AS', { photo: [-0.8, 0.45, 1], ...pane }, ['Голова 27,5 × 27,5 мм, высота 54,5 мм', 'Гнездо 19,5 × 19,5 мм, глухое', 'Паз под стекло 12 мм'], ['Глубина паза 21 мм, дно гнезда 4 мм, винты: по масштабу чертежа']);
      await save('A-914AS', mesh(b, M.metal), ...s);
    }
    /* A-921S-A-914S: торцевое гнездо и сквозное, соединены шпилькой */
    {
      const [a, s] = drill(box(-40, -14, -14, 0, 14, 14, 0.3).subtract(boxAt(-41, -9.5, -9.5, -4, 9.5, 9.5)), [[1.15, 4.4, onTop(-30.4, 14, 0)]]);
      const b = box(0, -14, -14, 28, 14, 14, 0.3).subtract(boxAt(4.1, -15, -9.5, 23.1, 15, 9.5)), pin = alongX(disc(1.1, -4, 4, 0.2, 24));
      spec('A-921S-A-914S', { photo: [-0.8, 0.75, 1] }, ['Размер 68 × 28 × 28 мм', 'Гнёзда под штангу 19 × 19 мм'], ['Дно гнезда 4 мм, шпилька и винт: по масштабу чертежа', 'Смещение осей 5 мм из описания на чертеже не показано']);
      await save('A-921S-A-914S', mesh(a.subtract(alongX(rod(1.1, -5, 1, 24))), M.metal), mesh(b.subtract(alongX(rod(1.1, -1, 4.2, 24))), M.metal), mesh(pin, M.face), ...s);
    }
    /* A-925S: держатель штанги под 45°, срез прижат к стене */
    {
      const S = Math.SQRT1_2, body = wall([[0, 0], [27.5, 0], [27.5, 54], [0, 26.5]], -13.75, 13.75).subtract(boxAt(4, -1, -9.75, 23.5, 25.5, 9.75));
      const [b, s] = drill(body.subtract(bar(2.6, [28, 29.6, 0], [-S, S, 0], 40)).subtract(bar(4.45, [23.15, 34.45, 0], [S, -S, 0], 20)), [[2, 3.7, onFront(13.75, 9.9, 13.75)]]);
      const at = (m) => m.translate([-13.75, -27, 0]);
      spec('A-925S', { photo: [1, 0.35, 0.9] }, ['Размер 27,5 × 27,5 × 54 мм, срез 45°', 'Гнездо 19,5 мм'], ['Глубина гнезда, отверстие Ø5,2 с выборкой Ø8,9 и винт: по масштабу чертежа']);
      await save('A-925S', mesh(at(b), M.metal), (() => { const g = group('screws', ...s); g.position.set(-0.01375, -0.027, 0); return g; })());
    }
    /* A-B-ST-4211 и -4212: угол для штанги 30 × 10, лежит в плане */
    {
      const [b, s] = drill(plan([[0, 0], [73.5, 0], [73.5, -73.5], [33, -73.5], [33, -40.5], [0, -40.5]], -10.25, 10.25)
        .subtract(plan([[-1, -4.8], [68.7, -4.8], [68.7, -74.5], [37.8, -74.5], [37.8, -35.7], [-1, -35.7]], -5.35, 5.35)), [[7.4, -20.25], [22.7, -20.25], [53.25, -66.1], [53.25, -50.8]].map(([x, z]) => [3, 4.7, onTop(x, 10.25, z)]));
      spec('A-B-ST-4211', { photo: [-0.5, 0.8, 0.9] }, ['Плечи 73,5 мм, сечение 40,5 × 20,5 мм', 'Канал 30,9 × 10,7 мм'], ['Винты: по масштабу чертежа']);
      await save('A-B-ST-4211', ...[mesh(b, M.metal), ...s].map((q) => (q.position.set(-0.037, 0, 0.037), q)));
    }
    {
      const t = Math.tan(22.5 * deg), W = 37.6, L = 34.5, c = Math.cos(45 * deg), f = (d, e) => { const x = L + d * t, k = L + e; return [[-e, d - W], [x, d - W], [x + (k + d * t) * c, d - W - (k + d * t) * c]]; };
      // d от внутренней грани; первое плечо вдоль X, второе повёрнуто на 45°
      const band = (d0, d1, e) => [...f(d0, e), ...f(d1, e).map(([x, z], i) => (i == 2 ? [x + 0, z] : [x, z])).reverse()], line = (d, e) => { const x = L + d * t, l = L + d * t + e; return [[-e, d - W], [x, d - W], [x + l * c, d - W - l * c]]; };
      const ring = (d0, d1, e) => [...line(d0, e), ...line(d1, e).reverse()], arm = 34.5, cr = [L + W / 2 * t, -W / 2];
      const scr = [[6.7, -W / 2], [21, -W / 2], ...[21, 6.7].map((v) => { const l = L + (W / 2) * t - v; return [cr[0] + l * c, cr[1] - l * c]; })];
      const [b, s] = drill(plan(ring(0, W, 0), -8.25, 8.25).subtract(plan(ring(3.45, W - 3.45, 1), -5.35, 5.35)), scr.map(([x, z]) => [2.75, 2.7, onTop(x, 8.25, z)]));
      spec('A-B-ST-4212', { photo: [-0.4, 0.8, 0.9] }, ['Угол 135°, плечи 34,5 мм', 'Сечение 37,6 × 16,5 мм, канал 30,7 × 10,7 мм'], ['Винты: по масштабу чертежа']);
      await save('A-B-ST-4212', ...[mesh(b, M.metal), ...s].map((q) => (q.position.set(-0.045, 0, 0.03), q)));
    }
    /* A-B-ST-4201: штанга 30 × 10 входит спереди, стекло снизу. Середина стекла при z = 0, верх паза при y = 0 */
    {
      const pts = [[-10.5, -17], [-6.5, -17], [-6.5, 0], [6.5, 0], [6.5, -17], [10.5, -17], [10.5, 3], [20.5, 3], [20.5, 24], [-10.5, 24]];
      const m = Manifold.extrude(poly(pts.map(([z, y]) => [-z, y])), 35).rotate([0, 90, 0]).translate([-17.5, 0, 0]);
      const [b, s] = drill(m.subtract(boxAt(-15.5, 9.7, -6.5, 15.5, 20.7, 21)), [-10.3, 10.3].map((x) => [3.65, 3.8, onFront(x, -9.6, 10.5)]));
      spec('A-B-ST-4201', { photo: [0.75, 0.55, 1], ...pane }, ['Размер 35 × 41 × 31 мм', 'Гнездо под штангу 31 × 11 мм, глухое', 'Паз под стекло 13 мм'], ['Глубина паза 17 мм и винты: по масштабу чертежа', 'Стороны чертежа в разном масштабе, взяты подписи']);
      await save('A-B-ST-4201', mesh(b, M.metal), ...s);
    }
    /* A-B-ST-4207: сквозная штанга со сдвигом */
    {
      const body = wall([[0, 23], [0, 41], [87.5, 41], [87.5, 0], [65.8, 0], [65.8, 23]], -9.25, 9.25).subtract(boxAt(3.5, 26.6, -10, 34.3, 37.3, 10)).subtract(boxAt(70.3, -1, -10, 83, 21.8, 10));
      const [b, s] = drill(body, [[1.65, 3.5, onTop(18.9, 41, 0)], [1.65, 4.3, (m) => m.rotate([0, -90, 0]).translate([65.8, 5.1, 0])]]), at = (m) => m.translate([-76.65, -21.8, 0]).rotate([0, 90, 0]);
      spec('A-B-ST-4207', { photo: [1, 0.6, -0.9], ...pane }, ['Размер 87,5 × 41 × 18,5 мм', 'Отверстие под штангу 30,8 × 10,7 мм', 'Паз под стекло 12,7 мм'], ['Глубина паза 22 мм и винты: по масштабу чертежа']);
      await save('A-B-ST-4207', mesh(at(b), M.metal), (() => { const g = group('screws', ...s), o = group('at', g); g.position.set(-0.07665, -0.0218, 0); o.rotation.y = Math.PI / 2; return o; })());
    }
    /* A-394-1-4: труба 30 × 10 сверху, стекло снизу */
    {
      const [b, s] = drill(box(-12, 28, -18.5, 12, 46, 18.5, 0.3).add(boxAt(-12, -20, -10, 12, 28.5, 10)).subtract(boxAt(-13, 31.3, -15.4, 13, 42.4, 15.4)).subtract(boxAt(-13, -21, -6.25, 13, 0, 6.25)), [[1.6, 3.6, onFront(0, -11.9, 10)]]);
      spec('A-394-1-4', { photo: [0.9, 0.5, 0.9], ...pane }, ['Размер 37 × 24 × 66 мм', 'Ножка 20 мм, паз под стекло 12,5 × 20 мм'], ['Гнездо 30,8 × 11 мм и винт: по масштабу чертежа', 'Верхних винтов на чертеже нет, на фото они есть']);
      await save('A-394-1-4', mesh(b, M.metal), ...s);
    }
    /* A-B-ST-4202: стекло и штанга под 135°, в плане */
    {
      const k = 37 / 35.3, q = (x, y) => [(x - 17.8) * k, -(y - 24.4) * k], out = [[3.2, 14.9], [30.5, 14.9], [39.9, 5.5], [53.4, 19], [38.5, 33.9], [3.2, 33.9]].map((p) => q(...p));
      const inn = [[17, 20.2], [32.3, 20.2], [44.4, 8], [53, 16.6], [41.2, 28.5], [17, 28.5]].map((p) => q(...p)), z0 = q(0, 18.7)[1];
      const body = plan(out, -17.75, 17.75).subtract(plan(inn, -15.7, 15.7)).subtract(boxAt(-40, -20, -6.35, 0, 20, 6.35));
      const zb = q(0, 14.9)[1], [b, s] = drill(body, [-10.25, 10.25].map((y) => [2, 3, onFront(-11.8, y, zb)]));
      spec('A-B-ST-4202', { photo: [-0.9, 0.5, 1], pane: [-110, 0, -70, 70] }, ['Угол 135°, высота 35,5 мм', 'Паз под стекло 12,7 мм', 'Толщина 19,7 мм'], ['Глубина паза 15 мм, канал под штангу, винты: по масштабу чертежа']);
      await save('A-B-ST-4202', mesh(b, M.metal), ...s);
    }
    /* A-915SA: гнездо 20 × 20 на шарнирной лапке и зажим стекла. Верх паза при y = 0 */
    {
      // План чертежа: x вправо, y вниз; паз под стекло при x = 39,5–51,9, y от 29
      const p = (x, y) => [x - 45.7, 29 - y], left = wall([p(0, 0), p(25, 0), p(25, 25), p(0, 25)], -12, 12).subtract(boxAt(p(-1, 0)[0], p(0, 22.5)[1], -10, p(22, 0)[0], p(0, 2.5)[1], 10));
      const ax = 38, tongue = boxAt(p(24, 0)[0], p(0, 16.2)[1], -7.5, p(ax, 0)[0], p(0, 8.4)[1], 7.5).add(up(rod(10, p(0, 16.2)[1], p(0, 8.4)[1], 64)).translate([p(ax, 0)[0], 0, 0]));
      const hollow = up(rod(17.7, -40, 40, 128)).translate([p(40.7, 0)[0], 0, 0]);
      const a = left.subtract(hollow).add(tongue);
      const round = up(rod(17.7, -40, 40, 128)).translate([p(45.7, 0)[0], 0, 0]).add(boxAt(p(45.7, 0)[0], -40, -12.5, 60, 40, 12.5));
      let b = wall([p(28, 0), p(56, 0), p(56, 50), p(34.7, 50), p(34.7, 25), p(28, 25)], -12.5, 12.5).intersect(round).subtract(boxAt(-40, p(0, 17.4)[1], -13, p(51, 0)[0], p(0, 8.1)[1], 13)).subtract(boxAt(-6.2, -30, -13, 6.2, 0, 13));
      const X = p(ax, 0)[0], pin = (r, y0, y1) => up(disc(r, y0, y1, 0.3, 48)).translate([X, 0, 0]);
      b = b.subtract(up(rod(3, 5, 40, 40)).translate([X, 0, 0])).subtract(up(rod(6, 26, 40, 48)).translate([X, 0, 0]));
      const bolt = pin(2.9, 5.5, 26.5).add(pin(5.9, 26, 28.6)).subtract(up(hexCut(4, 27, 30)).translate([X, 0, 0]));
      const [k, s] = drill(a.subtract(up(rod(3, 5, 40, 40)).translate([X, 0, 0])), [[1.2, 2.2, onTop(p(7.5, 0)[0], 29, 0)]]);
      const g = group('at', mesh(k, M.metal), ...s, mesh(b, M.metal), mesh(bolt, M.face)); g.rotation.y = Math.PI / 2;
      spec('A-915SA', { photo: [1, 0.6, 0.8], ...pane }, ['Длина 56 мм, ширина 24 мм', 'Гнездо под штангу 20 × 20 мм'], ['Паз под стекло 12,4 × 21 мм, лапка и ось: по масштабу чертежа', 'Показан в прямом положении']);
      await save('A-915SA', g);
    }
    /* Трубы и направляющая: разрез и длины */
    const tube = async (sku, lengths, w, h, iw, ih, r, dims, est) => {
      const f = (a, b, q) => (q ? CrossSection.square([a - 2 * q, b - 2 * q], true).offset(q, 'Round', 2, 32) : CrossSection.square([a, b], true));
      await seal(sku, lengths, [[f(w, h, r).subtract(f(iw, ih, Math.max(0, r - (w - iw) / 2))), M.metal, 'metal']]); spec(sku, { photo: [0.7, 0.6, 1], profile: true }, dims, est);
    };
    await tube('A-S-15x15', [3000], 15, 15, 12.5, 12.5, 0.6, ['Труба 15 × 15 мм', 'Внутри 12,5 мм', 'Длина 3000 мм'], ['По чертежу стенка 1,25 мм, в названии 1,5 мм']);
    await tube('AX-B-ST-4200-1', [2000, 2200, 3000], 10, 30, 7, 27, 0.4, ['Штанга 30 × 10 мм, стенка 1,5 мм', 'Длина 2000, 2200 или 3000 мм'], ['Радиус углов: по масштабу чертежа']);
    await seal('A-B-LS-233', [1100, 2200], [[CrossSection.circle(4, 64), M.metal, 'metal']]); spec('A-B-LS-233', { photo: [0.7, 0.6, 1], profile: true }, ['Пруток Ø8 мм', 'Длина 1100 или 2200 мм'], []);
    /* A-830-S4: напольная направляющая, прижимы выгнуты к стеклу. Стекло вдоль Z */
    {
      const arc = (e, m, z0 = 30, k = 24) => { const d = m - e, R = d ? (z0 * z0 + d * d) / (2 * d) : 0, p = []; for (let i = 0; i <= k; i++) { const z = -z0 + (2 * z0 * i) / k; p.push([m - R + Math.sign(R) * Math.sqrt(R * R - z * z), z]); } return p; };
      const post = [plan([[0, -30], [0, 30], ...arc(3, 6.5).reverse()], 0, 22.5), plan([...arc(23, 17.45), ...arc(27, 32.4).reverse()], 0, 22.5), plan([[50, 30], [50, -30], ...arc(47, 43.5)], 0, 22.5)];
      let b = post.reduce((a, q) => a.add(q), boxAt(0, 0, -30, 50, 4, 30)); for (const z of [-21, 21]) b = b.subtract(up(rod(4, -1, 30, 48)).translate([25, 0, z]));
      // Вставки: тот же изгиб, выступ 1,4 мм в середине
      const pad = (e, m, s) => { const A = arc(e, m).filter(([, z]) => Math.abs(z) < 15); return plan([...A.map(([x, z]) => [x + s * 1.45 * Math.cos((z / 15) * Math.PI / 2) ** 0.5, z]), ...A.reverse()], 6.5, 20); };
      const pads = [pad(3, 6.5, 1), pad(23, 17.45, -1), pad(27, 32.4, 1), pad(47, 43.5, -1)];
      const at = (m) => m.translate([-25, 0, 0]);
      spec('A-830-S4', { photo: [0.8, 0.8, 1] }, ['Размер 50 × 60 × 22,5 мм', 'Два паза под стекло 8 мм'], ['Изгиб стенок, вставки и отверстия Ø8: по масштабу чертежа']);
      await save('A-830-S4', mesh(at(b), M.metal), ...pads.map((q) => mesh(at(q), M.rubber)));
    }
    /* A-830-S5: направляющая с пружинящими вставками */
    {
      let b = boxAt(-25, 0, -10, 25, 24, 10); for (const s of [-1, 1]) b = b.subtract(boxAt(Math.min(s * 5.5, s * 21), 3.6, -11, Math.max(s * 5.5, s * 21), 25, 11));
      b = b.subtract(up(rod(2.4, -1, 30, 48))).subtract(up(lathe([[0, 20.8], [2.4, 20.8], [4, 24], [4, 25], [0, 25]], 48)));
      const bow = (L, h) => { const R = (L * L / 4 + h * h) / (2 * h), p = []; const a = Math.asin(L / 2 / R); for (let i = 0; i <= 20; i++) { const t = -a + (2 * a * i) / 20; p.push([R * Math.sin(t), h - R + R * Math.cos(t)]); } return p; };
      const lens = (L, h, i) => poly([...bow(L, h), ...bow(L - 2.6, i).reverse(), [-L / 2 + 1.3, -0.01], [L / 2 - 1.3, -0.01]].slice(0, 42));
      const side = lens(18.8, 3.75, 2.2), bot = lens(15.4, 4.5, 2.6), pads = [];
      for (const s of [-1, 1]) {
        const x0 = s * 5.5, x1 = s * 21, X = (x0 + x1) / 2, pr = (cs, a, x, y) => ext(cs.rotate(a).translate([x, y]), 20, -10);
        pads.push(pr(side, s > 0 ? -90 : 90, x0, 14.1), pr(side, s > 0 ? 90 : -90, x1, 14.1), pr(bot, 0, X, 3.6));
      }
      spec('A-830-S5', { photo: [0.6, 0.7, 1] }, ['Размер 50 × 20 × 24 мм', 'Пазы 15,5 мм, просвет под стекло 8 мм'], ['Вставки и отверстие Ø4,8: по масштабу чертежа', 'Стенки 4 мм: остаток от подписей']);
      await save('A-830-S5', mesh(b, M.metal), ...pads.map((q) => mesh(q, M.pvcGrey)));
    }
    /* A-B-LS-273: кольцо в отверстии Ø52, две половины по обе стороны стекла */
    {
      const z = 10.5, g = 4.5, half = lathe([[20, 0], [25, 0], [25, g], [30, g], [30, z - 3.1], [22.5, z], [20, z]], 128), lin = lathe([[25, 0], [25.5, 0], [25.5, G], [29.7, G], [29.7, g], [25, g]], 128), flip = (m) => m.mirror([0, 0, 1]);
      spec('A-B-LS-273', { photo: [0.6, 0.45, 1], pane: [-80, 60, -70, 70], hole: [0, 0, 26] }, ['Кольцо Ø60 мм, внутри Ø40 мм, толщина 21 мм', 'Отверстие в стекле Ø52'], ['Паз на чертеже 7 мм, раздвинут под стекло 8 мм с прокладкой', 'Скос кольца: по масштабу чертежа', 'В описании диаметр ручки 64 мм, на чертеже 60']);
      await save('A-B-LS-273', ...[half, flip(half)].map((m) => mesh(m, M.metal)), ...[lin, flip(lin)].map((m) => mesh(m, M.rubber)));
    }
    /* A-SGK-01: стеклянный кноб, стекло Ø40 на латунных втулках */
    {
      // Дуга контура между двумя точками (z, r) со стрелой h наружу, от оси
      const arc = ([z0, r0], [z1, r1], h) => {
        const L = Math.hypot(z1 - z0, r1 - r0), d = [(z1 - z0) / L, (r1 - r0) / L], n = d[0] > 0 ? [-d[1], d[0]] : [d[1], -d[0]], R = (L * L / 4 + h * h) / (2 * h), a = Math.asin(L / 2 / R);
        return Array.from({ length: 13 }, (_, i) => { const t = -a + (a * i) / 6, u = R * Math.sin(t), v = h - R + R * Math.cos(t); return [(z0 + z1) / 2 + d[0] * u + n[0] * v, (r0 + r1) / 2 + d[1] * u + n[1] * v]; });
      };
      const e = 37, out = [[e, 13.55], ...arc([e, 13.55], [e - 4.5, 20], 0.55).slice(1, -1), [e - 4.5, 20], [e - 9.5, 20], ...arc([e - 9.5, 20], [e - 18, 7.45], 1.3).slice(1, -1), [e - 18, 7.45]];
      const glass = lathe([[0, e - 18], ...out.reverse().map(([z, r]) => [r, z]), [0, e]], 128), sl = lathe([[0, 4.1], [7.1, 4.1], [7.45, 4.45], [7.45, e - 18], [0, e - 18]], 96), rub = lathe([[3.6, 3.05], [7.1, 3.05], [7.1, 4.1], [3.6, 4.1]], 64);
      const flip = (m) => m.rotate([0, 180, 0]), half = [[glass, M.crystal], [sl, M.metal], [rub, M.pvc]];
      spec('A-SGK-01', { photo: [0.9, 0.35, 0.75], pane: [-60, 60, -60, 60], hole: [0, 0, 4.5], pt: 6 }, ['Стекло Ø40 мм, общая длина 74 мм', 'Отверстие в стекле Ø9', 'Показан под стекло 6 мм'], ['Дуги стекла и втулка Ø15: по масштабу чертежа']);
      await save('A-SGK-01', ...half.flatMap(([m, q]) => [mesh(m, q), mesh(flip(m), q)]), mesh(rod(3.1, -5, 5, 40), M.metal));
    }
  };
  return { sleeve, tee, socket, rider, knee, elbow, single };
};
