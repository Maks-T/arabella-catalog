import {
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  type Object3D,
  Path,
  Shape,
  Vector2,
} from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

import type { GlassPane, PartModel } from '@/entities/catalog/@x/part-scene';
import type { Point, ProfilePart } from '@/shared/api';

import type { Stage } from './stage';

const MM = 0.001;
const GLASS_MM = 8;

/** Погонная деталь: разрез вытягивается на length мм, верхний срез в нуле */
export function extrudeProfile(parts: ProfilePart[], length: number, stage: Stage) {
  const group = new Group();
  const toPoints = (contour: Point[]) => contour.map(([x, z]) => new Vector2(x * MM, -z * MM));
  for (const { material, outline, holes = [] } of parts) {
    const shape = new Shape(toPoints(outline));
    shape.holes = holes.map((hole) => new Path(toPoints(hole)));
    const geometry = new ExtrudeGeometry(shape, { depth: length * MM, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2).translate(0, -length * MM, 0);
    group.add(
      new Mesh(toCreasedNormals(geometry, 0.25), stage.plastics[material ?? ''] ?? stage.metal)
    );
  }
  return group;
}

/** Контур стекла с вырезом в правом краю */
function paneOutline({ pane, cut, cutp }: GlassPane, length?: number) {
  const [x0, x1, y0, y1] = length ? [...pane!, -length, 0] : pane!;
  const cutout: Point[] = cutp ?? [];
  if (!cutp && cut) {
    const [x, bottom, top] = cut;
    cutout.push([x1, bottom], [x, bottom], [x, top], [x1, top]);
  }
  const points: Point[] = [[x0, y0], [x1, y0], ...cutout, [x1, y1], [x0, y1]];
  return new Shape(points.map(([x, y]) => new Vector2(x, y)));
}

/** Отверстие, а при длине больше нуля вертикальная прорезь */
const slotPath = ([x, y, radius, length = 0]: number[]) =>
  new Path()
    .absarc(x, y - length / 2, radius, 0, Math.PI, true)
    .absarc(x, y + length / 2, radius, Math.PI, 0, true)
    .closePath();

/** Стекло в плоскости Z = 0. at и turn ставят на место второе и третье */
function createPane(spec: GlassPane, stage: Stage, length?: number) {
  const depth = spec.pt ?? GLASS_MM;
  const shape = paneOutline(spec, length);
  const holes = spec.holes ?? (spec.hole ? [spec.hole] : []);
  shape.holes.push(...holes.map(slotPath));

  const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });
  geometry.translate(0, 0, -depth / 2).scale(MM, MM, MM);
  const mesh = new Mesh(geometry, stage.glass);
  if (spec.at) mesh.position.set(spec.at[0] * MM, 0, spec.at[1] * MM);
  mesh.rotation.y = MathUtils.degToRad(spec.turn ?? 0);
  return mesh;
}

/** Стёкла детали. Первое может ездить с дверью, остальные неподвижны */
export const createPanes = (model: PartModel, stage: Stage, length?: number) =>
  [model, model.pane2, model.pane3]
    .filter((spec) => spec?.pane)
    .map((spec) => createPane(spec!, stage, length));

export function disposeGeometry(object: Object3D) {
  object.traverse((node) => {
    if (node instanceof Mesh) (node as Mesh).geometry.dispose();
  });
}
