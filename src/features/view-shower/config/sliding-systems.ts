/** Высоты считаются от верха душевой вниз, а поперёк фасада от оси неподвижного стекла внутрь */

/** Алюминиевый трек-короб, ролики едут внутри */
interface TrackRail {
  kind: 'track';
  /** От наружной стенки до внутренней. Плюс: наружу от неподвижного стекла */
  outer: number;
  inner: number;
  height: number;
}

/** Штанга: полоса 30×10 мм или круглая труба, ролики едут по ней сверху */
interface RodRail {
  kind: 'bar' | 'tube';
  below: number;
  inward: number;
}

export interface SlidingSystem {
  /** Просвет между неподвижным стеклом и створкой */
  gap: number;
  /** На сколько створка и неподвижное стекло шире половины проёма. Вместе это нахлёст */
  wider: { door: number; fixed: number };
  /** Зазор стёкол от верха душевой и от пола */
  door: { below: number; bottom: number };
  fixed: { below: number; bottom: number };
  rail: TrackRail | RodRail;
  /** Ролик: ниже верха створки, от её края, радиус. lower: нижний ролик, который держит снизу */
  roller: { below: number; inset: number; radius: number; lower?: number; hidden?: boolean };
  /** Створка снаружи неподвижного стекла */
  outside?: boolean;
  /** На прямой душевой створка справа */
  doorRight?: boolean;
  /** Угловая с одной створкой: вторая сторона это боковое стекло */
  singleDoor?: boolean;
  /** Трек поворачивает за угол и идёт над боковым стеклом */
  aroundCorner?: boolean;
  handle?: 'knob' | 'bar';
  /** Детали, у которых есть 3D-модель */
  models?: Partial<Record<SlidingPart, string>>;
}

export type SlidingPart =
  | 'roller'
  | 'underRoller'
  | 'railFix'
  | 'stopper'
  | 'corner'
  | 'wall'
  | 'guide'
  | 'knob'
  | 'rail'
  | 'rod';

const BAR_MODELS = {
  railFix: 'A-B-S-002-2',
  stopper: 'A-B-LS-217',
  corner: 'A-B-ST-4204',
  wall: 'A-B-ST-4206',
  guide: 'A-B-LS-220',
  knob: 'A-SF-04S',
  rail: 'A-B-ST-4200-1',
};

/** A-B-S-1: створка и стекло одной высоты, ролик в отверстии створки (стр. 164 PDF) */
const BAR: SlidingSystem = {
  gap: 26,
  wider: { door: 0, fixed: 50 },
  door: { below: 0, bottom: 8 },
  fixed: { below: 0, bottom: 8 },
  rail: { kind: 'bar', below: 61, inward: 14 },
  roller: { below: 30, inset: 80, radius: 19.5 },
  models: BAR_MODELS,
};

/** A-S001 (стр. 156) */
const TRACK: SlidingSystem = {
  gap: 14,
  wider: { door: 0, fixed: 20 },
  door: { below: 0, bottom: 13 },
  fixed: { below: 45, bottom: 2 },
  rail: { kind: 'track', outer: 26, inner: 9, height: 57 },
  roller: { below: 25, inset: 80, radius: 20 },
  doorRight: true,
};
const TRACK_CORNER: SlidingSystem = { ...TRACK, singleDoor: true, aroundCorner: true };

/** A-S001S (стр. 160): трек с крышкой закрывает ролики */
const COVERED_TRACK: SlidingSystem = {
  ...TRACK,
  gap: 15,
  door: { below: 8, bottom: 13 },
  fixed: { below: 50, bottom: 2 },
  rail: { kind: 'track', outer: 26, inner: 39, height: 60 },
  roller: { below: 20, inset: 150, radius: 20, hidden: true },
};

/** A-AL8620A (стр. 170): каретка и доводчик спрятаны в треке */
const SOFT_TRACK: SlidingSystem = {
  gap: 12,
  wider: { door: 50, fixed: 0 },
  door: { below: 27, bottom: 10 },
  fixed: { below: 51, bottom: 2 },
  rail: { kind: 'track', outer: 8, inner: 53, height: 54 },
  roller: { below: 0, inset: 80, radius: 0, hidden: true },
  handle: 'bar',
};

