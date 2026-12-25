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
    const q = r[i];
    if (!q) return pts.push([x, y]);
    for (let k = 0; k <= 8; k++) {
      const a = ((a0 + (k * 90) / 8) * Math.PI) / 180;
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

async function save(sku, ...nodes) {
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

/* A-301, петля стекло-стена. Ось вращения в нуле, кромка стекла при x = +10, стена при x = +20.
   Места оси на чертеже нет: 10 мм — середина диапазона, где корпус не задевает пластину и сухарь */
{
  const L = 10, W = 56, H = 45, FACE = 16;
  const doorSolids = [], wallSolids = [];
  const xs = L - 37;
  const half = (s) => {
    const outline = rrect(L - W, -H, L, H, [4.5, 0, 0, 4.5]);
    const inner = rrect(L - W + 4.6, -H + 4.6, L - 4.6, H - 4.6, [0, 0, 0, 0]);
    let b = Manifold.hull([ext(poly(outline), 3), ext(poly(inner), 5)]);
    b = b.subtract(boxAt(L - 30, -22.7, -1, L + 1, 22.7, 9));
    let pad = ext(poly(rrect(L - W + 1, -H + 1, L - 1, H - 1, [4, 0, 0, 4])), 1).subtract(boxAt(L - 31, -23.7, -1, L + 1, 23.7, 9));
    const items = [];
    if (s < 0) {
      for (const y of [-28.5, 28.5]) {
        b = b.subtract(rod(5.75, 3.4, 9, 48).translate([xs, y, 0]));
        const screw = disc(5.4, 3, 4.7, 0.4, 48).subtract(hexCut(5, 3.6, 9)).translate([xs, y, 0]);
        items.push(screw);
      }
    }
    const put = (m) => (s > 0 ? m : m.mirror([0, 0, 1]));
    doorSolids.push(put(b.translate([0, 0, G + 1])), put(pad.translate([0, 0, G])));
    return group(s > 0 ? 'front' : 'back',
      mesh(put(pad.translate([0, 0, G])), M.rubber),
      mesh(put(b.translate([0, 0, G + 1])), M.metal),
      ...items.map((i) => mesh(put(i.translate([0, 0, G + 1])), M.face)));
  };
  // Монтажная пластина: контур в (z, y), толщина 4 вдоль X
  let wall = plate(rrect(-25, -45, 25, 45, [5, 5, 5, 5]), 0, 4, 0.4);
  for (const z of [-17, 17]) for (const y of [-35, 35])
    wall = wall.subtract(lathe([[0, -1], [5, -1], [5, 0], [2.6, 2.4], [2.6, 5], [0, 5]], 32).translate([z, y, 0]));
  for (const y of [-16.5, 16.5])
    wall = wall.subtract(rod(5, 2, 5, 32).translate([0, y, 0])).add(disc(4.6, 1.5, 3.6, 0.3, 32).subtract(hexCut(5, 2.4, 5)).translate([0, y, 0]));
  // z-пластины -> x; лицевая сторона (z=0) смотрит на стекло
  const toX = (m) => m.rotate([0, 90, 0]).translate([FACE, 0, 0]);
  const block = box(FACE - 32.3, -21.75, -10, FACE + 0.5, 21.75, 10, 0.6);
  wallSolids.push(toX(wall), block);
  const doorParts = [half(1), half(-1)];
  // Дверь от -90° до 90°: пересечения корпуса и стекла с деталями на стене быть не должно
  const pane = boxAt(L - 100, -70, -G, L, 70, G).subtract(boxAt(L - 41, -31, -9, L + 1, 31, 9));
  let worst = 0;
  for (let a = -90; a <= 90; a += 5) for (const d of [...doorSolids, pane]) for (const w of wallSolids)
    worst = Math.max(worst, d.rotate([0, a, 0]).intersect(w).volume());
  console.log('A-301: наибольшее пересечение при повороте двери', worst.toFixed(3), 'мм³');
  await save('A-301',
    group('door', ...doorParts),
    group('wall', mesh(toX(wall), M.metal), mesh(block, M.metal)));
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
await writeFile(`${outDir}/profiles.json`, JSON.stringify(profiles));
