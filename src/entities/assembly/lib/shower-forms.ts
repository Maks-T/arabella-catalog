import type { Panel } from '../model/types';

/** Стекло на плане. Стёкла идут цепочкой слева направо, если стоять снаружи */
export interface FormPanel {
  kind: Panel['kind'];
  /** Ширина в мм. У створок её задаёт пользователь */
  width: number;
  hinges?: Panel['hinges'];
  /** Гнутое стекло: на сколько градусов оно поворачивает */
  arc?: number;
  /** Вторая створка гармошки, висит на соседней */
  folded?: boolean;
  /** Стекло стоит на борту ванны */
  onBath?: boolean;
}

export type WallName = 'left' | 'back' | 'right';

/** Штанга от точки на стекле до стены, другой точки или стены наискосок */
export interface FormRod {
  /** Номер стекла и доля его ширины. Отрицательный номер считается с конца */
  from: [panel: number, share: number];
  to: [panel: number, share: number] | 'back' | 'left' | 'back-diagonal' | 'left-diagonal';
}

export interface ShowerForm {
  panels: FormPanel[];
  /** Углы стыков, на один меньше, чем стёкол */
  angles: number[];
  walls: WallName[];
  /** Стена, у которой начинается и кончается цепочка */
  start: 'wall' | 'free';
  end: 'wall' | 'free';
  /** Куда идёт первое стекло: вдоль фасада или от задней стены к нему */
  from: 'left' | 'back';
  rods: FormRod[];
  bath?: boolean;
}

const NARROW = 300;
const SIDE = 900;
const PARTITION = 1000;

const fixed = (width = NARROW): FormPanel => ({ kind: 'fixed', width });
const side = (extra: Partial<FormPanel> = {}): FormPanel => ({ ...fixed(SIDE), ...extra });

const NICHE: WallName[] = ['left', 'back', 'right'];
const CORNER: WallName[] = ['left', 'back'];

const form = (
  panels: FormPanel[],
  angles: number[],
  walls: WallName[],
  extra: Partial<ShowerForm> = {}
): ShowerForm => ({
  panels,
  angles,
  walls,
  start: 'wall',
  end: 'wall',
  from: walls.includes('left') ? 'left' : 'back',
  rods: [],
  ...extra,
});

/** Планы 22 типовых душевых со схем need_type_showers */
export function typicalForm(typeId: number, doorWidth: number): ShowerForm | undefined {
  const left = (extra: Partial<FormPanel> = {}): FormPanel => ({
    kind: 'door',
    width: doorWidth,
    hinges: 'left',
    ...extra,
  });
  const right = (extra: Partial<FormPanel> = {}) => left({ hinges: 'right', ...extra });
  const folded = { folded: true };
  const frontRod: FormRod = { from: [0, 0.93], to: [-1, 0.07] };
  const wallRod: FormRod = { from: [-1, 0.07], to: 'left' };

  const forms: Record<number, () => ShowerForm> = {
    1: () =>
      form([side(), fixed(), left(), fixed(), side()], [90, 180, 180, 90], ['back'], {
        rods: [{ from: [1, 0.6], to: [3, 0.4] }],
      }),
    2: () =>
      form([fixed(), left(), fixed(), side()], [180, 180, 90], CORNER, {
        rods: [{ from: [2, 0.5], to: 'back' }],
      }),
    3: () => form([left(), fixed(), side()], [180, 90], CORNER),
    4: () => form([side(), left(), right(), side()], [90, 180, 90], ['back'], { rods: [frontRod] }),
    5: () => form([left(), left(folded), right(folded), right()], [180, 180, 180], NICHE),
    6: () => form([left(), fixed()], [180], NICHE),
    7: () => form([left(), right()], [180], NICHE),
    8: () =>
      form([fixed(), left({ arc: 90 }), fixed()], [180, 180], CORNER, {
        rods: [{ from: [0, 0.8], to: 'left-diagonal' }],
      }),
    9: () =>
      form([fixed(), left(), right(), fixed()], [135, 180, 135], CORNER, {
        rods: [{ from: [0, 0.75], to: [-1, 0.25] }],
      }),
    10: () => form([fixed(), left(), fixed()], [180, 180], NICHE),
    11: () =>
      form([fixed(), right(), fixed()], [135, 135], CORNER, {
        rods: [{ from: [-1, 0.2], to: 'back-diagonal' }],
      }),
    12: () => form([left(), side()], [90], CORNER, { rods: [wallRod] }),
    13: () =>
      form([fixed(PARTITION)], [], CORNER, {
        end: 'free',
        rods: [{ from: [0, 0.92], to: 'back' }],
      }),
    14: () =>
      form([fixed(PARTITION)], [], ['back'], {
        start: 'free',
        end: 'free',
        from: 'left',
        rods: [
          { from: [0, 0.08], to: 'back' },
          { from: [0, 0.92], to: 'back' },
        ],
      }),
    15: () => form([left()], [], NICHE),
    16: () =>
      form([side(), fixed(), right(), side()], [90, 180, 90], ['back'], { rods: [frontRod] }),
    17: () => form([fixed(), left(), right(), fixed()], [180, 90, 180], CORNER),
    18: () => form([left(), left(folded)], [180], NICHE),
    19: () => form([left(), fixed(), side({ onBath: true })], [180, 90], CORNER, { bath: true }),
    20: () =>
      form([fixed(), left({ arc: 45 }), right({ arc: 45 }), fixed()], [180, 180, 180], CORNER, {
        rods: [
          { from: [0, 0.8], to: 'left-diagonal' },
          { from: [-1, 0.2], to: 'back-diagonal' },
        ],
      }),
    21: () => form([left(), side({ onBath: true })], [90], CORNER, { bath: true, rods: [wallRod] }),
    22: () => form([fixed(), left(), right(), fixed()], [180, 180, 180], NICHE),
  };
  return forms[typeId]?.();
}
