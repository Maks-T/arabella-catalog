// Типовая сантехника для душевой: размеры обычные для рынка, без привязки к бренду. Всё в мм.
import { FURNITURE } from './ceramics.mjs';
import { Part, body, box, cyl, bend, spline, pipe, plate } from './geo.mjs';
const M = 'metal', N = 'nozzle', D = 'dark', W = 'acrylic';
const X = [0, 0, -90], Z = [90, 0, 0], DOWN = [180, 0, 0]; // ось Y детали → +X, +Z, −Y
const P = () => new Part();

const dots = (list, r = 2.2, h = 2) => { const o = P(), c = body(N, [[r, 0], [r * 0.55, h]], { seg: 8, caps: 'top' }); for (const [x, z] of list) o.add(c, [x, 0, z]); return o; };
const rings = (n, step, per = 6) => { const l = [[0, 0]]; for (let k = 1; k <= n; k++) for (let i = 0; i < k * per; i++) { const a = (i / (k * per)) * 2 * Math.PI; l.push([Math.cos(a) * k * step, Math.sin(a) * k * step]); } return l; };
const grid = (nx, nz, sx, sz = sx) => { const l = []; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) l.push([(i - (nx - 1) / 2) * sx, (k - (nz - 1) / 2) * sz]); return l; };

/** Верхний душ, точка крепления сверху в нуле, вода вниз */
const headRound = (d) => P().add(body(M, [[d / 2 - 4, -36], [d / 2, -36, 1.5], [d / 2, -30, 2], [32, -26, 8], [15, -20, 2], [15, 0, 1], [13.9, 0]], { seg: 64 })).add(dots(rings(5, d / 12)), [0, -36, 0], DOWN);
const headSquare = (a) => P().add(box(M, a, 7, a, 8, 1.5, { seg: 16 }), [0, -34, 0]).add(cyl(M, 26, 6, 2), [0, -27.5, 0]).add(cyl(M, 14, 22, 1), [0, -22, 0]).add(dots(grid(9, 9, a / 10)), [0, -34, 0], DOWN);

/** Лейка: низ рукоятки в нуле, рукоятка вверх, вода в +Z */
const handRound = () => P()
  .add(body(M, [[8, 0], [9.5, 0, 1], [10.5, 20], [12.5, 120], [11.5, 178]], { seg: 20 }))
  .add(P().add(body(M, [[4, -16], [30, -13, 10], [53, -4, 5], [55, 2, 2], [53, 5, 1], [47, 5]], { seg: 40 })).add(dots(rings(4, 10)), [0, 5, 0]), [0, 212, 6], [90 + 12, 0, 0]);
const handSquare = () => P().add(box(M, 26, 232, 20, 4, 2), [0, 10, 0]).add(cyl(M, 9, 12, 1, { seg: 20 })).add(dots(grid(3, 11, 7, 9), 1.7), [0, 180, 10], Z);

const flange = (r = 32, h = 8) => cyl(M, r, h, 2);
/** Подводы 150 мм между центрами: чашки у стены и переходы к корпусу */
const inlets = (z, r = 32) => { const o = P(); for (const s of [-75, 75]) o.add(flange(r, 9), [s, 0, 0], Z).add(cyl(M, 13, z, 0.5, { seg: 24 }), [s, 0, 0], Z); return o; };
const inletsSq = (z) => { const o = P(); for (const s of [-75, 75]) o.add(box(M, 60, 9, 60, 4, 1.5), [s, 0, 0], Z).add(cyl(M, 13, z, 0.5, { seg: 24 }), [s, 0, 0], Z); return o; };

/** Термостат: корпус вдоль X, ручки по краям, выход вниз */
const thermostat = () => {
  const o = P().add(inlets(58)).add(cyl(M, 22, 200, 1), [-100, 0, 62], X);
  for (const s of [1, -1]) {
    const r = [0, 0, -90 * s];
    o.add(cyl(D, 20, 3, 0.3), [100 * s, 0, 62], r).add(body(M, [[22, 0], [23, 0, 1], [23, 40, 3], [19, 40]]), [102.5 * s, 0, 62], r)
      .add(cyl(M, 3.5, 7, 1, { seg: 12 }), [122 * s, 21, 62]);
  }
  return o.add(cyl(M, 10.5, 16, 1, { seg: 24 }), [0, -36, 62]);
};
const thermostatSq = () => {
  const o = P().add(inletsSq(50)).add(box(M, 200, 40, 44, 4, 1.5), [0, -20, 62]);
  for (const s of [1, -1]) o.add(box(D, 3, 36, 40, 3, 0.3), [101.5 * s, -18, 62]).add(box(M, 38, 40, 44, 4, 1.5), [122 * s, -20, 62]).add(cyl(M, 3, 5, 1, { seg: 12 }), [122 * s, 19, 62]);
  return o.add(cyl(M, 10.5, 16, 1, { seg: 24 }), [40, -35, 62]);
};