/** A-BX-3100 (стр. 173) */
const BOX_TRACK: SlidingSystem = {
  gap: 11,
  wider: { door: 0, fixed: 50 },
  door: { below: 28, bottom: 12 },
  fixed: { below: 40, bottom: 8 },
  rail: { kind: 'track', outer: 7, inner: 45, height: 48 },
  roller: { below: 0, inset: 80, radius: 0, hidden: true },
};

/** Размеры сняты с разрезов в PDF. Проекты без записи 3D-вида не имеют */
export const SLIDING_SYSTEMS: Partial<Record<string, SlidingSystem>> = {
  'A-S001-180': TRACK,
  'A-S001S-180': COVERED_TRACK,
  'A-B-EN-180': TRACK,
  'A-S001-90': TRACK_CORNER,
  'A-S001S-90': COVERED_TRACK,
  'A-B-EN-90': TRACK_CORNER,
  'A-SF180-P1': {
    gap: 13,
    wider: { door: 20, fixed: 0 },
    door: { below: 43, bottom: 7 },
    fixed: { below: 18, bottom: 2 },
    rail: { kind: 'track', outer: 44, inner: 11, height: 45 },
    roller: { below: 20, inset: 80, radius: 17 },
    outside: true,
  },
  'A-AL8620A-M01.1': SOFT_TRACK,
  'A-AL8620A-M01.2': { ...SOFT_TRACK, singleDoor: true },
  'A-AL8620A-M01.3': SOFT_TRACK,
  'A-BX-3100.Set-1': BOX_TRACK,
  'A-BX-3100.Set-2': BOX_TRACK,
  'A-BX-3100.Set-3': BOX_TRACK,
  'A-BX-3100.Set-4': { ...BOX_TRACK, singleDoor: true },
  'A-B-S-1': {
    ...BAR,
    models: { ...BAR_MODELS, roller: 'A-B-S-002-1', stopper: 'A-B-LS-216', rod: 'A-B-LS-233' },
  },
  'A-B-S-2-p165': {
    ...BAR,
    models: { ...BAR_MODELS, roller: 'A-B-S-002-1', underRoller: 'A-B-S-002-3' },
  },
  'A-B-S-4': {
    ...BAR,
    gap: 12,
    door: { below: 83, bottom: 8 },
    rail: { kind: 'bar', below: 60, inward: 15 },
    roller: { below: 0, inset: 80, radius: 21.5 },
    models: { ...BAR_MODELS, roller: 'A-B-S-004-1' },
  },
  'A-B-S-5': {
    ...BAR,
    gap: 15,
    door: { below: 123, bottom: 8 },
    rail: { kind: 'bar', below: 100, inward: 23 },
    roller: { below: 0, inset: 100, radius: 27.5 },
    models: { ...BAR_MODELS, roller: 'A-B-S-005-1', railFix: 'A-B-S-005-3' },
  },
  // Отдельных карточек у деталей этих комплектов в PDF нет, они рисуются простыми формами
  'A-B-S-2-866A-p166': {
    ...BAR,
    gap: 33,
    wider: { door: 60, fixed: 0 },
    rail: { kind: 'bar', below: 61, inward: 16 },
    roller: { below: 29, inset: 130, radius: 19.5, lower: 81 },
    doorRight: true,
    models: undefined,
  },
  'A-SF90-H': {
    ...BAR,
    gap: 37,
    wider: { door: 0, fixed: 0 },
    rail: { kind: 'tube', below: 86, inward: 22 },
    roller: { below: 50, inset: 70, radius: 23.5, lower: 122 },
    models: { knob: 'A-SF-04S' },
  },
  'A-SF90-S': {
    ...BAR,
    gap: 20,
    wider: { door: 0, fixed: 10 },
    door: { below: 60, bottom: 8 },
    fixed: { below: 63, bottom: 8 },
    rail: { kind: 'tube', below: 30, inward: 0 },
    roller: { below: -48, inset: 100, radius: 18, lower: 38 },
    models: { knob: 'A-SF-04S' },
  },
};
