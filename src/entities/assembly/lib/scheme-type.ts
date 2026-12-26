import type { Catalog, ShowerType, TypeSlot } from '@/entities/catalog/@x/assembly';
import type { Point } from '@/shared/api';

import type { Panel, Scheme } from '../model/types';

import { MARGIN, type SchemeGeometry, schemeGeometry } from './scheme-geometry';

/** Узлы типовых душевых, из которых берутся варианты для своей схемы */
const PROTOTYPES: Record<string, [typeId: number, slot: string]> = {
  hinge_wall: [3, 'hinge_wall'],
  hinge_180: [1, 'hinge_180'],
  hinge_90: [4, 'hinge_90'],
  hinge_135: [9, 'hinge_135'],
  clamp_wall: [1, 'clamp_wall'],
  clamp_90: [1, 'clamp_90'],
  handle: [1, 'handle'],
  rod: [2, 'rod'],
  rod_fix_glass: [2, 'rod_fix_glass'],
  rod_fix_wall: [2, 'rod_fix_wall'],
  seal_magnetic_180: [1, 'seal_magnetic'],
  seal_magnetic_135: [11, 'seal_magnetic'],
  seal_magnetic_90: [12, 'seal_magnetic'],
  seal_magnetic_wall: [15, 'seal_magnetic'],
  seal_bottom: [1, 'seal_bottom'],
};

/** Ручка стоит в стороне от края двери, мм */
export const HANDLE_INSET = 75;

const SLOT_ORDER = ['hinge', 'clamp', 'handle', 'rod', 'seal'];
const slotRank = ({ slot }: TypeSlot) => SLOT_ORDER.findIndex((name) => slot.startsWith(name));

type SlotSource = Pick<TypeSlot, 'label' | 'recommended' | 'items'>;

function slotSource(catalog: Catalog, key: string): SlotSource {
  if (key in PROTOTYPES) {
    const [typeId, slot] = PROTOTYPES[key];
    const source = catalog.types
      .find((type) => type.id === typeId)!
      .slots.find((item) => item.slot === slot)!;
    return key === 'seal_magnetic_wall'
      ? { ...source, label: 'Уплотнитель магнитный к стене' }
      : source;
  }
  // Крепежа стекло-стекло под этот угол в типовых душевых нет, подходит любой из каталога
  const angle = Number(key.slice('clamp_'.length));
  return {
    label: `Крепёж стекло-стекло ${angle}°`,
    recommended: false,
    items: catalog.parts
      .filter(
        (part) =>
          part.group === 'shower_clamp' && part.mount === 'glass-glass' && part.angle === angle
      )
      .map((part) => part.id),
  };
}

export const isDoor = (panel?: Pick<Panel, 'kind'>) => panel?.kind === 'door';

type JointPanel = Pick<Panel, 'kind'> & Partial<Pick<Panel, 'hinges'>>;

/** Узлы на краю или стыке: петли, если они там стоят, магнит у закрытия двери или крепёж */
export function jointSlot(
  left: JointPanel | undefined,
  right: JointPanel | undefined,
  place: string
) {
  const hinged =
    (isDoor(left) && left!.hinges === 'right') || (isDoor(right) && right!.hinges === 'left');
  if (hinged) return `hinge_${place}`;
  return isDoor(left) || isDoor(right) ? `seal_magnetic_${place}` : `clamp_${place}`;
}

/** Место узла: x в мм, y в долях высоты стекла */
interface Placement {
  key: string;
  qty: number;
  points: Point[];
}

/** Узлы на краях у стены и на стыках */
function jointPlacements({ panels, left, right, angles }: Scheme, view: SchemeGeometry) {
  const placements: Placement[] = [];
  for (let i = 0; i <= panels.length; i++) {
    const inner = i > 0 && i < panels.length;
    if (!inner && (i === 0 ? left : right) !== 'wall') continue;
    const x = i < panels.length ? view.panels[i].x : view.end;
    const key = jointSlot(panels[i - 1], panels[i], inner ? String(angles[i - 1] || 180) : 'wall');
    placements.push(
      key.startsWith('seal')
        ? { key, qty: 1, points: [[x, 0.35]] }
        : {
            key,
            qty: 2,
            points: [
              [x, 0.13],
              [x, 0.87],
            ],
          }
    );
  }
  return placements;
}

const doorPlacements = (view: SchemeGeometry): Placement[] =>
  view.panels.filter(isDoor).flatMap(({ hinges, x, width }) => [
    {
      key: 'handle',
      qty: 1,
      points: [[hinges === 'left' ? x + width - HANDLE_INSET : x + HANDLE_INSET, 0.52]],
    },
    { key: 'seal_bottom', qty: 1, points: [[x + width / 2, 1]] },
  ]);

/** Штанга стоит над первым неподвижным стеклом */
function rodPlacements({ rod }: Scheme, view: SchemeGeometry): Placement[] {
  const fixed = view.panels.find((panel) => !isDoor(panel));
  if (!rod || !fixed) return [];
  const at = (share: number): Point[] => [[fixed.x + fixed.width * share, -0.035]];
  return [
    { key: 'rod', qty: 1, points: at(0.5) },
    { key: 'rod_fix_glass', qty: 1, points: at(0.97) },
    { key: 'rod_fix_wall', qty: 1, points: at(0.03) },
  ];
}

/** Своя схема в том же виде, что и типовая душевая */
export function schemeToType(catalog: Catalog, scheme: Scheme, glassHeight: string): ShowerType {
  const view = schemeGeometry(scheme, glassHeight);
  const toPercent = ([x, y]: Point): Point => [
    (x / view.viewWidth) * 100,
    ((MARGIN.top + y * view.height) / view.viewHeight) * 100,
  ];
  const placements = [
    ...jointPlacements(scheme, view),
    ...doorPlacements(view),
    ...rodPlacements(scheme, view),
  ];

  const slots = new Map<string, TypeSlot>();
  for (const { key, qty, points } of placements) {
    const slot = slots.get(key) ?? { ...slotSource(catalog, key), slot: key, qty: 0, points: [] };
    slot.qty += qty;
    slot.points.push(...points.map(toPercent));
    slots.set(key, slot);
  }

  return {
    id: 0,
    title: 'Своя схема',
    form_type: null,
    door_type_id: '',
    kits: [],
    slots: [...slots.values()].sort((a, b) => slotRank(a) - slotRank(b)),
    sp: ['', 0, 0, 1, 1, 1, 1],
  };
}
