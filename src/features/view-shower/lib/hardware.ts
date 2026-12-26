import {
  Box3,
  BoxGeometry,
  CylinderGeometry,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';

import type { Anchor, PlacedPanel } from '@/entities/assembly';
import type { GlassPane, PartModel } from '@/entities/catalog';
import { extrudeProfile, loadPartScene, type Stage } from '@/entities/part-scene';
import { loadProfile } from '@/shared/api';

import type { HingeRange } from './door-angles';
import type { SlotPart } from './scene-spec';
import { direction, MM, toScene, UP } from './space';

/** Модель детали, поставленная на своё место */
export interface PlacedPart {
  object: Object3D;
  /** У петли: узел, который поворачивается вместе со створкой, и знак поворота */
  leaf?: { node: Object3D; sign: 1 | -1; range?: HingeRange };
}

/** Штанга проходит через держатель на столько ниже его верха, мм */
const ROD_BELOW_TOP = 16;
const DEFAULT_ROD_RISE = 20;
/** Гильза сбоку от стекла: деталь несимметрична больше, чем на столько мм */
const SIDE_SOCKET = 20;
const HANDLE_MARGIN = 40;
const HANDLE_FROM_EDGE = 75;
const LONG_HANDLE = 150;

const X = new Vector3(1, 0, 0);
const FLIP = new Quaternion().setFromAxisAngle(X, Math.PI);

/** Вынесено наружу от стекла, которое идёт по направлению heading */
const outside = (heading: number) => direction(heading + 90);

const sizeOf = (object: Object3D) => new Box3().setFromObject(object);

/** Поворот вокруг вертикали: стекло модели уходит в −X, а нужно по направлению heading */
const alongGlass = (heading: number) =>
  new Quaternion().setFromAxisAngle(UP, Math.PI - MathUtils.degToRad(heading));

export const fromBasis = (x: Vector3, y: Vector3) =>
  new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y))
  );

const middleOf = ([from, to]: number[]) => (from + to) / 2;

/** Второе стекло модели: куда идёт и где пересекает плоскость первого */
function secondGlass({ pane, at = [0, 0], turn = 0 }: GlassPane) {
  const angle = MathUtils.degToRad(turn);
  const heading = new Vector3(Math.sign(middleOf(pane!)), 0, 0).applyAxisAngle(UP, angle);
  const crossing = Math.abs(heading.z) < 0.01 ? undefined : at[0] - (at[1] / heading.z) * heading.x;
  return { heading, crossing };
}

/** У петли, которая открывается в одну сторону, эта сторона наружная */
const frontOf = ({ range, photo }: PartModel, byPhoto: boolean) => {
  if (range) return Math.sign(range[0] + range[1]) || 1;
  return byPhoto && photo[2] < 0 ? -1 : 1;
};

/** Где в модели стык: у стены её плоскость, между стёклами середина зазора */
function jointOffset(model: PartModel, size: Box3, anchor: Anchor) {
  if (anchor.otherHeading === undefined || !model.pane2?.pane) return size.max.x / MM;
  const { crossing } = secondGlass(model.pane2);
  if (crossing !== undefined) return crossing;
  const edge = model.pane![1];
  const [from, to] = model.pane2.pane;
  const start = (model.pane2.at?.[0] ?? 0) + (model.pane2.turn === 180 ? -to : from);
  return (edge + start) / 2;
}

function needsFlip(model: PartModel, anchor: Anchor, yaw: Quaternion, panelHeading: number) {
  const { otherHeading } = anchor;
  const angled =
    otherHeading !== undefined &&
    Math.abs(Math.sin(MathUtils.degToRad(otherHeading - anchor.heading))) > 0.1;
  if (angled && model.pane2?.pane) {
    const side = secondGlass(model.pane2).heading.applyQuaternion(yaw);
    const target = direction(otherHeading);
    const along = direction(anchor.heading);
    // Сравниваем только отклонение вбок от первого стекла
    const across = (vector: Vector3) => new Vector3().crossVectors(along, vector).y;
    return across(side) * across(target) < 0;
  }
  const front = new Vector3(0, 0, frontOf(model, false)).applyQuaternion(yaw);
  return front.dot(outside(panelHeading)) < 0;
}

