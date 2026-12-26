import type { PlacedPanel, PlanPoint, ShowerLayout, Wall } from '@/entities/assembly';
import type { KitForm } from '@/entities/catalog';

import type { SlidingSystem } from '../config/sliding-systems';

/** Чем кончается фасад с треком */
type SideEnd = 'wall' | 'corner' | 'glass';

/**
 * Фасад с одной створкой. Все размеры вдоль него считаются от start по направлению heading,
 * поперёк: плюс наружу от неподвижного стекла.
 */
export interface SlidingSide {
  start: PlanPoint;
  heading: number;
  length: number;
  ends: readonly [SideEnd, SideEnd];
  /** Номер створки в layout.panels */
  door: number;
  doorSpan: readonly [number, number];
  doorOffset: number;
  fixedSpan: readonly [number, number];
  /** Ход створки со знаком */
  travel: number;
}

export interface SlidingLayout {
  layout: ShowerLayout;
  sides: SlidingSide[];
  /** Верх душевой, от которого считаются высоты системы */
  top: number;
  /** Боковое стекло, над которым идёт продолжение трека */
  sideRail?: { start: PlanPoint; heading: number; length: number };
}

/** Боковое стекло: в PDF размера нет, как и в типовых душевых */
const SIDE_GLASS = 900;
const WALL_OVERHANG = 60;
/** Кромка с ручкой остаётся перед неподвижным стеклом, чтобы створку можно было взять */
const HANDLE_CLEARANCE = 110;
/** Створка не доходит до стены */
const WALL_CLEARANCE = 25;
/** Кромки двух створок в углу не сталкиваются */
const CORNER_CLEARANCE = 8;

const move = ({ x, z }: PlanPoint, heading: number, distance: number): PlanPoint => {
  const angle = (heading * Math.PI) / 180;
  return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
};

interface SideInput {
  start: PlanPoint;
  heading: number;
  ends: readonly [SideEnd, SideEnd];
  doorAtEnd: boolean;
}

export function slidingLayout(
  form: KitForm,
  system: SlidingSystem,
  { doorWidth, doorHeight, glass }: { doorWidth: number; doorHeight: number; glass: number }
): SlidingLayout {
  const { gap, wider, outside, door, fixed } = system;
  const length = 2 * (doorWidth - wider.door);
  const fixedWidth = length / 2 + wider.fixed;
  const top = doorHeight + door.below + door.bottom;
  const doorOffset = (gap + glass) * (outside ? 1 : -1);
  const panels: PlacedPanel[] = [];
  const sides: SlidingSide[] = [];

  const addGlass = (start: PlanPoint, heading: number, width: number) =>
    panels.push({
      kind: 'fixed',
      width,
      start,
      end: move(start, heading, width),
      heading,
      bottom: fixed.bottom,
      top: top - fixed.below,
    });

  const addSide = ({ start, heading, ends, doorAtEnd }: SideInput) => {
    // В углу створка кончается там, где её встречает створка второй стороны
    const end = ends[doorAtEnd ? 1 : 0];
    const cornerShift = Math.abs(doorOffset) + CORNER_CLEARANCE;
    const inset = { wall: 0, corner: cornerShift, glass }[end];
    const doorFrom = doorAtEnd ? length - inset - doorWidth : inset;
    const fixedFrom = doorAtEnd ? 0 : length - fixedWidth;
    const doorSpan = [doorFrom, doorFrom + doorWidth] as const;
    const fixedSpan = [fixedFrom, fixedFrom + fixedWidth] as const;
    const travel = Math.max(
      0,
      doorAtEnd
        ? Math.min(doorSpan[1] - fixedSpan[1] - HANDLE_CLEARANCE, doorSpan[0] - WALL_CLEARANCE)
        : Math.min(
            fixedSpan[0] - doorSpan[0] - HANDLE_CLEARANCE,
            length - WALL_CLEARANCE - doorSpan[1]
          )
    );

    addGlass(move(start, heading, fixedFrom), heading, fixedWidth);
    const doorStart = move(move(start, heading, doorFrom), heading + 90, doorOffset);
    sides.push({
      start,
      heading,
      length,
      ends,
      door: panels.length,
      doorSpan,
      doorOffset,
      fixedSpan,
      travel: doorAtEnd ? -travel : travel,
    });
    panels.push({
      kind: 'door',
      width: doorWidth,
      start: doorStart,
      end: move(doorStart, heading, doorWidth),
      heading,
      bottom: door.bottom,
      top: top - door.below,
    });
  };

  const origin = { x: 0, z: 0 };
  const corner = { x: length, z: 0 };
  const twoDoors = form === 'corner' && !system.singleDoor;
  const depth = twoDoors ? length : SIDE_GLASS;
  let sideRail: SlidingLayout['sideRail'];

  if (form === 'line') {
    addSide({ start: origin, heading: 0, ends: ['wall', 'wall'], doorAtEnd: !!system.doorRight });
  } else if (twoDoors) {
    addSide({ start: origin, heading: 0, ends: ['wall', 'corner'], doorAtEnd: true });
    addSide({ start: corner, heading: -90, ends: ['corner', 'wall'], doorAtEnd: false });
  } else {
    const corners = form === 'corner';
    const ends = [corners ? 'wall' : 'glass', 'glass'] as const;
    if (!corners) addGlass({ x: 0, z: -depth }, 90, depth);
    addSide({ start: origin, heading: 0, ends, doorAtEnd: corners });
    addGlass(corner, -90, depth);
    if (system.aroundCorner) sideRail = { start: corner, heading: -90, length: depth };
  }

  return {
    layout: { panels, anchors: [], walls: placeWalls(form, length, depth), height: top },
    sides,
    top,
    sideRail,
  };
}

function placeWalls(form: KitForm, length: number, depth: number): Wall[] {
  const front = WALL_OVERHANG;
  const extra = WALL_OVERHANG * 3;
  const left: Wall = { from: { x: 0, z: -depth }, to: { x: 0, z: front }, outward: 180 };
  const right: Wall = { from: { x: length, z: -depth }, to: { x: length, z: front }, outward: 0 };
  const back: Wall = {
    from: { x: form === 'ushaped' ? -extra : 0, z: -depth },
    to: { x: length + (form === 'line' ? 0 : extra), z: -depth },
    outward: -90,
  };
  if (form === 'ushaped') return [back];
  return form === 'line' ? [left, back, right] : [left, back];
}
