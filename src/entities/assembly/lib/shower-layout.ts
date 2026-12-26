import type { AssemblyInput, Scheme } from '../model/types';

import { isOwnScheme } from './plan';
import { MIN_HEIGHT, panelWidth } from './scheme-geometry';
import { HANDLE_INSET, isDoor, jointSlot } from './scheme-type';
import {
  type FormPanel,
  type FormRod,
  type ShowerForm,
  typicalForm,
  type WallName,
} from './shower-forms';

/** Точка на плане, мм: x вправо, z к зрителю */
export interface PlanPoint {
  x: number;
  z: number;
}

export interface PlacedPanel extends FormPanel {
  start: PlanPoint;
  end: PlanPoint;
  /** Направление от начала стекла, градусы: 0 вправо, 90 к зрителю */
  heading: number;
  /** Низ и верх стекла, мм */
  bottom: number;
  top: number;
}

/** Место детали: к чему она крепится и куда смотрит */
export interface Anchor {
  /** Узел набора: hinge_wall, handle… */
  slot: string;
  kind: 'joint' | 'floor' | 'handle' | 'bottom' | 'rod' | 'rod-glass' | 'rod-wall';
  at: PlanPoint & { y: number };
  /** Направление от стыка вдоль первого стекла, у штанги вдоль неё */
  heading: number;
  /** Направление второго стекла, если стык между стёклами */
  otherHeading?: number;
  /** Куда от стекла уходит штанга */
  rodHeading?: number;
  /** Створка, вместе с которой деталь поворачивается */
  door?: number;
  /** Длина штанги или уплотнителя, мм */
  length?: number;
}

export interface Wall {
  from: PlanPoint;
  to: PlanPoint;
  /** Куда стена выступает наружу */
  outward: number;
}

export interface ShowerLayout {
  panels: PlacedPanel[];
  anchors: Anchor[];
  walls: Wall[];
  /** Углы ванны на плане */
  bath?: { from: PlanPoint; to: PlanPoint; height: number };
  height: number;
}

const BATH = { width: 1500, height: 560 };
const DEPTH = 900;
const WALL_OVERHANG = 60;
/** Петли и крепёж стоят на этой доле высоты стекла */
const JOINT_SHARES = [0.87, 0.13];
const HANDLE_HEIGHT = 1000;
const HEIGHT_GAP = 10;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const move = ({ x, z }: PlanPoint, heading: number, distance: number): PlanPoint => ({
  x: x + Math.cos(rad(heading)) * distance,
  z: z + Math.sin(rad(heading)) * distance,
});

/** Точка на стекле на расстоянии от его начала и направление стекла в ней */
export function pointOnPanel({ start, heading, width, arc }: PlacedPanel, distance: number) {
  if (!arc) return { point: move(start, heading, distance), heading };
  // У гнутого стекла width это радиус, центр внутри душевой
  const center = move(start, heading - 90, width);
  const turned = (distance / (rad(arc) * width)) * arc;
  return { point: move(center, heading + 90 - turned, width), heading: heading - turned };
}

export const panelLength = ({ width, arc }: FormPanel) => (arc ? rad(arc) * width : width);

/** Своя схема: стены стоят только у краёв, фасадом считается первая дверь */
function ownForm({ panels, angles, left, right, rod }: Scheme): ShowerForm {
  const firstFixed = panels.findIndex((panel) => !isDoor(panel));
  return {
    panels: panels.map((panel) => ({ ...panel, width: panelWidth(panel) })),
    angles: angles.map((angle) => angle || 180),
    walls: [],
    start: left,
    end: right,
    from: 'left',
    rods: rod && firstFixed !== -1 ? [{ from: [firstFixed, 0.97], to: [firstFixed, 0.03] }] : [],
  };
}

function firstHeading({ from, walls, panels, angles }: ShowerForm) {
  if (from === 'back') return 90;
  if (walls.length) return 0;
  const front = Math.max(0, panels.findIndex(isDoor));
  return angles.slice(0, front).reduce((sum, angle) => sum + 180 - angle, 0);
}

function placePanels(form: ShowerForm, height: number): PlacedPanel[] {
  let start: PlanPoint = { x: 0, z: 0 };
  let heading = firstHeading(form);
  return form.panels.map((panel, i) => {
    if (i > 0) heading -= 180 - form.angles[i - 1];
    const placed: PlacedPanel = {
      ...panel,
      start,
      end: start,
      heading,
      bottom: (panel.onBath ? BATH.height : 0) + HEIGHT_GAP,
      top: height + HEIGHT_GAP,
    };
    placed.end = pointOnPanel(placed, panelLength(panel)).point;
    start = placed.end;
    heading -= panel.arc ?? 0;
    return placed;
  });
}

