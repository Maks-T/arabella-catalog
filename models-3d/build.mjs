// Модели деталей из каталога: node build.mjs <папка с SVG-чертежами> <куда писать>
// Геометрия в мм по чертежам PDF, в файл уходит в метрах. Ось Y вверх, стекло 8 мм в плоскости Z = 0.
import { mkdir, writeFile } from 'node:fs/promises';
import { Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsTransmission } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, weld } from '@gltf-transform/functions';
import Module from 'manifold-3d';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { contours } from './svg.mjs';

const [svgDir, outDir] = process.argv.slice(2);
await mkdir(`${outDir}/glb`, { recursive: true });
await mkdir(`${outDir}/view`, { recursive: true });
globalThis.FileReader ??= class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
};
const wasm = await Module();
wasm.setup();
const { Manifold, CrossSection } = wasm;
await MeshoptEncoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN))
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsTransmission])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const G = 4; // половина стекла 8 мм
const mat = (name, color, metalness, roughness, extra = {}) =>
  Object.assign(new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra }), { name });
const M = {
  metal: mat('metal', '#cfd3d6', 1, 0.3),
  face: mat('metal_face', '#e4e6e8', 1, 0.2),
  rubber: mat('rubber', '#202224', 0, 0.85),
  plastic: mat('plastic', '#18191b', 0, 0.45),
  pvc: mat('pvc', '#9fb0f5', 0, 0.25, { transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  magnet: mat('magnet', '#4b4c4e', 0.2, 0.6),
  crystal: mat('crystal', '#a9ddd0', 0, 0.02, { transparent: true, opacity: 0.45 }),
  pvcGrey: mat('pvc_grey', '#9aa0a6', 0, 0.6),
};

/* Построение */
const signed = (c) => c.reduce((a, p, i) => { const q = c[(i + 1) % c.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const poly = (pts) => new CrossSection([signed(pts) < 0 ? [...pts].reverse() : pts], 'NonZero');
const ext = (cs, h, z = 0) => Manifold.extrude(cs, h).translate([0, 0, z]);
/** Профиль вращения вокруг Z: точки [радиус, z] */
const lathe = (pts, seg = 64) => Manifold.revolve(poly(pts), seg);
const rod = (r, z0, z1, seg = 64) => lathe([[0, z0], [r, z0], [r, z1], [0, z1]], seg);
const disc = (r, z0, z1, c = 0.4, seg = 64) =>
  lathe([[0, z0], [r - c, z0], [r, z0 + c], [r, z1 - c], [r - c, z1], [0, z1]], seg);
const boxAt = (x0, y0, z0, x1, y1, z1) => Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
/** Брусок со снятыми фасками */
function box(x0, y0, z0, x1, y1, z1, c = 0.4) {
  return Manifold.hull([
    boxAt(x0 + c, y0 + c, z0, x1 - c, y1 - c, z1),
    boxAt(x0 + c, y0, z0 + c, x1 - c, y1, z1 - c),
    boxAt(x0, y0 + c, z0 + c, x1, y1 - c, z1 - c),
  ]);
}
/** Прямоугольник со своим радиусом в каждом углу: [левый низ, правый низ, правый верх, левый верх] */
function rrect(x0, y0, x1, y1, r) {
  const pts = [];
  [[x0, y0, 1, 1, 180], [x1, y0, -1, 1, 270], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, 90]].forEach(([x, y, sx, sy, a0], i) => {
    const q = r[i], n = q > 6 ? 24 : 8;
    if (!q) return pts.push([x, y]);
    for (let k = 0; k <= n; k++) {
      const a = ((a0 + (k * 90) / n) * Math.PI) / 180;
      pts.push([x + sx * q + q * Math.cos(a), y + sy * q + q * Math.sin(a)]);
    }
  });
  return pts;
}
/** Выпуклая пластина, фаска c по обеим плоскостям */
function plate(pts, z0, z1, c = 0.4) {
  const cs = poly(pts), inner = cs.offset(-c, 'Round', 2, 32);
  return Manifold.hull([ext(inner, z1 - z0, z0), ext(cs, z1 - z0 - 2 * c, z0 + c)]);
}
const hexCut = (af, z0, z1) => rod(af / Math.sqrt(3), z0, z1, 6);

/** Нормали: сглаживаются только грани с изломом меньше 14°, вес по углу у вершины */
const CREASE = Math.cos(0.25);
function geometry(m) {
  const { vertProperties: v, numProp, triVerts: t } = m.getMesh();
  const n = t.length / 3, at = (i) => new THREE.Vector3(v[i * numProp], v[i * numProp + 1], v[i * numProp + 2]);
  const faces = [], byKey = new Map(), keys = [];
  const key = (p) => `${Math.round(p.x * 1e3)},${Math.round(p.y * 1e3)},${Math.round(p.z * 1e3)}`;
  for (let f = 0; f < n; f++) {
    const p = [0, 1, 2].map((k) => at(t[f * 3 + k]));
    const nrm = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    faces.push({ p, nrm });
    p.forEach((q, k) => {
      const angle = p[(k + 1) % 3].clone().sub(q).angleTo(p[(k + 2) % 3].clone().sub(q));
      const id = key(q);
      keys.push(id);
      if (!byKey.has(id)) byKey.set(id, []);
      byKey.get(id).push({ nrm, angle });
    });
  }
  const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), sum = new THREE.Vector3();
  faces.forEach(({ p, nrm }, f) => p.forEach((q, k) => {
    sum.set(0, 0, 0);
    for (const o of byKey.get(keys[f * 3 + k])) if (o.nrm.dot(nrm) > CREASE) sum.addScaledVector(o.nrm, o.angle);
    if (sum.lengthSq() < 1e-9) sum.copy(nrm);
    sum.normalize().toArray(nor, f * 9 + k * 3);
    q.clone().divideScalar(1000).toArray(pos, f * 9 + k * 3);
  }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
const mesh = (m, material) => new THREE.Mesh(geometry(m), material);
function group(name, ...c) { const g = new THREE.Group(); g.name = name; c.forEach((x) => g.add(x)); return g; }

const only = process.env.ONLY && new RegExp(process.env.ONLY);
async function save(sku, ...nodes) {
  if (only && !only.test(sku)) return;
  const scene = group(sku, ...nodes);
  // У петли в файле есть клип open: дверь из закрытого положения на 90°
  const door = nodes.find((n) => n.name === 'door');
  const turn = [0, 15, 30, 45, 60, 75, 90].map((a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (a * Math.PI) / 180));
  const animations = door ? [new THREE.AnimationClip('open', 1.2, [
    new THREE.QuaternionKeyframeTrack('door.quaternion', turn.map((_, i) => i * 0.2), turn.flatMap((q) => q.toArray()))])] : [];
  const raw = new Uint8Array(await new GLTFExporter().parseAsync(scene, { binary: true, animations }));
  const bb = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()).multiplyScalar(1000);
  const sizes = [];
  for (const [dir, last] of [['glb', meshopt({ encoder: MeshoptEncoder, quantizeNormal: 12 })], ['view', quantize({ quantizeNormal: 12 })]]) {
    const doc = await io.readBinary(raw);
    await doc.transform(weld(), dedup(), prune(), last);
    const glb = await io.writeBinary(doc);
    sizes.push(glb.byteLength);
    await writeFile(`${outDir}/${dir}/${sku}.glb`, glb);
  }
  console.log(sku, bb.toArray().map((x) => x.toFixed(1)).join(' x '), 'mm', sizes.map((s) => `${(s / 1024).toFixed(1)} KB`).join(' / '));
}

/* Петли серии 300: одна дверная половина на всех, ось вращения в нуле, стекло двери уходит в −X.
   Места оси на чертеже нет: 10 мм от кромки стекла — середина диапазона, где корпус не задевает ответную часть */
const HL = 10, LEAF = [56, 45, 28.5];
/** Накладка петли. size: ширина, полувысота, полурасстояние между винтами; edge: край корпуса, notch: вырез под язык [край x, полувысота], sx: винты, side: +1 перед, −1 зад */
function leaf({ edge, notch, sx, side, screws, flip = false, size = LEAF }) {
  const [HW, HH, sy] = size;
  const outline = rrect(edge - HW, -HH, edge, HH, [4.5, 0, 0, 4.5]);
  const inner = rrect(edge - HW + 4.6, -HH + 4.6, edge - 4.6, HH - 4.6, [0, 0, 0, 0]);
  let b = Manifold.hull([ext(poly(outline), 3), ext(poly(inner), 5)]);
  let pad = ext(poly(rrect(edge - HW + 1, -HH + 1, edge - 1, HH - 1, [4, 0, 0, 4])), 1);
  if (notch) {
    const [x, h] = notch;
    b = b.subtract(boxAt(x, -h, -1, edge + 1, h, 9));
    pad = pad.subtract(boxAt(x - 1, -h - 1, -1, edge + 1, h + 1, 9));
  }
  const items = [];
  if (screws) for (const y of [-sy, sy]) {
    b = b.subtract(rod(5.75, 3.4, 9, 48).translate([sx, y, 0]));
    items.push(disc(5.4, 3, 4.7, 0.4, 48).subtract(hexCut(5, 3.6, 9)).translate([sx, y, 0]));
  }
  // flip: ответная половина, стекло уходит в +X
  const put = (m, z) => { const k = m.translate([0, 0, z]), f = side > 0 ? k : k.mirror([0, 0, 1]); return flip ? f.mirror([1, 0, 0]) : f; };
  const [P, B, I] = [put(pad, G), put(b, G + 1), items.map((i) => put(i, G + 1))];
  return { solids: [P, B], node: group(side > 0 ? 'front' : 'back', mesh(P, M.rubber), mesh(B, M.metal), ...I.map((i) => mesh(i, M.face))) };
}
/** Стекло двери с вырезом 41 × 62 */
const doorPane = boxAt(HL - 100, -70, -G, HL, 70, G).subtract(boxAt(HL - 41, -31, -9, HL + 1, 31, 9));
/** Дверь от −90° до 90°: пересечения корпуса и стекла с неподвижной частью быть не должно */
function sweep(sku, door, wall) {
  let worst = 0;
  for (let a = -90; a <= 90; a += 5) for (const d of door) for (const w of wall)
    worst = Math.max(worst, d.rotate([0, a, 0]).intersect(w).volume());
  console.log(`${sku}: наибольшее пересечение при повороте двери`, worst.toFixed(3), 'мм³');
}
/** Стенная пластина толщиной 4: контур в (z, y), лицевая сторона смотрит на стекло; стена при x = 20 */
const FACE = 16;
const toWall = (m) => m.rotate([0, 90, 0]).translate([FACE, 0, 0]);
const sink = (z, y) => lathe([[0, -1], [5, -1], [5, 0], [2.6, 2.4], [2.6, 5], [0, 5]], 32).translate([z, y, 0]);
function wallPlate(z0, z1, h, holes, sy = 16.5) {
  // После поворота z пластины становится −Z сцены
  let wall = plate(rrect(-z1, -h, -z0, h, [5, 5, 5, 5]), 0, 4, 0.4);
  for (const [z, y] of holes) wall = wall.subtract(sink(-z, y));
  for (const y of [-sy, sy])
    wall = wall.subtract(rod(5, 2, 5, 32).translate([0, y, 0])).add(disc(4.6, 1.5, 3.6, 0.3, 32).subtract(hexCut(5, 2.4, 5)).translate([0, y, 0]));
  return toWall(wall);
}
async function wallHinge(sku, screwSide, wall, { size = LEAF, notch = [HL - 30, 22.7], gap = 0 } = {}) {
  // gap: насколько стена ближе, чем у A-301
  wall = wall.translate([-gap, 0, 0]);
  const h = notch[1] - 0.95, block = box(FACE - 32.3, -h, -10, FACE - gap + 0.5, h, 10, 0.6);
  const halves = [1, -1].map((side) => leaf({ edge: HL, notch, sx: HL - 37, side, screws: side === screwSide, size }));
  sweep(sku, [...halves.flatMap((q) => q.solids), doorPane], [wall, block]);
  await save(sku, group('door', ...halves.map((q) => q.node)), group('wall', mesh(wall, M.metal), mesh(block, M.metal)));
}


/* A-721, крепёж стекло-стена. Стена при x = 0, кромка стекла в 5 мм от неё, накладка 45 × 45 */
{
  const Y = 22.5, z0 = G + 1, out = rrect(-45, -Y, 0, Y, [6, 0, 0, 6]);
  let body = plate(out, -z0 - 4, -z0, 0.4).add(box(-4, -Y, -z0 - 4, 0, Y, z0 - 0.3, 0.4));
  // Отверстия Ø5 под стену: ось в 7 мм от наружной стороны корпуса (подпись 3 мм от накладки 4 мм)
  for (const y of [-15, 15]) body = body.subtract(lathe([[0, -1], [2.5, -1], [2.5, 2.4], [4.4, 4.1], [4.4, 5], [0, 5]], 32).rotate([0, -90, 0]).translate([0, y, 2]));
  const pad = ext(poly(rrect(-44.4, -Y + 0.6, -4.6, Y - 0.6, [5.4, 0, 0, 5.4])), 1);
  await save('A-721',
    group('front', mesh(pad.translate([0, 0, G]), M.rubber), mesh(plate(out, z0, z0 + 4, 0.5), M.metal)),
    group('back', mesh(pad.translate([0, 0, -G - 1]), M.rubber), mesh(boxAt(-5, -Y + 0.6, -G, -4, Y - 0.6, G), M.rubber),
      mesh(body, M.metal), mesh(rod(7, -z0, z0, 40).translate([-22, 0, 0]), M.metal)));
}

/* A-725, крепёж стекло-стекло 90°. Угол внутренней детали при x = 0, z = −5. Второе стекло: x от 1 до 9, кромка при z = −6 */
{
  const Y = 22.5, T = 4, R = 8, z0 = G + 1;
  const pts = [[-45, -z0], [0, -z0], [0, -z0 - 45], [-T, -z0 - 45], [-T, -z0 - T - R]];
  for (let k = 1; k <= 8; k++) { const a = (k * Math.PI) / 16; pts.push([-T - R + R * Math.cos(a), -z0 - T - R + R * Math.sin(a)]); }
  pts.push([-45, -z0 - T]);
  // Контур (x, z) -> призма вдоль Y
  let L = Manifold.extrude(poly(pts.map(([x, z]) => [x, z])), 2 * Y).rotate([90, 0, 0]).translate([0, Y, 0]);
  const round = ext(poly(rrect(-45, -Y, 60, Y, [6, 0, 0, 6])), 200, -100);
  const roundUp = ext(poly(rrect(-60, -Y, z0 + 45, Y, [0, 6, 6, 0])), 200, -100).rotate([0, 90, 0]);
  L = L.intersect(round).intersect(roundUp);
  const pad = poly(rrect(-44.4, -Y + 0.6, -0.6, Y - 0.6, [5.4, 0, 0, 5.4]));
  const out = plate(rrect(-45, -Y, 0, Y, [6, 0, 0, 6]), z0, z0 + 4, 0.5);
  const one = [[ext(pad, 1, G), M.rubber], [ext(pad, 1, -z0), M.rubber], [out, M.metal], [rod(7, -z0, z0, 40).translate([-22, 0, 0]), M.metal]];
  const two = one.map(([m, k]) => [m.mirror([0, 0, 1]).rotate([0, -90, 0]).translate([z0, 0, -z0]), k]);
  await save('A-725', group('inner', mesh(L, M.metal)),
    group('glass-1', ...one.map(([m, k]) => mesh(m, k))), group('glass-2', ...two.map(([m, k]) => mesh(m, k))));
}

/* A-914, крепление штанги Ø19 к стеклу. Верхняя кромка стекла при y = 0, штанга вдоль X на высоте 22 */
{
  const c = 0.4, P = [[0, -22], [12.5 - c, -22], [12.5, -22 + c], [12.5, 4.1]];
  for (let k = 1; k <= 8; k++) { const t = (k * Math.PI) / 16; P.push([12.5 + 2.5 * (1 - Math.cos(t)), 4.1 + 4.5 * Math.sin(t)]); }
  P.push([15, 34.7]);
  // Купол: дуга высотой 3,8 на радиусе 15
  const R = (15 ** 2 + 3.8 ** 2) / 7.6;
  for (let k = 1; k <= 12; k++) { const r = 15 * (1 - k / 12); P.push([r, 38.5 - R + Math.sqrt(R * R - r * r)]); }
  const up = (m) => m.rotate([-90, 0, 0]);
  let b = up(lathe(P, 96)).subtract(boxAt(-20, -23, -5.3, 20, 0, 5.3)).subtract(rod(9.75, -20, 20, 80).rotate([0, 90, 0]).translate([0, 22, 0]));
  b = b.subtract(up(rod(2.55, 25, 40, 32))).subtract(rod(5, 4, 14, 40).translate([0, -12, 0]));
  const set = (r, af, z0, z1) => disc(r, z0, z1, 0.3, 40).subtract(hexCut(af, z1 - 3, z1 + 1));
  await save('A-914', mesh(b, M.metal), mesh(up(set(2.5, 2.5, 32, 37.2)), M.face),
    mesh(set(4.95, 5, 5.1, 11.4).translate([0, -12, 0]), M.face), mesh(rod(4, G, 5.2, 32).translate([0, -12, 0]), M.plastic));
}

/* A-907, упор штанги Ø19 в стену. Стена при x = 0, штанга уходит в −X */
{
  const RB = 13.45, P = [[0, 0], [17.2, 0], [17.5, 0.3], [17.5, 2]];
  for (let k = 1; k <= 12; k++) { const t = (k * Math.PI) / 24; P.push([17.5 - 4.05 * Math.sin(t), 2 + 5.7 * (1 - Math.cos(t))]); }
  for (let k = 0; k <= 6; k++) { const t = (k * Math.PI) / 12; P.push([RB - 2 + 2 * Math.cos(t), 38 + 2 * Math.sin(t)]); }
  P.push([0, 40]);
  const off = (m) => m.rotate([0, -90, 0]);
  let b = lathe(P, 96).subtract(rod(9.6, 6.2, 41, 80)).subtract(rod(11.4, 1.2, 10, 80)).subtract(rod(11.4, -1, 1.3, 80));
  const insert = lathe([[2.5, 1.2], [11.4, 1.2], [11.4, 6.2], [5, 6.2], [5, 5.2], [2.5, 2.7]], 64);
  const parts = [];
  for (const a of [45, 135]) {
    const at = (m) => m.rotate([0, 90, 0]).rotate([0, 0, a]).translate([0, 0, 29.5]);
    b = b.subtract(at(rod(1.6, 8, 16, 32)));
    parts.push(mesh(off(at(disc(1.55, 9.7, 12.8, 0.2, 32).subtract(hexCut(1.5, 11.5, 15)))), M.face));
  }
  await save('A-907', mesh(off(b), M.metal), mesh(off(insert), M.metal), ...parts);
}

/* Крепления прямоугольной и квадратной штанги */
/** Винт без головки в стенке: at ставит деталь (ось Z наружу, поверхность z = 0) на место */
function grub(body, r, depth, at) {
  const screw = disc(r - 0.05, -depth, -0.4, 0.2, 32).subtract(hexCut(r, -depth * 0.6, 1));
  return [body.subtract(at(rod(r, -depth - 0.5, 1, 32))), at(screw)];
}
const drill = (body, list) => {
  const screws = [];
  for (const [r, depth, at] of list) { const [b, k] = grub(body, r, depth, at); body = b; screws.push(mesh(k, M.face)); }
  return [body, screws];
};
const onTop = (x, y, z) => (m) => m.rotate([-90, 0, 0]).translate([x, y, z]);
const onFront = (x, y, z) => (m) => m.translate([x, y, z]);

/* A-921S: штанга 19 × 19 в стену. Стена при x = 0, штанга уходит в −X */
{
  let b = box(-40, -14, -14, 0, 14, 14, 0.5).subtract(boxAt(-41, -9.75, -9.75, -6, 9.75, 9.75)).subtract(rod(9.2, -7, 1, 48).rotate([0, 90, 0]));
  const [body, screws] = drill(b, [-31, -20].map((x) => [2.5, 4, onTop(x, 14, 0)]));
  const slot = boxAt(-2.6, -5, -1, 2.6, 5, 5).add(rod(2.6, -1, 5, 32).translate([0, 5, 0])).add(rod(2.6, -1, 5, 32).translate([0, -5, 0]));
  const washer = rod(9.1, 0, 3, 48).subtract(slot).rotate([0, -90, 0]).translate([-1, 0, 0]);
  await save('A-921S', mesh(body, M.metal), mesh(washer, M.metal), ...screws);
}

/** Держатель сквозной штанги на верхней кромке стекла: кромка при y = 0, штанга вдоль X */
async function saddle(sku, body, list, pinY, cheek, slot) {
  const [b, screws] = drill(body, [...list, [4, cheek - 0.5, onFront(0, pinY, slot + cheek)]]);
  await save(sku, mesh(b, M.metal), ...screws, mesh(rod(3.4, G, slot + 1, 32).translate([0, pinY, 0]), M.plastic));
}
/* A-914S: голова 28 × 28 × 28, ножка 19,5, паз 11,5 */
await saddle('A-914S',
  box(-14, 6, -14, 14, 34, 14, 0.5).add(boxAt(-9.75, -21, -9.75, 9.75, 7, 9.75))
    .subtract(boxAt(-15, 10.25, -9.75, 15, 29.75, 9.75)).subtract(boxAt(-15, -22, -5.75, 15, 0, 5.75)),
  [[2.5, 3.8, onTop(0, 34, 0)]], -12, 4, 5.75);
/* A-B-ST-4209: корпус 17 × 20,8 × 65,5 под штангу 30 × 10 */
await saddle('A-B-ST-4209',
  box(-8.5, -20, -10.4, 8.5, 45.5, 10.4, 0.4).subtract(boxAt(-9, 10.1, -5.35, 9, 41.6, 5.35)).subtract(boxAt(-9, -21, -5.35, 9, 0, 5.35)),
  [[2.5, 3.6, onTop(0, 45.5, 0)]], -14, 5.05, 5.35);

/** Крепление торца штанги к плоскости стекла: гильза спереди, накладка сзади, штанга уходит в +Z */
async function faceMount(sku, [w, h, L], [iw, ih, floor], back, bolt, list) {
  const z = G + 1;
  const [b, screws] = drill(box(-w / 2, -h / 2, z, w / 2, h / 2, z + L, 0.4).subtract(boxAt(-iw / 2, -ih / 2, z + floor, iw / 2, ih / 2, z + L + 1)), list);
  const pad = ext(poly(rrect(-w / 2 + 0.6, -h / 2 + 0.6, w / 2 - 0.6, h / 2 - 0.6, [0, 0, 0, 0])), 1);
  await save(sku,
    group('front', mesh(pad.translate([0, 0, G]), M.rubber), mesh(b, M.metal), ...screws),
    group('back', mesh(pad.translate([0, 0, -z]), M.rubber), mesh(box(-w / 2, -h / 2, -z - back, w / 2, h / 2, -z, 0.4), M.metal), mesh(rod(bolt, -z, z, 40), M.metal)));
}
await faceMount('A-B-ST-4203', [17, 38.5, 31], [11.5, 30.5, 8], 10, 6.5, []);
await faceMount('A-866-7S', [25, 25, 49], [19, 19, 7], 8, 5.5, [[2, 2.6, onTop(0, 12.5, G + 1 + 29.5)], [2, 2.6, onTop(0, 12.5, G + 1 + 42)]]);

/** Угловой соединитель штанги 30 × 10: контур в плане, высота 38, канал 10,7 × 30,8 */
async function corner(sku, outer, inner, screws) {
  const up = (pts, h) => Manifold.extrude(poly(pts), h).rotate([90, 0, 0]).translate([0, h / 2, 0]);
  const [b, k] = drill(up(outer, 38).subtract(up(inner, 30.8)), screws.map(([x, z]) => [2.5, 3.4, onTop(x, 19, z)]));
  await save(sku, mesh(b, M.metal), ...k);
}
/* A-B-ST-4204, 90°: внешний угол при x = 0, z = 0 */
{
  const t = 3.15;
  await corner('A-B-ST-4204', [[0, 0], [-51, 0], [-51, -17], [-17, -17], [-17, -51], [0, -51]],
    [[-t, -t], [-52, -t], [-52, -17 + t], [-17 + t, -17 + t], [-17 + t, -52], [-t, -52]], [[-38, -8.5], [-8.5, -38]]);
}
/* A-B-ST-4205, 135°: внешняя грань плеча 33 мм (по масштабу чертежа), первая труба вдоль X */
{
  const a = Math.PI / 4, tan = Math.tan(Math.PI / 8), L = 33;
  // Грань на глубине d от внешней: точка сгиба и конец плеча, вылет e
  const line = (d, e) => [[-L - e, -d], [-d * tan, -d], [(L + e) * Math.cos(a) - d * Math.sin(a), -(L + e) * Math.sin(a) - d * Math.cos(a)]];
  const band = (d0, d1, e) => [...line(d0, e), ...line(d1, e).reverse()];
  const mid = [L * 0.62 * Math.cos(a) - 8.5 * Math.sin(a), -L * 0.62 * Math.sin(a) - 8.5 * Math.cos(a)];
  await corner('A-B-ST-4205', band(0, 17, 0), band(3.15, 13.85, 1), [[-L * 0.62, -8.5], mid]);
}

/* Шарнирные соединители труб: ось Y в нуле, узел door поворачивается, как у петли */
{
  // A-915S: две половины 25 × 25, общая длина 72
  const lug = Manifold.hull([rod(12.5, -12.4, -0.1, 64).rotate([-90, 0, 0]), boxAt(-15, -12.4, -12.5, -14, -0.1, 12.5)]);
  const shell = box(-36, -12.5, -12.5, -14, 12.5, 12.5, 0.4).add(lug).subtract(boxAt(-37, -10, -10, -17, 10, 10));
  const over = (m) => m.rotate([0, 0, 180]);
  const screws = [-5.2, 5.2].map((z) => [2, 2.4, onTop(-30, 12.5, z)]);
  const [a, ka] = drill(shell, screws);
  // У второй половины проушина сверху, в ней винт шарнира
  const [b0, kb] = drill(over(shell), screws.map(([r, d], i) => [r, d, onTop(30, 12.5, i ? 5.2 : -5.2)]));
  const b = b0.subtract(rod(6.2, 9.5, 13, 48).rotate([-90, 0, 0]));
  const pin = disc(6, 9.3, 12.2, 0.4, 48).subtract(hexCut(5, 10, 13)).rotate([-90, 0, 0]);
  sweep('A-915S', [a], [b]);
  await save('A-915S', group('door', mesh(a, M.metal), ...ka), group('wall', mesh(b, M.metal), mesh(pin, M.face), ...kb));
}
{
  // A-915: гильзы Ø30 под трубу 19, шар разрезан поперёк оси
  const cup = [[0, 9], [8.7, 9], [8.7, 12]];
  for (let k = 1; k <= 8; k++) { const t = (k * Math.PI) / 16; cup.push([8.7 + 5.9 * Math.sin(t), 12 + 5 * (1 - Math.cos(t))]); }
  cup.push([15, 17.6], [15, 48.6], [14.6, 49], [0, 49]);
  const ball = Manifold.sphere(13.5, 72), low = ball.intersect(boxAt(-20, -20, -20, 20, -0.1, 20)), hole = Manifold.sphere(13.8, 72).intersect(boxAt(-20, -0.1, -20, 20, 20, 20));
  const shell = lathe(cup, 80).subtract(rod(9.75, 21.5, 50, 64)).rotate([0, -90, 0]).subtract(hole).add(low);
  const [a, ka] = drill(shell, [[2.2, 4, (m) => m.translate([-44, 0, 15])]]);
  const [b0, kb] = drill(shell.rotate([0, 0, 180]), [[2.2, 4, (m) => m.translate([44, 0, 15])]]);
  const b = b0.subtract(rod(5.2, 9.5, 14, 48).rotate([-90, 0, 0]));
  const pin = disc(5, 9.3, 12.2, 0.4, 48).subtract(hexCut(5, 10, 13)).rotate([-90, 0, 0]);
  sweep('A-915', [a], [b]);
  await save('A-915', group('door', mesh(a, M.metal), ...ka), group('wall', mesh(b, M.metal), mesh(pin, M.face), ...kb));
}

/* A-M-15C-8, заглушка профиля A-M-15: пластина на верхнем торце профиля, уголок уходит внутрь */
{
  const cap = plate(rrect(-19, -6.15, 0, 6.15, [1.5, 1.5, 1.5, 1.5]), 0, 2, 0.2).mirror([0, 0, 1]).rotate([90, 0, 0]);
  const side = rrect(-26, -4, 0, 4, [1.5, 0, 0, 1.5]);
  // Полка вдоль дна профиля: контур (y, z), толщина 1 по X
  const arm = ext(poly(side), 1).subtract(rod(3.2, -1, 2, 40).translate([-20.5, 0, 0]));
  const up = arm.rotate([0, 0, 90]).rotate([0, 90, 0]);
  const foot = boxAt(-13, -1, -4, -2.2, 0, 4);
  await save('A-M-15C-8', mesh(cap, M.metal), mesh(up.translate([-3.2, 0, 0]).add(foot), M.metal));
}

/* A-722, крепёж стекло-стена 90°. Стена при x = 0, отверстие в стекле в 22 мм от неё */
{
  const Y = 22.5, T = 4.5, R = 6, z0 = G + 1;
  // Уголок: контур в (x, z), вытянут по Y
  const pts = [[-45, z0], [0, z0], [0, z0 + 45], [-T, z0 + 45], [-T, z0 + T + R]];
  for (let k = 1; k <= 8; k++) { const a = (k * Math.PI) / 16; pts.push([-T - R + R * Math.cos(a), z0 + T + R - R * Math.sin(a)]); }
  pts.push([-45, z0 + T]);
  let L = Manifold.extrude(poly(pts), 45).rotate([90, 0, 0]).translate([0, Y, 0]);
  // Скруглённые углы на свободных краях
  const keepGlass = ext(poly(rrect(-45, -Y, 60, Y, [6, 0, 0, 6])), 80, 0);
  const keepWall = ext(poly(rrect(-60, -Y, z0 + 45, Y, [0, 6, 6, 0])), 80, 0).rotate([0, -90, 0]).translate([20, 0, 0]);
  L = L.intersect(keepGlass).intersect(keepWall);
  L = L.subtract(lathe([[0, -1], [2.6, -1], [2.6, 2], [5, 4.6], [5, 6], [0, 6]], 32).rotate([0, -90, 0]).translate([0, 0, z0 + 22]));
  const outline = rrect(-45, -Y, 0, Y, [6, 0, 0, 6]);
  const pad = ext(poly(rrect(-44.4, -Y + 0.6, -0.6, Y - 0.6, [5.4, 0, 0, 5.4])), 1);
  await save('A-722',
    group('front', mesh(pad.translate([0, 0, G]), M.rubber), mesh(L, M.metal)),
    group('back', mesh(pad.translate([0, 0, -G - 1]), M.rubber),
      mesh(plate(outline, -z0 - T, -z0, 0.5), M.metal),
      mesh(rod(7, -G, G, 40).translate([-22, 0, 0]), M.metal)));
}

/* A-SK-30, кноб. Точки [x чертежа, радиус в единицах чертежа] */
{
  const s = 32 / 67.9, z = (x) => G + 1 + (x - 483.4) * s;
  const P = [[483.4, 0], [483.4, 19.1], [487.1, 19.1], [487.1, 15.9], [490.2, 15.9], [505.5, 24.7], [505.5, 23.6], [508.1, 23.6],
    [508.1, 25.9], [513.4, 28.1], [518.7, 29.9], [518.7, 28.2], [521.2, 28.2], [521.2, 30.7], [526.5, 31.9], [531.9, 32.9],
    [531.9, 30.8], [534.4, 30.8], [534.4, 33.2], [542.9, 33.95]];
  // Выпуклый торец: дуга до x = 547.2 на оси
  for (let k = 1; k <= 10; k++) { const t = k / 10; P.push([542.9 + 4.3 * (1 - (1 - t) ** 2), 33.95 * (1 - t)]); }
  const body = lathe(P.map(([x, r]) => [r * s, z(x)]), 72);
  const pad = rod(8.6, G, G + 1, 48);
  const side = (k) => (m) => (k > 0 ? m : m.mirror([0, 0, 1]));
  const f = side(1), b = side(-1);
  await save('A-SK-30',
    group('front', mesh(f(pad), M.rubber), mesh(f(body), M.metal)),
    group('back', mesh(b(pad), M.rubber), mesh(b(body), M.metal), mesh(rod(3, -G - 1, G + 1, 32), M.metal)));
}

/* A-902, тройник для трубы 19 мм. Труба вдоль X, отвод вверх */
{
  const round = (r, a, b) => {
    const p = [[0, a]], c = 1;
    for (let k = 0; k <= 5; k++) { const t = (k * Math.PI) / 10; p.push([r - c + c * Math.sin(t), a + c - c * Math.cos(t)]); }
    for (let k = 0; k <= 5; k++) { const t = (k * Math.PI) / 10; p.push([r - c + c * Math.cos(t), b - c + c * Math.sin(t)]); }
    p.push([0, b]);
    return lathe(p, 80);
  };
  const alongX = (m) => m.rotate([0, 90, 0]), alongY = (m) => m.rotate([-90, 0, 0]);
  let t = alongX(round(15, -25, 25)).add(alongY(lathe([[0, 0], [15, 0], [15, 34], [14.7, 34.7], [14, 35], [0, 35]], 80)));
  t = t.subtract(alongX(rod(9.6, -26, 26, 80))).subtract(alongY(rod(9.6, 15, 36, 80)));
  for (const x of [-17, 17]) t = t.subtract(alongY(rod(2.2, -16, -5, 24)).translate([x, 0, 0]));
  t = t.subtract(rod(2.2, 5, 16, 24).translate([0, 27, 0]));
  await save('A-902', mesh(t, M.metal));
}

/* Детали набора A-B-S-2, каждая функция возвращает группу. Ось круглых деталей вдоль Z */
const roller = () => {
  const s = 39 / 55.2, z = (x) => G + (523 - x) * s;
  const b = (x) => -G - (x - 531.5) * s;
  const front = group('front',
    mesh(disc(27.6 * s, z(491.2), z(488.8), 0.4, 72), M.metal),
    mesh(lathe([[0, z(514.8) + 0.2], [27.2 * s, z(512.4)], [27.6 * s, z(511.7)], [27.6 * s, z(509.1)], [23.3 * s, z(509.1)],
      [23.3 * s, z(494.4)], [27.6 * s, z(494.4)], [27.6 * s, z(491.9)], [27 * s, z(491.2)], [0, z(491.2)]], 72), M.plastic),
    mesh(lathe([[0, z(523)], [16.25 * s, z(523)], [16.25 * s, z(516.5)], [21.8 * s, z(514.8)], [27 * s, z(514.8)],
      [27.6 * s, z(514.2)], [27.6 * s, z(512.6)], [27 * s, z(512.2)], [0, z(512.2)]], 72), M.metal));
  const cap = lathe([[0, b(542.8)], [18.25 * s, b(542.8)], [24.75 * s, b(541.4)], [24.75 * s, b(533.6)], [0, b(533.6)]], 72)
    .subtract(rod(1.6, 0, 20, 20).rotate([0, 90, 0]).translate([8, 0, b(537.5)]));
  const back = group('back', mesh(rod(21.2 * s, b(533.6), b(531.5), 48), M.rubber), mesh(cap, M.metal), mesh(rod(7.5, -G, G, 40), M.metal));
  return [front, back];
};
await save('A-B-S-002-1', ...roller());

const C = {
  'A-B-S-002-1': () => group('', ...roller()),
  'A-B-S-002-2': () => {
    const s = 28 / 39, z = (x) => (518 - x) * s;
    const g = group('');
    g.add(mesh(disc(19.5 * s, z(505), z(497.2), 0.4), M.metal), mesh(rod(18.7 * s, z(507.1), z(505), 48), M.rubber),
      mesh(rod(8.5 * s, z(516.9), z(507.1), 40), M.metal), mesh(rod(13.1 * s, z(519.1), z(517), 48), M.rubber),
      mesh(disc(15.2 * s, z(526.9), z(519.1), 0.4), M.metal), mesh(rod(3.5 * s, z(533.4), z(526.9), 24), M.metal),
      mesh(disc(13.8 * s, z(540.5), z(533.4), 0.4), M.metal));
    return g;
  },
  // В наборе указан A-B-S-003-3, его чертежа в PDF нет: взята геометрия A-B-S-002-3
  'A-B-S-003-3': () => {
    const s = 24 / 34, z = (x) => (513 - x) * s;
    const head = [[0, z(515.4)], [17 * s, z(515.4)], [17 * s, z(512.6)], [13.45 * s, z(505.5)], [13.45 * s, z(492.7)]];
    for (let k = 1; k <= 8; k++) { const t = k / 8; head.push([13.45 * s * (1 - t), z(492.7) + 3.4 * s * (1 - (1 - t) ** 2)]); }
    const ring = []; for (let k = 0; k < 20; k++) { const a = (k * Math.PI) / 10; ring.push([13.3 * s + 1.77 * Math.cos(a), z(498.05) + 1.77 * Math.sin(a)]); }
    const cap = lathe([[0, z(537.3)], [13.1 * s, z(537.3)], [17 * s, z(534.5)], [17 * s, z(529.5)], [0, z(529.5)]], 64);
    // Головка эксцентрична: её ось на чертеже смещена на 1,5 мм
    const off = [0, 1.5, 0];
    return group('', mesh(lathe(head).translate(off), M.metal), mesh(lathe(ring).translate(off), M.rubber),
      mesh(rod(13.4 * s, z(517.5), z(515.4), 48).translate(off), M.rubber), mesh(rod(7.1 * s, z(527.4), z(517.5), 40), M.metal),
      mesh(rod(13.4 * s, z(529.5), z(527.4), 48), M.rubber), mesh(cap, M.metal));
  },
  'A-B-ST-4206': () => {
    const b = box(-8.5, -19.5, 0, 8.5, 19.5, 31, 0.3).subtract(boxAt(-5.5, -15.5, -1, 5.5, 15.5, 32));
    const insert = boxAt(-5, -15, 0, 5, 15, 8).subtract(rod(3, -1, 9, 32));
    return group('', mesh(b, M.metal), mesh(insert, M.metal));
  },
  'A-B-LS-217': () => {
    const b = box(-8, -28.5, 0, 8, 28.5, 21, 0.3).subtract(boxAt(-5.25, -23.7, -1, 5.25, 7.2, 22));
    const p = [[0, 20.5], [5, 20.5], [5, 27]];
    for (let k = 1; k <= 6; k++) { const t = k / 6; p.push([5 * (1 - t), 27 + 1.8 * (1 - (1 - t) ** 2)]); }
    return group('', mesh(b, M.metal), mesh(lathe(p, 40).translate([0, 22.5, 0]), M.rubber));
  },
  'A-B-LS-220': () => {
    // План 50 x 31 с дугами, на краях 19,4; паз 14 на глубину 19 из 23
    const arc = (sg) => Array.from({ length: 17 }, (_, i) => { const x = -25 + (i * 50) / 16; return [x * sg, sg * (15.5 - 5.8 * (x / 25) ** 2)]; });
    const body = ext(poly([...arc(-1), ...arc(1).map(([x, y]) => [x, y])]), 23).subtract(boxAt(-26, -7, 4, 26, 7, 24));
    const pads = boxAt(-24.8, -7, 4, 24.8, -5.2, 22.8).add(boxAt(-24.8, 5.2, 4, 24.8, 7, 22.8));
    return group('', mesh(body, M.metal), mesh(pads, M.plastic));
  },
  'A-SF-04S': () => {
    const s = 58 / 65.5, z = (x) => (x - 527.9) * s;
    const half = [[22.4, 0], [22.4, z(534.8)], [29, z(534.8)], [29, z(537)], [23, z(544.4)], [19.3, z(544.4)], [19.3, 1], [0, 1], [0, 0]];
    const h = lathe(half, 96), w = lathe([[22.4, z(532.3)], [27.5, z(532.3)], [27.5, z(534.8)], [22.4, z(534.8)]], 72);
    return group('', mesh(h, M.metal), mesh(h.mirror([0, 0, 1]), M.metal), mesh(w, M.pvcGrey), mesh(w.mirror([0, 0, 1]), M.pvcGrey));
  },
};
{
  const place = [
    ['A-B-LS-220', -118, 52], ['A-B-ST-4206', -142, 0], ['A-B-ST-4206', -116, 0],
    ['A-B-LS-217', -78, 30], ['A-B-LS-217', -52, 30], ['A-B-S-003-3', -78, -26], ['A-B-S-003-3', -44, -26],
    ['A-B-S-002-2', -6, -26], ['A-B-S-002-2', 32, -26], ['A-SF-04S', 13, 30], ['A-B-S-002-1', 76, 30], ['A-B-S-002-1', 76, -20],
  ];
  const seen = {};
  await save('A-B-S-2', ...place.map(([sku, x, y]) => {
    const g = C[sku]();
    g.name = `${sku}__${(seen[sku] = (seen[sku] ?? 0) + 1)}`;
    // Все детали лежат на одной плоскости
    const min = new THREE.Box3().setFromObject(g).min.z;
    g.position.set((x + 30) / 1000, (y - 10) / 1000, -min);
    return g;
  }));
}

/* Детали набора отдельными файлами. Геометрия «A-B-S-003-3» снята с чертежа A-B-S-002-3 */
for (const [sku, from = sku] of [['A-B-S-002-2'], ['A-B-S-002-3', 'A-B-S-003-3'], ['A-B-ST-4206'], ['A-B-LS-217'], ['A-B-LS-220'], ['A-SF-04S']]) {
  const parts = [...C[from]().children];
  if (sku !== 'A-B-LS-220') { await save(sku, ...parts); continue; }
  // Направляющая стоит на полу, пазом вверх
  const up = group('guide', ...parts);
  up.rotation.x = -Math.PI / 2;
  await save(sku, up);
}

/* Погонные детали: отрезок 100 мм вдоль Y, длину задаёт scale.y */
const LEN = 100;
const profiles = {};
const r3 = (c) => c.map((p) => p.map((v) => Math.round(v * 1000) / 1000));
const along = (cs) => Manifold.extrude(cs, LEN).rotate([90, 0, 0]).translate([0, LEN / 2, 0]);
const area = (c) => Math.abs(signed(c));

/* A-S-100: контуры алюминия и вкладыша прямо из чертежа. Стена при x = 0 */
{
  const s = 22 / 48.768;
  const all = contours(`${svgDir}/A-S-100-p118.svg`).flat().filter((c) => c.length > 200);
  const h = (c) => Math.max(...c.map((p) => p[1]));
  all.sort((a, b) => h(b) - h(a));
  const map = (c) => c.map(([x, y]) => [-(170.234 - y) * s, (x - 490.26) * s]);
  const [alu, pvc] = [all[0], all[1]].map(map);
  profiles['A-S-100'] = { lengths: [2200, 2500], parts: [{ material: 'metal', outline: r3(alu) }, { material: 'pvc_grey', outline: r3(pvc) }] };
  await save('A-S-100', mesh(along(poly(alu)), M.metal), mesh(along(poly(pvc)), M.pvcGrey));
}

/* A-PS-1: контур из чертежа, полки сдвинуты под стекло 8 мм. Кромка стекла при x = 0 */
{
  const s = 10 / 15.7, mid = 183.05, shift = 1.6;
  const map = ([x, y]) => { const v = -(y - mid) * s; return [(x - 150) * s, Math.sign(v) * shift - v]; };
  const all = contours(`${svgDir}/A-PS-1-p148.svg`).flat().sort((a, b) => area(b) - area(a));
  const main = all.find((c) => c.length > 60 && Math.max(...c.map((p) => p[0])) > 166 && Math.min(...c.map((p) => p[0])) > 130);
  const lip = [[159.0, 173.3], [159.6, 174.4], [160.6, 175.5], [162, 176], [163.7, 175.9], [167.6, 174.9], [167.9, 174.4], [167.4, 174.2], [163.5, 175.2], [162.2, 175.3], [161.1, 174.9], [160.3, 174], [160, 173.3]];
  const fin = [[135.3, 173.2], [136.6, 174.1], [137.4, 174.1], [137.6, 173.9], [137.5, 173.7], [136.9, 173.2]];
  const fin2 = fin.map(([x, y]) => [x, 2 * mid - y]);
  const solid = [lip, fin, fin2].reduce((m, c) => m.add(poly(c.map(map))), poly(main.map(map)));
  profiles['A-PS-1'] = { lengths: [2200, 2500], parts: solid.toPolygons().map((c) => ({ material: 'pvc', outline: r3(c) })) };
  await save('A-PS-1', mesh(along(solid), M.pvc));
}
/* Общее для уплотнителей с тонкими лепестками. Лепесток на чертеже — две линии: берём середину и толщину t */
const len2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ribbon = (pts, t) => CrossSection.union(pts.slice(1).map((p, i) => CrossSection.hull([pts[i], p].map((q) => CrossSection.circle(t / 2, 12).translate(q)))));
const middle = (a, b) => {
  const c = len2(a[0], b[0]) + len2(a.at(-1), b.at(-1)) > len2(a[0], b.at(-1)) + len2(a.at(-1), b[0]) ? [...b].reverse() : b;
  return a.map((p, i) => { const q = c[Math.round((i * (c.length - 1)) / (a.length - 1))]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
};
/** Разрез -> части профиля: внешний контур и отверстия */
const sections = (cs, material) => cs.decompose().filter((c) => c.area() > 0.05).map((c) => {
  const [outline, ...holes] = c.toPolygons().sort((a, b) => area(b) - area(a));
  return { material, outline: r3(outline), ...(holes.length && { holes: holes.map(r3) }) };
});
async function seal(sku, lengths, layers) {
  profiles[sku] = { lengths, parts: layers.flatMap(([cs, , name]) => sections(cs, name)) };
  await save(sku, ...layers.map(([cs, m]) => mesh(along(cs), m)));
}
const biggest = (subs) => [...subs].sort((a, b) => area(b) - area(a))[0];
const SEAL = [2200, 2500, 3000];

/* A-PS-11: П-образный профиль и трубка 8 мм под стеклом. Кромка стекла при x = 0 */
{
  const s = 8 / 16.8, map = ([x, y]) => [(y - 557.4) * s, (x - 520.25) * s];
  const c = contours(`${svgDir}/A-PS-11-p148.svg`, 8, 1);
  const tube = [[508.7, 558.5], ...c[11][0], [531.8, 558.5]], inside = [[509.8, 558.5], ...c[12][0], [530.7, 558.5]];
  const ring = [...tube, ...inside.reverse()];
  const cs = CrossSection.union([poly(biggest(c[23]).map(map)), poly(ring.map(map)), ...[[19, 20], [21, 22]].map(([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.4))]);
  await seal('A-PS-11', SEAL, [[cs, M.pvc, 'pvc']]);
}

/* A-PS-8M: пара с магнитами, 24 мм между стёклами 8 мм. Кромка левого стекла при x = 0, правого при x = 24 */
{
  const s = 24 / 44.9, map = ([x, y]) => [(x - 195.4) * s, (y - 163.65) * s];
  const c = contours(`${svgDir}/A-PS-8M-p150.svg`, 8, 1), t = 0.95 * s;
  const rib = ([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), t);
  const line = (...p) => ribbon(p.map(map), t);
  const magnets = c[1].filter((q) => q.length > 3).map((q) => poly(q.map(map)));
  const magnet = CrossSection.union(magnets);
  const box1 = poly([[212.8, 158.6], [207.9, 163.4], [218.2, 173.7], [223.1, 168.9]].map(map)).subtract(magnet);
  const box2 = poly([[217.4, 153.9], [212.9, 158.4], [223.2, 168.7], [227.7, 164.2]].map(map)).subtract(magnet);
  const left = CrossSection.union([poly(biggest(c[56]).map(map)), box1, ...[[5, 8], [6, 7], [11, 12], [18, 19]].map(rib), line([221.6, 169.7], [222.4, 169.4])]);
  const right = CrossSection.union([poly(biggest(c[54]).map(map)), box2, ...[[24, 27], [25, 26], [30, 31], [37, 38]].map(rib), line([213.6, 157.9], [214.2, 157.4])]);
  await seal('A-PS-8M', SEAL, [[left, M.pvc, 'pvc'], [right, M.pvc, 'pvc'], [magnet, M.magnet, 'magnet']]);
}

/* A-PS-42M: пара с магнитами на 90–180°, показана как на чертеже. По X масштаб от размера 25, по Y от стекла 8 мм.
   Левое стекло повёрнуто в плоскость Z = 0, его кромка при x = 0 */
{
  const c = contours(`${svgDir}/A-PS-42M-p150.svg`, 8, 1), kx = 25 / 33.5;
  const top = [[156.2, 699.9], [194.5, 692.5]], low = [196.3, 701.5];
  // Толщина левого стекла при масштабе ky по вертикали
  const frame = (ky) => { const [a, b, q] = [...top, low].map(([x, y]) => [x * kx, y * ky]); const l = len2(a, b), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { u, h: (q[0] - b[0]) * -u[1] + (q[1] - b[1]) * u[0] }; };
  let ky = 0.8; for (let i = 0; i < 30; i++) ky *= 8 / frame(ky).h;
  const { u } = frame(ky), o = [197.5 * kx, 696.6 * ky];
  const map = ([x, y]) => { const d = [x * kx - o[0], y * ky - o[1]]; return [d[0] * u[0] + d[1] * u[1], -d[0] * u[1] + d[1] * u[0]]; };
  const rib = ([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.55);
  const magnet = CrossSection.union([17, 47].map((i) => poly(biggest(c[i]).map(map))));
  const box1 = poly([[209.9, 685], [216.4, 684.9], [216.65, 698.3], [210.1, 698.4]].map(map)).subtract(magnet);
  const box2 = poly([[216.5, 684.9], [223, 684.7], [223.2, 698.2], [216.75, 698.3]].map(map)).subtract(magnet);
  const left = CrossSection.union([poly(biggest(c[72]).map(map)), box1, ...[[19, 20], [7, 13], [8, 14], [9, 15], [6, 12], [5, 11]].map(rib)]);
  const right = CrossSection.union([poly(biggest(c[79]).map(map)), box2, ...[[49, 50], [37, 43], [38, 44], [39, 45], [36, 42], [35, 41]].map(rib)]);
  console.log('A-PS-42M, правое стекло:', JSON.stringify([[236.4, 693], [235.5, 698], [238.8, 691.4], [237.2, 700.4], [275.6, 707.4]].map(map).map((p) => p.map((v) => +v.toFixed(2)))));
  await seal('A-PS-42M', SEAL, [[left, M.pvc, 'pvc'], [right, M.pvc, 'pvc'], [magnet, M.magnet, 'magnet']]);
}

/* A-798: труба 19 × 1,0 */
await seal('A-798', [1100, 2000, 3000], [[CrossSection.circle(9.5, 72).subtract(CrossSection.circle(8.5, 72)), M.metal, 'metal']]);

/* Штанги: 30 × 10 со стенкой 2 и 19 × 19 со стенкой 1,5, толщина из описания в каталоге */
const tube = (w, h, t, r) => poly(rrect(-w / 2, -h / 2, w / 2, h / 2, [r, r, r, r])).subtract(poly(rrect(-w / 2 + t, -h / 2 + t, w / 2 - t, h / 2 - t, Array(4).fill(Math.max(0.3, r - t)))));
await seal('A-B-ST-4200-1', [2200, 3000], [[tube(10, 30, 2, 0.4), M.metal, 'metal']]);
await seal('A-S-19x19', [2000, 2200, 3000], [[tube(19, 19, 1.5, 1), M.metal, 'metal']]);

/* A-M-15 под стекло 8 мм: дно у стены при x = 0, полки со скруглёнными краями */
{
  const cs = poly(rrect(-19, -6, 0, 6, [0, 0.3, 0.3, 0])).subtract(poly(rrect(-20, -4.25, -2, 4.25, [0, 0, 0, 0])))
    .subtract(poly(rrect(-20, -7, -18.125, 7, [0, 0, 0, 0]))).add(CrossSection.circle(0.875, 32).translate([-18.125, 5.125])).add(CrossSection.circle(0.875, 32).translate([-18.125, -5.125]));
  await seal('A-M-15', [2200, 3000], [[cs, M.metal, 'metal']]);
}
/* A-M-15-90: контур из чертежа. Кромка первого стекла при x = 0, второе уходит в +Z */
{
  const s = 19 / 53.5, raw = contours(`${svgDir}/A-M-15-90-p133.svg`, 8, 1)[2][0];
  // Линия на чертеже начата и закончена внахлёст: берём один оборот
  const from = raw.findIndex(([, y]) => y < 380), to = raw.findIndex(([x, y], i) => i > from + 20 && x < 466.7 && y > 420);
  await seal('A-M-15-90', [2200], [[poly(raw.slice(from, to + 1).map(([x, y]) => [(y - 391.2) * s, (x - 483.9) * s])), M.metal, 'metal']]);
}
/* A-69070, порог: контур и отверстие из чертежа. Лежит на полу при z = 0 */
{
  const s = 15 / 42.4, [out, hole] = contours(`${svgDir}/A-69070-p121.svg`, 8, 1)[30].map((q) => poly(q.map(([x, y]) => [(x - 456.9) * s, (178.7 - y) * s])));
  await seal('A-69070', [2200], [[out.subtract(hole), M.metal, 'metal']]);
}
/* A-PS-13G: профиль из чертежа (стекло 10 мм) сдвинут под стекло 8 мм, язык 25 мм */
{
  const s = 25 / 35.3, mid = 136.95, shift = (13.9 * s - 8) / 2, c = contours(`${svgDir}/A-PS-13G-p149.svg`, 8, 1);
  const map = ([x, y]) => { const v = (x - mid) * s; return [(166.2 - y) * s, v - Math.sign(v) * shift]; };
  const lip = [[148.4, 164.3], [183.7, 164.3], [184.3, 164.9], [183.7, 165.5], [169.2, 166], [148.4, 166]];
  await seal('A-PS-13G', [2200, 2500], [[CrossSection.union([poly(biggest(c[11]).map(map)), poly(lip.map(map)), ...[[8, 9], [13, 14]].map(([a, b]) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.45))]), M.pvc, 'pvc']]);
}

/* Уплотнители этапа 3. Рама: кромка стекла o, наружу от стекла u, толщина стекла на чертеже g, масштаб s.
   Стекло на чертежах тоньше 8 мм, поэтому полки профиля раздвигаются на shift в каждую сторону */
const seal3 = (name, page, s, base) => {
  const c = contours(`${svgDir}/${name}-${page}.svg`, 8, 1);
  const [bo, bu] = base, local = ([x, y], [ox, oy], [ux, uy]) => [(x - ox) * ux + (y - oy) * uy, (x - ox) * -uy + (y - oy) * ux];
  const map = (p) => local(p, bo, bu).map((v) => v * s);
  /** Полка профиля и лепестки: сдвиг в рамке своего стекла, лепестки прижаты к его плоскости */
  const side = (g, [o, u] = base) => {
    const shift = (8 / s - g) / 2;
    const move = (p, clamp) => {
      const [a, b] = local(p, o, u), v = Math.sign(b) * Math.max(Math.abs(b) + shift, clamp ? 4 / s : 0);
      return map([o[0] + a * u[0] - v * u[1], o[1] + a * u[1] + v * u[0]]);
    };
    return { chan: (i) => poly(biggest(c[i]).map((p) => move(p))), lip: (...ids) => CrossSection.hull(ids.flatMap((i) => c[i][0]).map((p) => CrossSection.circle(0.02, 6).translate(move(p, true)))),
      leg: (...ids) => CrossSection.hull(ids.flatMap((i) => c[i][0]).map((p) => CrossSection.circle(0.05, 8).translate(move(p)))) };
  };
  const rib = (a, b) => ribbon(middle(c[a][0], c[b][0]).map(map), 0.5);
  const line = (...p) => ribbon(p.map(map), 0.5);
  return { c, map, side, rib, line, area: (pts) => poly(pts.map(map)) };
};
const H = Math.SQRT1_2;

/* A-PS-2: притвор 135°, язык 15 мм вдоль второго стекла */
{
  const q = seal3('A-PS-2', 'p148', 15 / 29.07, [[331.4, 199.95], [1, 0]]), a = q.side(14.3);
  await seal('A-PS-2', SEAL, [[CrossSection.union([a.chan(16), a.lip(2, 3, 7), a.lip(8, 9, 10), a.leg(4, 5)]), M.pvc, 'pvc']]);
  console.log('A-PS-2, второе стекло', q.map([344.1, 195.5]));
}
/* A-PS-3: нижний, ножка 5 мм */
{
  const q = seal3('A-PS-3', 'p148', 5 / 10.3, [[131.25, 374.1], [0, 1]]), a = q.side(13.9);
  await seal('A-PS-3', [2200, 2500], [[CrossSection.union([a.chan(19), a.lip(10, 11, 15), a.lip(16, 17, 18), q.area([[130.7, 375.6], [131.7, 375.6], [131.7, 386.2], [130.7, 386.2]])]), M.pvc, 'pvc']]);
}
/* A-PS-6: нижний, ножка 8 мм у края */
{
  const q = seal3('A-PS-6', 'p148', 8 / 20.5, [[142.35, 545.1], [0, 1]]), a = q.side(11.3);
  await seal('A-PS-6', SEAL, [[CrossSection.union([a.chan(15), a.lip(8, 9, 11), a.lip(12, 13, 14), a.leg(10)]), M.pvc, 'pvc']]);
}
/* A-PS-7: нижний, две ножки 7 мм и отбойник воды */
{
  const q = seal3('A-PS-7', 'p148', 7 / 14.9, [[329, 559.6], [0, 1]]), a = q.side(14.2);
  await seal('A-PS-7', [2200, 2500], [[CrossSection.union([a.chan(58), a.lip(11, 12, 22), a.lip(20, 21, 23), a.leg(8, 9, 10), a.leg(14, 15, 13)]), M.pvc, 'pvc']]);
}
/** Магнитная пара: у каждой половины профиль, лепестки, перемычки и короб с магнитом */
async function magnets(sku, q, [mi], halves) {
  const layers = [], mag = [];
  halves.forEach(({ g, frame, chan, lips, ribs, box: b, extra = [] }, n) => {
    const a = q.side(g, frame), m = q.area(q.c[mi[n][0]][mi[n][1]]);
    mag.push(m);
    layers.push([CrossSection.union([a.chan(chan), ...lips.map((l) => a.lip(...l)), ...ribs.map((r) => q.rib(...r)), ...extra.map((e) => q.line(...e)), q.area(b)]).subtract(m), M.pvc, 'pvc']);
  });
  await seal(sku, SEAL, [...layers, [CrossSection.union(mag), M.magnet, 'magnet']]);
}
/* A-PS-9M, 135° */
{
  const f = [[231.6, 360.8], [-H, H]], q = seal3('A-PS-9M', 'p150', 11 / 19.1, [[196.5, 374.85], [1, 0]]);
  await magnets('A-PS-9M', q, [[[62, 0], [62, 1]]], [
    { g: 14.3, chan: 63, lips: [[40, 41], [42, 43]], ribs: [[48, 51], [49, 50], [44, 35], [52, 53]], box: [[208.6, 369.5], [213.8, 367.3], [220.1, 382.6], [215, 384.7]], extra: [[[219.8, 383], [219.6, 382.2]]] },
    { g: 14.3, frame: f, chan: 61, lips: [[15, 16], [17, 18]], ribs: [[23, 26], [24, 25], [10, 19], [27, 28]], box: [[213.8, 367.3], [218.9, 365.2], [225.2, 380.4], [220.1, 382.6]], extra: [[[214, 367], [214.4, 368]], [[220.5, 382.4], [220.8, 381.6]]] }]);
  console.log('A-PS-9M, второе стекло', q.map(f[0]));
}
/* A-PS-10M, 90° */
{
  const f = [[529.8, 346.2], [0, 1]], q = seal3('A-PS-10M', 'p150', 12 / 25.4, [[504.4, 371.65], [1, 0]]);
  await magnets('A-PS-10M', q, [[[6, 0], [36, 0]]], [
    { g: 13.5, chan: 31, lips: [[14, 15, 16], [17, 18, 19]], ribs: [[32, 13], [11, 12], [20, 21], [27, 28]], box: [[517.3, 368.7], [527.6, 379], [532.3, 374.3], [522, 364]], extra: [[[532.4, 375.1], [531.8, 374.5]]] },
    { g: 13.5, frame: f, chan: 61, lips: [[44, 45, 46], [47, 48, 49]], ribs: [[62, 43], [41, 42], [50, 51], [57, 58]], box: [[526.9, 359.1], [537.2, 369.4], [532.4, 374.2], [522.1, 363.9]], extra: [] }]);
  console.log('A-PS-10M, второе стекло', q.map(f[0]));
}
/* A-PS-40M, 180°, 21 мм между стёклами */
{
  const f = [[252.8, 532.85], [-1, 0]], q = seal3('A-PS-40M', 'p150', 21 / 40.3, [[212.5, 532.85], [1, 0]]);
  await magnets('A-PS-40M', q, [[[10, 0], [10, 1]]], [
    { g: 11.5, chan: 63, lips: [[7, 8], [60, 61]], ribs: [[23, 24], [5, 6], [27, 28], [25, 26]], box: [[225.7, 525.6], [232.7, 525.6], [232.7, 540.1], [225.7, 540.1]], extra: [[[232.2, 525], [232.2, 526]], [[232.2, 540.7], [232.2, 539.8]]] },
    { g: 11.5, frame: f, chan: 64, lips: [[65, 66], [68, 69]], ribs: [[45, 46], [30, 31], [49, 50], [47, 48]], box: [[232.7, 525.6], [239.7, 525.6], [239.7, 540.1], [232.7, 540.1]], extra: [[[233.15, 525], [233.15, 526]], [[233.15, 540.7], [233.15, 539.8]]] }]);
}

/* Ручки. Стекло в плоскости Z = 0, вылет B считается от стекла, ось X вдоль ручки, отверстия при x = 0 и x = A */
const flip = (m) => m.mirror([0, 0, 1]);
const parts = (list, f) => list.map(([m, k]) => mesh(f(m), k));
/** Круглая скоба из трубы Ø2r с гибами радиуса R и парой колец у стекла */
function bow(A, B, r, R = 24) {
  const zc = G + B - r, leg = rod(r, G + 3.8, zc - R, 64);
  const elbow = Manifold.revolve(CrossSection.circle(r, 64).translate([R, 0]), 128, 90).rotate([90, 0, 0]).translate([0, 0, zc - R]);
  const bar = rod(r, R, A - R, 64).rotate([0, 90, 0]).translate([0, 0, zc]);
  const ring = [disc(r + 2.6, G + 1, G + 3.8, 0.5), rod(r + 1.8, G, G + 1, 48)];
  return [[Manifold.union([bar, leg, leg.translate([A, 0, 0]), elbow.translate([A - R, 0, 0]), elbow.mirror([1, 0, 0]).translate([R, 0, 0])]), M.metal],
    ...[0, A].flatMap((x) => [[ring[0].translate([x, 0, 0]), M.metal], [ring[1].translate([x, 0, 0]), M.rubber]])];
}
/** Заглушка на другой стороне стекла */
const cap = (x) => [[disc(12.2, G + 1, G + 11.7, 0.6).translate([x, 0, 0]), M.metal], [rod(11.3, G, G + 1, 48).translate([x, 0, 0]), M.rubber]];
const bolt = (r, x = 0) => [rod(r, -G - 2, G + 2, 32).translate([x, 0, 0]), M.metal];

/* A-DH-801: полотенцедержатель 450 и ручка 200 на общем отверстии. На фото они стоят под прямым углом */
{
  const at = (m) => m.translate([-225, -100, 0]), up = (m) => at(flip(m.rotate([0, 0, 90])));
  await save('A-DH-801', group('front', ...parts(bow(450, 63, 9.5), at), ...parts(cap(200), (m) => at(m.rotate([0, 0, 90])))),
    group('back', ...parts(bow(200, 63, 9.5), up), ...parts(cap(450), (m) => at(flip(m)))),
    group('bolts', ...parts([bolt(4), bolt(4, 450)], at), ...parts([bolt(4, 200)], (m) => at(m.rotate([0, 0, 90])))));
}
/* A-H-621: скоба 450 с кнобом Ø34 на одном конце */
{
  const at = (m) => m.translate([-225, 0, 0]), s = 19 / 4.6, z = (y) => G + 3.8 + (y - 246.2) * s;
  const knob = lathe([[0, z(246.2)], [2.3 * s, z(246.2)], [2.3 * s, z(248.9)], [2.45 * s, z(249.4)], [2.9 * s, z(249.8)], [3.8 * s, z(250.15)], [4.05 * s, z(250.45)], [4.05 * s, z(250.8)], [3.8 * s, z(251.1)], [0, z(251.1)]], 72);
  await save('A-H-621', group('front', ...parts(bow(450, 70, 9.5), at)),
    group('back', ...parts([[knob, M.metal], [disc(12.1, G + 1, G + 3.8, 0.5), M.metal], [rod(11.3, G, G + 1, 48), M.rubber], ...cap(450)], (m) => at(flip(m)))),
    group('bolts', ...parts([bolt(3), bolt(3, 450)], at)));
}
/** Квадратная скоба d × d: наружная длина A + d */
function frame(A, B, d) {
  const h = d / 2, z0 = G + 1, z1 = G + B;
  const b = box(-h, -h, z0, A + h, h, z1, 0.5).subtract(boxAt(h, -d, z0 - 1, A - h, d, z1 - d));
  return [[b, M.metal], ...[0, A].map((x) => [boxAt(x - h + 0.7, -h + 0.7, G, x + h - 0.7, h - 0.7, z0), M.rubber])];
}
/** Квадратная заглушка d × d толщиной t */
const cap4 = (x, d, t) => [[box(x - d / 2, -d / 2, G + 1, x + d / 2, d / 2, G + 1 + t, 0.4), M.metal], [boxAt(x - d / 2 + 0.7, -d / 2 + 0.7, G, x + d / 2 - 0.7, d / 2 - 0.7, G + 1), M.rubber]];
/* A-L-2850: полотенцедержатель 500 и ручка 250, труба 19 × 19 */
{
  const at = (m) => m.translate([-250, 0, 0]);
  await save('A-L-2850', group('front', ...parts([...frame(500, 62, 19), ...cap4(250, 19, 4)], at)),
    group('back', ...parts([...frame(250, 62, 19).map(([m, k]) => [m.translate([250, 0, 0]), k]), ...cap4(0, 19, 4)], (m) => at(flip(m)))),
    group('bolts', ...parts([bolt(4), bolt(4, 250), bolt(4, 500)], at)));
}
/* A-L-2855: скоба 456 с кнобом 19 × 19 × 30, снизу выемка под палец */
{
  const at = (m) => m.translate([-228, 0, 0]), z0 = G + 1, s = 30 / 4.5;
  // Дуга выемки: хорда 2,5 и глубина 0,5 в единицах чертежа
  const a = 1.25 * s, d = 0.52 * s, r = (a * a + d * d) / (2 * d), zc = z0 + 1.75 * s;
  const knob = box(446.5, -9.5, z0, 465.5, 9.5, z0 + 30, 0.4).subtract(rod(r, -20, 20, 128).rotate([90, 0, 0]).translate([465.5 - d + r, 0, zc]));
  await save('A-L-2855', group('front', ...parts(frame(456, 60, 19), at)),
    group('back', ...parts([...cap4(0, 19, 4), [knob, M.metal], cap4(456, 19, 4)[1]], (m) => at(flip(m)))), group('bolts', ...parts([bolt(4), bolt(4, 456)], at)));
}
/* A-840S: две скобы 203, труба 20 × 20, стоит вертикально */
{
  const at = (m) => m.translate([-101.5, 0, 0]).rotate([0, 0, 90]);
  // Стопорный винт в ножке, сбоку у стекла
  const [[tube20, metal], ...pads] = frame(203, 60, 20), screws = [];
  let body = tube20;
  for (const x of [0, 203]) {
    const [b, k] = grub(body, 2.2, 4, (m) => m.rotate([90, 0, 0]).translate([x, -10, G + 13]));
    body = b;
    screws.push([k, M.face]);
  }
  const half = [[body, metal], ...pads, ...screws];
  await save('A-840S', group('front', ...parts(half, at)), group('back', ...parts(half, (m) => at(flip(m)))), group('bolts', ...parts([bolt(4), bolt(4, 203)], at)));
}
/* A-824B: планки 220 × 30 × 10 на стойках 20 × 20, между отверстиями 120 */
{
  const half = [[box(-15, -110, G + 30, 15, 110, G + 40, 0.5), M.metal], ...[-60, 60].flatMap((y) => [[box(-10, y - 10, G + 1, 10, y + 10, G + 30.5, 0.4), M.metal], [boxAt(-9.3, y - 9.3, G, 9.3, y + 9.3, G + 1), M.rubber]])];
  await save('A-824B', group('front', ...parts(half, (m) => m)), group('back', ...parts(half, flip)),
    group('bolts', ...[-60, 60].map((y) => mesh(rod(6, -G - 1.5, G + 1.5, 40).translate([0, y, 0]), M.metal))));
}
/* A-SK-09: кноб 50 × 45, сфера на торце, выемка сбоку */
{
  const s = 45 / 42, z = (x) => G + 1 + (454.7 - x) * s, P = [[0, G + 1], [24.6, G + 1], [25, G + 1.4]];
  for (const [x, y] of contours(`${svgDir}/A-SK-09-p134.svg`, 8, 1)[0][0].slice(0, 8)) P.push([(315.2 - y) * (25 / 23.4), z(x)]);
  P.push([0, z(412.7)]);
  // Выемка: дуга чертежа, радиус из хорды 23,7 и глубины 7,5
  const a = 11.85 * s, d = 7.5 * s, r = (a * a + d * d) / (2 * d);
  const body = lathe(P, 96).subtract(rod(r, -40, 40, 96).rotate([90, 0, 0]).translate([25 - d + r, 0, z(439.75)]));
  const half = [[body, M.metal], [rod(21.8, G, G + 1, 64), M.rubber]];
  await save('A-SK-09', group('front', ...parts(half, (m) => m)), group('back', ...parts(half, flip)), group('bolts', ...parts([bolt(3)], (m) => m)));
}
/* A-SK-05: кноб 50 × 30, контур вращения из чертежа */
{
  const c = contours(`${svgDir}/A-SK-05-p136.svg`, 8, 1)[18][0].slice(1, 32), s = 25 / 35.1;
  const body = lathe([[0, G + 1], ...c.map(([x, y]) => [(y - 398.7) * s, G + 1 + (486.2 - x) * s]), [0, G + 1 + 42.1 * s]], 96);
  const half = [[body, M.metal], [rod(12, G, G + 1, 48), M.rubber]];
  await save('A-SK-05', group('front', ...parts(half, (m) => m)), group('back', ...parts(half, flip)), group('bolts', ...parts([bolt(4)], (m) => m)));
}

/* Каретки. Верхняя кромка стекла при y = 0, ролик над ней, ось ролика вдоль Z */
/** Планка с дугой внизу (и вверху): ось дуги cy, радиус r */
const strip = (r, cy, top, z0, z1, c = 0.4, round = false) => {
  const pts = [];
  for (let k = 0; k <= 24; k++) { const a = Math.PI + (k * Math.PI) / 24; pts.push([r * Math.cos(a), cy + r * Math.sin(a)]); }
  if (round) for (let k = 0; k <= 24; k++) { const a = (k * Math.PI) / 24; pts.push([r * Math.cos(a), top - r + r * Math.sin(a)]); } else pts.push([r, top], [-r, top]);
  return plate(pts, z0, z1, c);
};
const onAxis = (y) => (m) => m.translate([0, y, 0]);
/** Изогнутый упор над стеклом: дуга из чертежа, толщина t */
const crest = (w, y0, h, t, z0, z1) => {
  const arc = (d) => Array.from({ length: 17 }, (_, i) => { const x = -1 + i / 8; return [x * (w - (d ? 0.3 : 0)), y0 + h * (1 - x * x) - d]; });
  return ext(poly([...arc(0), ...arc(t).reverse()]), z1 - z0, z0);
};
/* A-B-S-004-1: ролик Ø43, два отверстия Ø14 в 18 и 40 мм от кромки */
{
  const s = 1.175, z = (x) => (533.4 - x) * s, Y = 55.9, up = onAxis(Y), R = 21.5, g = 17.9, W = 14.5;
  const wheel = [
    [disc(R, z(523.2), z(521.9), 0.4, 80), M.metal], [disc(R, z(538), z(536.8), 0.3, 80), M.metal],
    [lathe([[0, z(536.8)], [R - 0.2, z(536.8)], [R - 0.2, z(534.4)], [g, z(534.4)], [g, z(525.5)], [R - 0.2, z(525.5)], [R - 0.2, z(523.2)], [0, z(523.2)]], 80), M.plastic],
    [rod(7.5, z(539.7), z(538), 40), M.metal], [rod(12.7, z(539.7), z(538.9), 48), M.metal],
    [lathe([[0, z(547.3)], [10.1, z(547.3)], [12.75, z(545.7)], [12.75, z(544.4)], [0, z(544.4)]], 64), M.metal]];
  const arm = strip(W, -40, Y + 14.45, z(544.4), z(539.7), 0.4, true).add(strip(W, -40, 1, z(543), -5.4, 0.3)).add(box(-W, 1, z(543), W, 6, 10.5, 0.4));
  const holes = [-18, -40];
  let front = strip(W, -40, 0, 6, 10.6);
  for (const y of holes) front = front.subtract(rod(6.2, 8.4, 11, 48).translate([0, y, 0]));
  const screw = disc(6, 8.2, 10.3, 0.4, 48).subtract(hexCut(6, 8.9, 11));
  await save('A-B-S-004-1',
    group('roller', ...parts(wheel, up)),
    group('body', mesh(arm, M.metal), mesh(crest(12, 5.2, 4.4, 1.2, -3.4, 8.6), M.metal), mesh(strip(W - 0.5, -40, -0.5, -5.4, -4, 0.1), M.rubber)),
    group('clamp', mesh(front, M.metal), mesh(strip(W - 0.5, -40, -0.5, 4, 6, 0.1), M.rubber), ...holes.flatMap((y) => [mesh(screw.translate([0, y, 0]), M.face), mesh(rod(6.5, -5.4, 6, 40).translate([0, y, 0]), M.plastic)])));
}
/* A-B-S-005-1: ролик Ø55, одно отверстие Ø18 в 31 мм от кромки, до оси ролика 92 мм */
{
  const s = 1.18, z = (x) => (x - 500.7) * s, up = onAxis(61), W = 15;
  const face = disc(27.5, z(510), z(511.3), 0.4, 96).subtract(rod(15.4, z(510.9), 20, 72).subtract(rod(14.9, 0, 20, 72)));
  const pins = [-7, 7].map((y) => rod(1.7, z(510.3), 20, 20).translate([0, y, 0]));
  const wheel = [
    [pins.reduce((a, b) => a.subtract(b), face), M.metal],
    [lathe([[0, z(491)], [27.1, z(491)], [27.5, z(491.4)], [27.5, z(496.7)], [22.5, z(496.7)], [22.5, z(505.6)], [27.5, z(505.6)], [27.5, z(510)], [0, z(510)]], 96), M.plastic],
    [lathe([[0, z(486.7)], [14, z(486.7)], [16, z(488.4)], [16, z(491)], [0, z(491)]], 64), M.metal]];
  const button = lathe([[0, z(477.4)], [9.5, z(477.4)], [13, z(479.1)], [13, z(479.9)], [0, z(479.9)]], 64);
  const arm = strip(W, -31, 76.2, z(479.9), z(486.7), 0.4, true).add(strip(W, -31, 1.5, z(486), -5, 0.3)).add(box(-W, 1.5, z(486), W, 7.55, z(512.2), 0.4));
  const front = strip(W, -31, 0, 5, 10).subtract(rod(6.2, 8, 11, 48).translate([0, -31, 0]));
  await save('A-B-S-005-1',
    group('roller', ...parts(wheel, up)),
    group('body', mesh(arm, M.metal), mesh(crest(12.5, 6.2, 3.2, 1.2, z(496), z(506.2)), M.metal), mesh(button.translate([0, 61, 0]), M.metal), mesh(button.translate([0, -31, 0]), M.metal), mesh(strip(W - 0.5, -31, -0.5, -5, -4, 0.1), M.rubber)),
    group('clamp', mesh(front, M.metal), mesh(strip(W - 0.5, -31, -0.5, 4, 5, 0.1), M.rubber), mesh(rod(8, -5, 5, 48).translate([0, -31, 0]), M.plastic), mesh(disc(6, 7.8, 9.7, 0.4, 48).subtract(hexCut(6, 8.5, 11)).translate([0, -31, 0]), M.face)));
}
/* A-B-S-005-3: крепёж стекла к штанге, отверстие в стекле Ø28 */
{
  const s = 34 / 48.1;
  let head = lathe([[0, 5.4], [17, 5.4], [17, 6.5], [14.5, 8.4], [0, 8.4]], 72);
  for (const x of [-7, 7]) head = head.subtract(rod(1.6, 6.2, 10, 20).translate([x, 0, 0]));
  await save('A-B-S-005-3',
    group('front', mesh(rod(17, G, 5.4, 64), M.rubber), mesh(head, M.metal)),
    group('back', mesh(rod(17, -5.4, -G, 64), M.rubber), mesh(disc(17, -5.4 - 5 * s, -5.4, 0.3, 72), M.metal), mesh(rod(7, -5.4 - 17.7 * s, -5.4 - 5 * s, 48), M.metal),
      mesh(box(-12.5, -12.5, -5.4 - 24.1 * s, 12.5, 12.5, -5.4 - 17.7 * s, 0.4), M.metal), mesh(rod(13.2, -G, G, 64), M.plastic)));
}
/* A-B-LS-216: стопор на штангу 30 × 10, сверху отверстие Ø8 под пруток */
{
  const [b, k] = drill(box(-8, -41, 0, 8, 41, 19, 0.3).subtract(boxAt(-5.25, -36.2, -1, 5.25, -5.2, 20)).subtract(rod(4, -1, 20, 40).translate([0, 32.5, 0])), [[1.5, 3, onTop(0, 41, 9.5)]]);
  const p = [[0, 18], [5, 18], [5, 25]];
  for (let i = 1; i <= 6; i++) { const t = i / 6; p.push([5 * (1 - t), 25 + 1.8 * (1 - (1 - t) ** 2)]); }
  await save('A-B-LS-216', mesh(b, M.metal), mesh(lathe(p, 40).translate([0, 9.9, 0]), M.rubber), ...k);
}

/* Семейства деталей: размеры в списках, описания для каталога уходят в specs.json */
const specs = {};
const spec = (sku, view, dims, est) => { specs[sku] = { ...view, dims, est }; };
/** Вырез в стекле по чертежу: глубина d, половина высоты h; c = [от кромки, от оси, R] отверстия в углах; lip = [половина высоты, глубина] расширения у кромки; trap = [d1, h2, r] сужение; wide = половина высоты у кромки, если паз сужается к дуге c.
    Точки в координатах [от кромки, y], снизу вверх */
function cutOutline(d, h, { c, lip, trap, wide, raw } = {}) {
  if (raw) return raw;
  const up = lip ? [[0, lip[0]], [lip[1], h]] : [[0, h]];
  if (trap) {
    const [d1, h2, r] = trap; up.push([d1, h], [d - r, h2 + r * 0.24]);
    for (let i = 1; i <= 6; i++) { const t = (i * Math.PI) / 12; up.push([d - r + r * Math.sin(t), h2 - r + r * Math.cos(t)]); }
  } else if (wide) {
    // Касательная от точки у кромки к дуге
    const [cx, , r] = c, L = Math.hypot(cx, wide), t0 = Math.atan2(wide, -cx) - Math.acos(r / L); up.length = 0; up.push([0, wide]);
    for (let i = 0; i <= 16; i++) { const a = t0 * (1 - i / 16); up.push([cx + r * Math.cos(a), r * Math.sin(a)]); }
  } else if (c) {
    const [cx, cy, r] = c, a0 = Math.atan2(h - cy, -Math.sqrt(Math.max(0, r * r - (h - cy) ** 2)));
    const a1 = cy === 0 ? 0 : Math.atan2(-Math.sqrt(Math.max(0, r * r - (d - cx) ** 2)), d - cx);
    for (let i = 0; i <= 20; i++) { const a = a0 + ((a1 - a0) * i) / 20; up.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  } else up.push([d, h]);
  return [...up.map(([x, y]) => [x, -y]), ...up.reverse()].filter(([x, y], i, l) => !i || Math.hypot(x - l[i - 1][0], y - l[i - 1][1]) > 0.02);
}
/** То же в осях стекла с кромкой x1: для поля cutp */
const cutPath = (x1, ...a) => cutOutline(...a).map(([x, y]) => [+(x1 - x).toFixed(2), +y.toFixed(2)]);
const K = { hinge: null, butt: null, cutOutline, cutPath, M, G, Manifold, CrossSection, poly, ext, rod, disc, box, boxAt, rrect, plate, lathe, hexCut, mesh, group, save, spec, sweep, drill, onTop, onFront, seal, seal3, magnets, ribbon, middle, tube, along, profiles, contours, svgDir, bow, biggest, SEAL, saddle, faceMount };
for (const name of ['hinges', 'clamps', 'sections', 'bars', 'butt']) {
  const make = await (await import(`./${name}.mjs`)).default(K);
  if (name === 'hinges') K.hinge = make;
  if (name === 'butt') K.butt = make;
  if (make) await (await import(`./${name}-list.mjs`)).default(make);
}
await (await import('./more.mjs')).default(K);
await (await import('./knobs.mjs')).default(K);
await (await import('./last.mjs')).default(K);
await (await import('./approx.mjs')).default(K);
await writeFile(`${outDir}/specs.json`, JSON.stringify(specs, null, 1));
await writeFile(`${outDir}/profiles.json`, JSON.stringify(profiles));