function placeJoint(
  object: Object3D,
  model: PartModel,
  anchor: Anchor,
  panel?: PlacedPanel
): PlacedPart {
  const yaw = alongGlass(anchor.heading);
  const flip = needsFlip(model, anchor, yaw, panel?.heading ?? anchor.heading);
  const offset = jointOffset(model, sizeOf(object), anchor);
  object.quaternion.copy(flip ? yaw.multiply(FLIP) : yaw);
  object.position
    .copy(toScene(anchor.at, anchor.at.y))
    .addScaledVector(direction(anchor.heading), offset * MM)
    // У части петель стекло стоит в стороне от оси, поэтому деталь сдвигается так, чтобы попасть на него
    .sub(new Vector3(0, 0, (model.at?.[1] ?? 0) * MM).applyQuaternion(object.quaternion));
  const node = object.getObjectByName('door');
  if (!node) return { object };
  // Перевёрнутая петля ходит в те же углы, но в другую сторону
  const sign = flip ? -1 : 1;
  const { range } = model;
  const turned = range && flip ? ([-range[1], -range[0]] as const) : range;
  return { object, leaf: { node, sign, range: turned } };
}

/** Длинные ручки в моделях лежат, а на двери стоят, как на чертежах PDF */
function standHandle(object: Object3D) {
  const { x, y } = sizeOf(object).getSize(new Vector3());
  if (x < LONG_HANDLE * MM || x < y) return;
  for (const part of object.children) {
    part.quaternion.premultiply(
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2)
    );
    part.position.applyAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  }
  object.updateMatrixWorld(true);
}

function placeHandle(object: Object3D, model: PartModel, anchor: Anchor, panel: PlacedPanel) {
  standHandle(object);
  const size = sizeOf(object);
  // Длинная ручка не должна выходить за край створки
  const half = Math.max(size.max.x, -size.min.x) / MM;
  const shift = MathUtils.clamp(
    half + HANDLE_MARGIN - HANDLE_FROM_EDGE,
    0,
    Math.max(0, panel.width / 2 - HANDLE_FROM_EDGE)
  );
  const inward = direction(anchor.heading).multiplyScalar(panel.hinges === 'left' ? -1 : 1);
  const front = frontOf(model, true);
  object.quaternion.setFromAxisAngle(
    UP,
    -MathUtils.degToRad(anchor.heading) + (front < 0 ? Math.PI : 0)
  );
  object.position.copy(toScene(anchor.at, anchor.at.y)).addScaledVector(inward, shift * MM);
  return { object };
}

function placeFloorClamp(object: Object3D, anchor: Anchor) {
  const bottom = sizeOf(object).max.x;
  object.quaternion.copy(fromBasis(new Vector3(0, -1, 0), direction(anchor.heading)));
  object.position.copy(toScene(anchor.at)).setY(bottom);
  return { object };
}

/** Насколько модель держателя поднята над верхом стекла, а ось штанги над ней */
function rodFixHeights(object: Object3D, model: PartModel) {
  const glassTop = model.pane?.[3] ?? 0;
  const throughGlass = glassTop > 1;
  const axis = throughGlass ? 0 : sizeOf(object).max.y / MM - ROD_BELOW_TOP;
  return { base: -glassTop, rod: axis - glassTop };
}

/** Гильза сбоку от стекла должна смотреть туда, куда уходит штанга */
function facesAway(object: Object3D, { heading, rodHeading }: Anchor) {
  const { min, max } = sizeOf(object);
  const side = (max.z + min.z) / MM;
  if (rodHeading === undefined || Math.abs(side) < SIDE_SOCKET) return false;
  return Math.sign(side) * outside(heading).dot(direction(rodHeading)) < 0;
}

function placeRodFix(object: Object3D, model: PartModel, anchor: Anchor, rodRise: number) {
  if (anchor.kind === 'rod-wall') {
    const size = sizeOf(object);
    object.quaternion.copy(alongGlass(anchor.heading));
    object.position
      .copy(toScene(anchor.at, anchor.at.y + rodRise - middleOf([size.min.y, size.max.y]) / MM))
      .addScaledVector(direction(anchor.heading), size.max.x);
    return { object };
  }
  const { base } = rodFixHeights(object, model);
  const turn = facesAway(object, anchor) ? 180 : 0;
  object.quaternion.setFromAxisAngle(UP, -MathUtils.degToRad(anchor.heading + turn));
  object.position.copy(toScene(anchor.at, anchor.at.y + base));
  return { object };
}

async function profile(model: PartModel, length: number, stage: Stage) {
  const { parts } = await loadProfile(model.file);
  return extrudeProfile(parts, length, stage);
}