const endHeading = (panel: PlacedPanel) => panel.heading - (panel.arc ?? 0);

/** Петли, крепёж и магниты на краях и стыках */
function jointAnchors(form: ShowerForm, panels: PlacedPanel[]): Anchor[] {
  return Array.from({ length: panels.length + 1 }, (_, i): Anchor[] => {
    const left = panels.at(i - 1 < 0 ? panels.length : i - 1);
    const right = panels.at(i);
    const inner = !!left && !!right;
    if (!inner && (i === 0 ? form.start : form.end) !== 'wall') return [];

    const slot = jointSlot(left, right, inner ? String(form.angles[i - 1]) : 'wall');
    // Первым идёт стекло, которое держит деталь: у петли это створка
    const byRight =
      right && (!left || (isDoor(right) && (right.hinges === 'left' || !isDoor(left))));
    const main = (byRight ? right : left)!;
    const headingOf = (panel: PlacedPanel) =>
      panel === right ? panel.heading : endHeading(panel) + 180;
    const other = byRight ? left : right;

    const base = {
      slot,
      kind: 'joint' as const,
      heading: headingOf(main),
      otherHeading: other && headingOf(other),
      door: isDoor(main) ? panels.indexOf(main) : undefined,
    };
    const { x, z } = byRight ? main.start : main.end;
    if (slot.startsWith('seal')) {
      return [{ ...base, at: { x, z, y: main.bottom }, length: main.top - main.bottom }];
    }
    const bottom = Math.max(main.bottom, other?.bottom ?? 0);
    return JOINT_SHARES.map((share) => ({
      ...base,
      at: { x, z, y: bottom + (main.top - bottom) * share },
    }));
  }).flat();
}

/** Перегородка без стен стоит на полу */
function floorAnchors(form: ShowerForm, panels: PlacedPanel[]): Anchor[] {
  if (form.start === 'wall' || form.end === 'wall' || panels.length > 1) return [];
  const [panel] = panels;
  return [0.12, 0.88].map((share) => ({
    slot: 'clamp_floor',
    kind: 'floor',
    at: { ...pointOnPanel(panel, panel.width * share).point, y: 0 },
    heading: panel.heading,
  }));
}

const isHingedOnFold = (panels: PlacedPanel[], index: number) =>
  !!panels[index + (panels[index].hinges === 'left' ? 1 : -1)]?.folded && !panels[index].folded;

function doorAnchors(panels: PlacedPanel[]): Anchor[] {
  return panels.flatMap((panel, door): Anchor[] => {
    if (!isDoor(panel)) return [];
    const length = panelLength(panel);
    const place = (distance: number, y: number) => {
      const { point, heading } = pointOnPanel(panel, distance);
      return { at: { ...point, y }, heading, door };
    };
    const seal: Anchor = {
      slot: 'seal_bottom',
      kind: 'bottom',
      ...place(length / 2, panel.bottom),
      length,
    };
    // У гармошки ручка только на крайней створке
    if (isHingedOnFold(panels, door)) return [seal];
    const inset = Math.min(length / 2, HANDLE_INSET);
    const distance = panel.hinges === 'left' ? length - inset : inset;
    const y = Math.min(HANDLE_HEIGHT, (panel.bottom + panel.top) / 2);
    return [{ slot: 'handle', kind: 'handle', ...place(distance, y) }, seal];
  });
}

/** Где штанга упирается в стену */
function rodEnd(to: FormRod['to'], from: PlanPoint, box: Box, panels: PlacedPanel[]): PlanPoint {
  if (typeof to !== 'string') return rodPoint(to, panels).point;
  if (to === 'back') return { x: from.x, z: box.minZ };
  if (to === 'left') return { x: box.minX, z: from.z };
  // Наискосок под 45°
  if (to === 'left-diagonal') return { x: box.minX, z: from.z - (from.x - box.minX) };
  return { x: from.x - (from.z - box.minZ), z: box.minZ };
}

function rodPoint([index, share]: FormRod['from'], panels: PlacedPanel[]) {
  const panel = panels.at(index)!;
  return pointOnPanel(panel, panelLength(panel) * share);
}

const headingTo = (from: PlanPoint, to: PlanPoint) =>
  (Math.atan2(to.z - from.z, to.x - from.x) * 180) / Math.PI;