/** Ползунок с держателем лейки: труба вдоль Y в нуле, лейка вставляется в точке hold */
const LEAN = 16;
const slider = (sq) => {
  const o = sq ? P().add(box(M, 34, 40, 34, 4, 2), [0, -20, 0]) : P().add(cyl(M, 17, 40, 2), [0, -20, 0]);
  return o.add(cyl(M, 9, 22, 1, { seg: 20 }), [0, 0, 12], Z).add(body(M, [[12, 0], [15, 0, 1], [17, 30, 1], [14, 30]], { seg: 24 }), [0, -15, 46], [LEAN, 0, 0])
    .add(cyl(M, 10, 14, 2, { seg: 20 }), [sq ? 15 : 14, 0, 0], X);
};
/** Лейка в держателе. Возвращает деталь и точку, где начинается шланг */
const held = (hand, y, z) => { const a = (LEAN * Math.PI) / 180, k = 32; return [P().add(hand, [0, y - 15 - (k - 15) * Math.cos(a), z + 46 - (k - 15) * Math.sin(a)], [LEAN, 0, 0]), [0, y - 15 - (k - 15) * Math.cos(a), z + 46 - (k - 15) * Math.sin(a)]]; };
const hose = (from, to, low, side) => {
  const [x, y, z] = from, [u, v, w] = to;
  return pipe(M, spline([[x, y + 4, z + 1], [x, y - 60, z - 12], [side * 0.7, (y + low) / 2 + 60, (z + w) / 2 + 26], [side, low + 90, w + 22], [side * 0.62, low, w + 14], [u + side * 0.12, low + 70, w + 5], [u, v - 45, w], [u, v, w]], 52), 7, 10);
};

/** Стойка: ноль на стене в середине смесителя */
const column = (sq) => {
  const z = 62, top = 1130, reach = 400, o = P(), sec = sq ? { w: 20, h: 20, r: 2.5 } : 11;
  o.add(sq ? thermostatSq() : thermostat());
  o.add(sq ? box(M, 30, 14, 30, 4, 1.5) : cyl(M, 16, 16, 2), [0, 19, z]);
  o.add(pipe(M, bend([[0, 24, z], [0, top, z], [0, top, z + reach]], sq ? 24 : 60, sq ? 6 : 10), sec, 20));
  o.add(sq ? box(M, 46, 9, 46, 4, 1.5) : flange(26, 9), [0, top - 200, 0], Z).add(cyl(M, 8, z, 0.5, { seg: 20 }), [0, top - 200, 0], Z).add(sq ? box(M, 30, 30, 30, 4, 1.5) : cyl(M, 15, 30, 2), [0, top - 215, z]);
  o.add(sq ? headSquare(250) : headRound(250), [0, top - (sq ? 8 : 9), z + reach - 14]);
  const y = 560, [h, from] = held(sq ? handSquare() : handRound(), y, z);
  return o.add(slider(sq), [0, y, z]).add(h).add(hose(from, [sq ? 40 : 0, -32, z], -430, 95));
};

const lever = (len) => body(M, [[4, 0], [5, 0, 1], [4.2, len, 2], [2, len]], { seg: 16 });
const mixer = () => P().add(inlets(56)).add(cyl(M, 21, 196, 3), [-98, 0, 60], X)
  .add(body(M, [[23, 0], [23, 46, 1], [21, 46]]), [0, 0, 62], Z).add(cyl(D, 21, 3, 0.3), [0, 0, 107], Z).add(cyl(M, 23, 26, 3), [0, 0, 109.5], Z)
  .add(lever(82), [0, 18, 123], [12, 0, 0]).add(cyl(M, 10.5, 18, 1, { seg: 24 }), [0, -37, 60]);