/** Погонная деталь тянется вдоль −Y от верхнего среза */
async function placeSeal(model: PartModel, anchor: Anchor, stage: Stage, panel?: PlacedPanel) {
  const length = anchor.length!;
  const object = await profile(model, length, stage);
  if (anchor.kind === 'bottom') {
    const along = direction(anchor.heading);
    object.quaternion.copy(fromBasis(new Vector3(0, -1, 0), along));
    object.position.copy(toScene(anchor.at, anchor.at.y)).addScaledVector(along, (length / 2) * MM);
    return { object };
  }
  const yaw = alongGlass(anchor.heading);
  const flip = needsFlip(model, anchor, yaw, panel?.heading ?? anchor.heading);
  object.quaternion.copy(flip ? yaw.multiply(FLIP) : yaw);
  object.position.copy(toScene(anchor.at, flip ? anchor.at.y : anchor.at.y + length));
  return { object };
}

async function placeRod(model: PartModel | undefined, anchor: Anchor, rise: number, stage: Stage) {
  const length = anchor.length!;
  const along = direction(anchor.heading);
  const middle = toScene(anchor.at, anchor.at.y + rise);
  if (model?.profile) {
    const object = await profile(model, length, stage);
    object.quaternion.copy(fromBasis(UP.clone().negate(), along));
    object.position.copy(middle).addScaledVector(along, (length / 2) * MM);
    return { object };
  }
  // Готовая штанга с креплениями рисуется трубой нужной длины
  const tube = new Mesh(new CylinderGeometry(9.5 * MM, 9.5 * MM, length * MM, 24), stage.metal);
  tube.quaternion.setFromUnitVectors(UP, along);
  tube.position.copy(middle);
  return { object: tube };
}

/** Детали без 3D-модели: брусок на стыке, кноб на створке */
function simplePart(anchor: Anchor, stage: Stage): PlacedPart | null {
  const place = (object: Object3D, y = anchor.at.y) => {
    object.quaternion.setFromAxisAngle(UP, -MathUtils.degToRad(anchor.heading));
    object.position.copy(toScene(anchor.at, y));
    return { object };
  };
  switch (anchor.kind) {
    case 'handle': {
      const knob = new Mesh(
        new CylinderGeometry(15 * MM, 15 * MM, 90 * MM, 28).rotateX(Math.PI / 2),
        stage.metal
      );
      return place(knob);
    }
    case 'joint':
      if (anchor.length) return null;
      return place(
        new Mesh(new BoxGeometry(50 * MM, 60 * MM, 26 * MM).translate(25 * MM, 0, 0), stage.metal)
      );
    case 'floor':
      return place(new Mesh(new BoxGeometry(50 * MM, 45 * MM, 26 * MM), stage.metal), 22);
    case 'rod-glass':
    case 'rod-wall':
      return place(
        new Mesh(new BoxGeometry(26 * MM, 40 * MM, 26 * MM), stage.metal),
        anchor.at.y + 10
      );
    default:
      return null;
  }
}

/** Гнутому стеклу прямой профиль снизу не подходит */
const isArcSeal = (anchor: Anchor, panel?: PlacedPanel) => anchor.kind === 'bottom' && !!panel?.arc;

/** Ставит модель выбранной детали на место */
export async function placePart(
  { model }: SlotPart,
  anchor: Anchor,
  panel: PlacedPanel | undefined,
  rodRise: number,
  stage: Stage
): Promise<PlacedPart | null> {
  if (isArcSeal(anchor, panel)) return null;
  if (anchor.kind === 'rod') return placeRod(model, anchor, rodRise, stage);
  if (!model) return simplePart(anchor, stage);
  if (model.profile) return anchor.length ? placeSeal(model, anchor, stage, panel) : null;

  // Вложенная группа: сдвиг и поворот самой модели остаются как в файле
  const object = new Group().add(await loadPartScene(model, stage));
  switch (anchor.kind) {
    case 'handle':
      return placeHandle(object, model, anchor, panel!);
    case 'floor':
      return placeFloorClamp(object, anchor);
    case 'rod-glass':
    case 'rod-wall':
      return placeRodFix(object, model, anchor, rodRise);
    default:
      return placeJoint(object, model, anchor, panel);
  }
}

/** Высоту штанги над стеклом задаёт её держатель */
export async function rodRiseOf(fix: SlotPart | null | undefined, stage: Stage) {
  if (!fix?.model || fix.model.profile) return DEFAULT_ROD_RISE;
  return rodFixHeights(await loadPartScene(fix.model, stage), fix.model).rod;
}