function rodAnchors(form: ShowerForm, panels: PlacedPanel[], box: Box): Anchor[] {
  return form.rods.flatMap(({ from, to }): Anchor[] => {
    const start = rodPoint(from, panels);
    const end = rodEnd(to, start.point, box, panels);
    const y = panels.at(from[0])!.top;
    const middle = { x: (start.point.x + end.x) / 2, z: (start.point.z + end.z) / 2 };
    const rodHeading = headingTo(start.point, end);
    const glassEnd = typeof to !== 'string';
    // У своей схемы штанга лежит вдоль одного стекла, второй её конец у стены
    const onWall = !glassEnd || to[0] === from[0];
    const wallHeading = { back: 90, 'back-diagonal': 90, left: 0, 'left-diagonal': 0 };
    return [
      {
        slot: 'rod',
        kind: 'rod',
        at: { ...middle, y },
        heading: rodHeading,
        length: Math.hypot(end.x - start.point.x, end.z - start.point.z),
      },
      {
        slot: 'rod_fix_glass',
        kind: 'rod-glass',
        at: { ...start.point, y },
        heading: start.heading,
        rodHeading,
      },
      onWall
        ? {
            slot: 'rod_fix_wall',
            kind: 'rod-wall',
            at: { ...end, y },
            heading: glassEnd ? start.heading : wallHeading[to],
          }
        : {
            slot: 'rod_fix_glass',
            kind: 'rod-glass',
            at: { ...end, y },
            heading: rodPoint(to, panels).heading,
            rodHeading: rodHeading + 180,
          },
    ];
  });
}

interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function planBox(form: ShowerForm, panels: PlacedPanel[]): Box {
  const points = panels.flatMap(({ start, end }) => [start, end]);
  const xs = points.map(({ x }) => x);
  const zs = points.map(({ z }) => z);
  const box = {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
  // Прямая душевая сама глубины не задаёт
  if (form.walls.length && box.maxZ - box.minZ < 1) box.minZ = box.maxZ - DEPTH;
  return box;
}

function placeWalls(form: ShowerForm, panels: PlacedPanel[], box: Box): Wall[] {
  if (!form.walls.length) return edgeWalls(form, panels);
  const { minX, maxX, minZ, maxZ } = box;
  const front = maxZ + WALL_OVERHANG;
  const right = form.bath ? maxX + BATH.width : maxX;
  const extra = form.walls.length === 1 ? WALL_OVERHANG * 3 : 0;
  const walls: Record<WallName, Wall> = {
    left: { from: { x: minX, z: minZ }, to: { x: minX, z: front }, outward: 180 },
    back: {
      from: { x: minX - extra, z: minZ },
      to: { x: right + (form.walls.includes('right') ? 0 : extra || WALL_OVERHANG), z: minZ },
      outward: -90,
    },
    right: { from: { x: maxX, z: minZ }, to: { x: maxX, z: front }, outward: 0 },
  };
  return form.walls.map((name) => walls[name]);
}

/** Своя схема: у края со стеной она стоит поперёк стекла */
function edgeWalls(form: ShowerForm, panels: PlacedPanel[]): Wall[] {
  const wall = (point: PlanPoint, inside: number, outward: number): Wall => ({
    from: move(point, inside, DEPTH),
    to: move(point, inside + 180, WALL_OVERHANG),
    outward,
  });
  const first = panels[0];
  const last = panels.at(-1)!;
  return [
    ...(form.start === 'wall' ? [wall(first.start, first.heading - 90, first.heading + 180)] : []),
    ...(form.end === 'wall' ? [wall(last.end, endHeading(last) - 90, endHeading(last))] : []),
  ];
}

/** Душевая в пространстве: стёкла, стены и места всех деталей набора */
export function showerLayout(input: AssemblyInput): ShowerLayout {
  const { assembly, config } = input;
  const height = Math.max(MIN_HEIGHT, Number(config.doorHeight) || 2000);
  const doorWidth = panelWidth({ width: config.doorWidth });
  const form = isOwnScheme(input)
    ? ownForm(assembly.scheme)
    : typicalForm(assembly.baseId, doorWidth)!;

  const panels = placePanels(form, height);
  const box = planBox(form, panels);
  const corner = { x: box.maxX, z: box.maxZ };
  return {
    panels,
    anchors: [
      ...jointAnchors(form, panels),
      ...floorAnchors(form, panels),
      ...doorAnchors(panels),
      ...rodAnchors(form, panels, box),
    ],
    walls: placeWalls(form, panels, box),
    bath: form.bath
      ? {
          from: { x: corner.x, z: box.minZ },
          to: { x: corner.x + BATH.width, z: corner.z },
          height: BATH.height,
        }
      : undefined,
    height,
  };
}

/** Узел набора для места: в типовых душевых угол магнита в названии не указан */
export const anchorMatches = (anchor: Anchor, slot: string) =>
  anchor.slot === slot || (slot === 'seal_magnetic' && anchor.slot.startsWith('seal_magnetic'));