const builtin = () => P().add(cyl(M, 80, 6, 2, { seg: 64 }), [0, 0, 0], Z).add(cyl(M, 25, 34, 1), [0, -22, 5], Z).add(cyl(D, 23, 3, 0.3), [0, -22, 38], Z).add(cyl(M, 25, 24, 3), [0, -22, 40.5], Z)
  .add(lever(70), [0, -2, 53], [12, 0, 0]).add(cyl(M, 13, 22, 2, { seg: 24 }), [0, 45, 5], Z).add(cyl(M, 3, 8, 1, { seg: 12 }), [0, 56, 20]);
const wallHead = () => P().add(flange(30, 10), [0, 0, 0], Z).add(pipe(M, bend([[0, 0, 4], [0, 0, 400], [0, -34, 400]], 24), 11, 20)).add(headRound(250), [0, -30, 400]);
const ceilHead = () => P().add(box(M, 60, 9, 60, 4, 1.5), [0, -9, 0]).add(pipe(M, [[0, -4, 0], [0, -124, 0]], { w: 22, h: 22, r: 2.5 })).add(headSquare(300), [0, -118, 0]);
const rail = () => {
  const z = 55, o = P().add(cyl(M, 11, 700, 2, { seg: 24 }), [0, -350, z]);
  for (const y of [-320, 320]) o.add(flange(25, 9), [0, y, 0], Z).add(cyl(M, 9, z, 0.5, { seg: 20 }), [0, y, 0], Z);
  o.add(flange(28, 9), [0, -480, 0], Z).add(cyl(M, 12, 36, 2, { seg: 24 }), [0, -480, 0], Z).add(cyl(M, 10, 26, 1, { seg: 24 }), [0, -506, 27]);
  const [h, from] = held(handRound(), 170, z);
  return o.add(slider(false), [0, 170, z]).add(h).add(hose(from, [0, -500, 27], -760, 110));
};

const frame = (w, d, h, t, R) => body(M, [[R, -h], [R, 0, 0.8], [R - t, 0, 0.8], [R - t, -h + 1]], { hx: w / 2 - R, hz: d / 2 - R, seg: 8, arc: 1, caps: false }).add(box(D, w - t, 1, d - t, R, 0.3), [0, -h, 0]);
const linear = (L = 700) => {
  const o = P().add(frame(L, 70, 20, 3, 4));
  for (const z of [-26.5, 26.5]) o.add(box(M, L - 8, 3, 9, 1, 0.5, { seg: 4, arc: 1 }), [0, -3.5, z]);
  const n = Math.round((L - 16) / 16);
  for (let i = 0; i <= n; i++) o.add(box(M, 8, 3, 46, 0.5, 0.4, { seg: 4, arc: 1 }), [((i - n / 2) * (L - 16)) / n, -3.6, 0]);
  return o;
};
const point = () => {
  const o = P().add(frame(120, 120, 22, 4, 6));
  for (const s of [-1, 1]) o.add(box(M, 110, 3, 10, 1, 0.5, { seg: 4, arc: 1 }), [0, -3.5, s * 50]).add(box(M, 10, 3, 92, 1, 0.5, { seg: 4, arc: 1 }), [s * 50, -3.5, 0]);
  for (let i = -3; i <= 3; i++) o.add(box(M, 6, 3, 92, 0.5, 0.4, { seg: 4, arc: 1 }), [i * 12.5, -3.6, 0]);
  return o;
};
const tray = (a = 900) => P().add(body(W, [[68, 0], [70, 0, 1], [70, 35, 6], [24, 35, 5], [16, 24, 5], [2, 23]], { hx: a / 2 - 70, hz: a / 2 - 70, seg: 24 }), [0, 0, a / 2])
  .add(cyl(M, 57, 5, 2, { seg: 48 }), [0, 21, a / 2]);

