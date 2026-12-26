import {
  panelLength,
  type PlacedPanel,
  type PlanPoint,
  pointOnPanel,
  type ShowerLayout,
} from '@/entities/assembly';

/** Створка на оси. angle на плане: со знаком поворота группы вокруг вертикали */
export interface LeafAxis {
  door: number;
  /** Ось на плане, мм */
  axis: PlanPoint;
  /** Знак поворота наружу */
  outward: 1 | -1;
  /** Створка гармошки, которая висит на этой */
  folded?: { door: number; axis: PlanPoint };
}

/** Ход петель створки в градусах: в минус и в плюс от закрытого положения */
export type HingeRange = readonly [number, number];

/** Больше прямого угла душевую не открывают, даже если петля позволяет */
const MAX_ANGLE = 90;
/** Ближе к оси стёкла почти касаются и в закрытом виде, мм */
const NEAR_AXIS = 60;
/** Просвет между стёклами и до стены, мм */
const CLEARANCE = 12;
const SAMPLE_STEP = 50;

/** Ось петли стоит в стороне от стыка, мм */
const HINGE_INSET = 18;

type Segment = readonly [PlanPoint, PlanPoint];

function rotate({ x, z }: PlanPoint, axis: PlanPoint, degrees: number): PlanPoint {
  const angle = (degrees * Math.PI) / 180;
  const [dx, dz] = [x - axis.x, z - axis.z];
  return {
    x: axis.x + dx * Math.cos(angle) + dz * Math.sin(angle),
    z: axis.z - dx * Math.sin(angle) + dz * Math.cos(angle),
  };
}

function distanceToSegment({ x, z }: PlanPoint, [from, to]: Segment) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const share = ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz || 1);
  const near = Math.min(1, Math.max(0, share));
  return Math.hypot(x - from.x - dx * near, z - from.z - dz * near);
}

function pointsOf(panel: PlacedPanel) {
  const length = panelLength(panel);
  const count = Math.ceil(length / SAMPLE_STEP);
  return Array.from(
    { length: count + 1 },
    (_, i) => pointOnPanel(panel, (length * i) / count).point
  );
}

const segmentsOf = (points: PlanPoint[]): Segment[] =>
  points.slice(1).map((point, i) => [points[i], point]);

/** Точки створки, повёрнутой на angle. У гармошки и первой, и второй */
function leafPoints(panels: PlacedPanel[], { door, axis, folded }: LeafAxis, angle: number) {
  const first = pointsOf(panels[door]).map((point) => rotate(point, axis, angle));
  if (!folded) return [first];
  const second = pointsOf(panels[folded.door]).map((point) =>
    rotate(rotate(point, folded.axis, -2 * angle), axis, angle)
  );
  return [first, second];
}

/** Преграда на плане сейчас и при закрытых дверях */
interface Obstacle {
  now: Segment;
  closed: Segment;
}

function obstaclesOf(layout: ShowerLayout, leaves: LeafAxis[], leaf: LeafAxis, angle: number) {
  const { panels, walls } = layout;
  const still = [
    ...walls.map(({ from, to }): Segment => [from, to]),
    ...panels.filter(({ kind }) => kind !== 'door').flatMap((panel) => segmentsOf(pointsOf(panel))),
  ].map((segment): Obstacle => ({ now: segment, closed: segment }));

  // Другие створки открываются вместе с этой на тот же угол, правая зеркально левой
  const moving = leaves
    .filter((other) => other !== leaf)
    .flatMap((other) => {
      const linesAt = (degrees: number) =>
        leafPoints(panels, other, degrees * leaf.outward * other.outward).flatMap(segmentsOf);
      const closed = linesAt(0);
      return linesAt(angle).map((now, i): Obstacle => ({ now, closed: closed[i] }));
    });
  return [...still, ...moving];
}

/** Может ли створка встать под этим углом. Кто касался её в закрытом виде, тот не мешает */
function isFree(layout: ShowerLayout, leaves: LeafAxis[], leaf: LeafAxis, angle: number) {
  const obstacles = obstaclesOf(layout, leaves, leaf, angle);
  const closed = leafPoints(layout.panels, leaf, 0);
  const isClear = (point: PlanPoint, before: PlanPoint) =>
    obstacles.every(
      (obstacle) =>
        distanceToSegment(point, obstacle.now) >= CLEARANCE ||
        distanceToSegment(before, obstacle.closed) < CLEARANCE
    );
  return leafPoints(layout.panels, leaf, angle).every((points, line) =>
    points.every((point, i) => {
      const { x, z } = leaf.axis;
      const nearAxis = line === 0 && Math.hypot(point.x - x, point.z - z) < NEAR_AXIS;
      return nearAxis || isClear(point, closed[line][i]);
    })
  );
}

/** До какого угла створка доходит в эту сторону, не упираясь ни во что */
function freeAngle(
  layout: ShowerLayout,
  leaves: LeafAxis[],
  leaf: LeafAxis,
  side: 1 | -1,
  limit: number
) {
  let angle = 0;
  while (angle < limit && isFree(layout, leaves, leaf, side * (angle + 1))) angle += 1;
  return angle;
}

/** Оси всех створок. Вторая створка гармошки висит на первой */
export function leafAxes(panels: PlacedPanel[]): LeafAxis[] {
  return panels.flatMap((panel, door): LeafAxis[] => {
    if (panel.kind !== 'door' || panel.folded) return [];
    const left = panel.hinges === 'left';
    const length = panelLength(panel);
    const outward = left ? -1 : 1;
    const leaf = {
      door,
      axis: pointOnPanel(panel, left ? HINGE_INSET : length - HINGE_INSET).point,
      outward,
    } as const;
    const second = door - outward;
    if (!panels[second]?.folded) return [leaf];
    return [{ ...leaf, folded: { door: second, axis: left ? panel.end : panel.start } }];
  });
}

const reach = (range: HingeRange | undefined, side: 1 | -1) =>
  range ? Math.abs(range[side === 1 ? 1 : 0]) : MAX_ANGLE;

/**
 * Угол открытия каждой створки: сколько позволяют её петли, стены и соседние стёкла.
 * Распашная открывается наружу, гармошка внутрь, а если петля туда не ходит, то в другую сторону.
 */
export function openAngles(
  layout: ShowerLayout,
  leaves: LeafAxis[],
  rangeOf: (door: number) => HingeRange | undefined
): Map<number, number> {
  const angles = new Map<number, number>();
  for (const leaf of leaves) {
    const { door, outward, folded } = leaf;
    const angleTo = (side: 1 | -1) => {
      const own = reach(rangeOf(door), side);
      // Вторая створка поворачивается относительно первой вдвое сильнее и в обратную сторону
      const second = folded ? reach(rangeOf(folded.door), side === 1 ? -1 : 1) / 2 : MAX_ANGLE;
      return freeAngle(layout, leaves, leaf, side, Math.min(own, second, MAX_ANGLE));
    };
    const main = folded ? (-outward as 1 | -1) : outward;
    const other = -main as 1 | -1;
    const [straight, back] = [angleTo(main), angleTo(other)];
    const angle = straight >= back ? straight * main : back * other;
    angles.set(door, angle);
    if (folded) angles.set(folded.door, -2 * angle);
  }
  return angles;
}