const shelf = () => {
  const w = 300, d = 120, o = P().add(box(M, w, 4, d, 12, 1, { seg: 16 }), [0, -2, d / 2]).add(box(M, w - 60, 34, 5, 2, 1), [0, -34, 2.5]);
  o.add(pipe(M, bend([[-w / 2 + 9, 34, 4], [-w / 2 + 9, 34, d - 6], [w / 2 - 9, 34, d - 6], [w / 2 - 9, 34, 4]], 14, 6), 4, 12));
  for (const x of [-w / 2 + 9, w / 2 - 9]) o.add(cyl(M, 9, 5, 1, { seg: 20 }), [x, 34, 0], Z);
  for (const x of [-70, 70]) o.add(cyl(M, 3.5, 34, 0.5, { seg: 10 }), [x, 0, d - 6]);
  return o;
};
const cornerShelf = (R = 220) => {
  const arc = (r, z0 = 0) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * (Math.PI / 2); return [Math.cos(a) * r + z0, Math.sin(a) * r + z0]; });
  const o = P().add(plate(M, [[0, 0], [R, 0], ...arc(R).slice(1, -1), [0, R]], 4), [0, -2, 0]);
  const a0 = 0.035, pts = Array.from({ length: 23 }, (_, i) => { const a = a0 + (i / 22) * (Math.PI / 2 - 2 * a0); return [Math.cos(a) * (R - 7), 34, Math.sin(a) * (R - 7)]; });
  o.add(pipe(M, [[R - 7, 34, 2], ...pts, [2, 34, R - 7]], 4, 12)).add(cyl(M, 9, 5, 1, { seg: 20 }), [R - 7, 34, 0], Z).add(cyl(M, 9, 5, 1, { seg: 20 }), [0, 34, R - 7], X);
  for (const a of [0.5, 1.07]) o.add(cyl(M, 3.5, 34, 0.5, { seg: 10 }), [Math.cos(a) * (R - 7), 0, Math.sin(a) * (R - 7)]);
  return o.add(box(M, 120, 30, 4, 1.5, 0.7), [90, -30, 2]).add(box(M, 4, 30, 120, 1.5, 0.7), [2, -30, 90]);
};
const hook = () => P().add(flange(24, 10), [0, 0, 0], Z).add(body(M, [[8, 0], [8, 34, 6], [13, 40, 3], [13, 46, 2], [10, 46]], { seg: 28 }), [0, 0, 8], Z);
const towel = (L = 600) => {
  const o = P().add(cyl(M, 9, L + 40, 2, { seg: 24 }), [-(L + 40) / 2, 0, 70], X);
  for (const s of [-1, 1]) o.add(flange(24, 10), [(s * L) / 2, 0, 0], Z).add(cyl(M, 8, 70, 0.5, { seg: 20 }), [(s * L) / 2, 0, 0], Z).add(cyl(M, 13, 22, 2, { seg: 24 }), [(s * L) / 2 - 11, 0, 70], X);
  return o;
};

export const ITEMS = [
  ['stoyka-kruglaya', 'Душевая стойка, круглая', 'Верхний душ Ø250, вылет 400, высота над смесителем 1130 мм', 'Середина смесителя на стене', column(false)],
  ['stoyka-kvadratnaya', 'Душевая стойка, квадратная', 'Верхний душ 250 × 250, вылет 400, высота над смесителем 1130 мм', 'Середина смесителя на стене', column(true)],
  ['termostat', 'Термостат', 'Между подводами 150, ширина 285 мм', 'Середина смесителя на стене', thermostat()],
  ['smesitel', 'Смеситель с одной ручкой', 'Между подводами 150, ширина 214 мм', 'Середина смесителя на стене', mixer()],
  ['smesitel-vstroennyy', 'Встроенный смеситель', 'Накладка Ø160, вылет 71 мм', 'Середина накладки на стене', builtin()],
  ['verhniy-dush-nastennyy', 'Верхний душ от стены', 'Лейка Ø250, вылет 400 мм', 'Крепление на стене', wallHead()],
  ['verhniy-dush-potolochnyy', 'Верхний душ с потолка', 'Лейка 300 × 300, опуск 154 мм', 'Крепление на потолке', ceilHead()],
  ['leyka-na-shtange', 'Лейка на штанге', 'Штанга 700, лейка Ø110 мм', 'Середина штанги на стене', rail()],
  ['trap-lineynyy', 'Линейный трап', '700 × 70 мм', 'Середина решётки, уровень пола', linear()],
  ['trap-tochechnyy', 'Точечный трап', '120 × 120 мм', 'Середина решётки, уровень пола', point()],
  ['poddon', 'Поддон', '900 × 900 × 35 мм', 'Середина задней стороны, уровень пола', tray()],
  ['polka', 'Полка прямая', '300 × 120 мм, бортик 34 мм', 'Середина полки на стене', shelf()],
  ['polka-uglovaya', 'Полка угловая', '220 × 220 мм, бортик 34 мм', 'Угол стен', cornerShelf()],
  ['kryuchok', 'Крючок', 'Основание Ø48, вылет 54 мм', 'Середина основания на стене', hook()],
  ['polotentsederzhatel', 'Полотенцедержатель', 'Между креплениями 600, вылет 83 мм', 'Середина на стене', towel()],
  ...FURNITURE,
];
