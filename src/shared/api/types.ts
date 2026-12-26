/** Кусок листа картинок: лист, место и размер на нём, размер всего листа */
export type Sprite = [
  sheet: string,
  x: number,
  y: number,
  width: number,
  height: number,
  sheetWidth: number,
  sheetHeight: number,
];

export type Point = [number, number];

/** Часть разреза погонной детали, контуры в мм */
export interface ProfilePart {
  material?: string;
  outline: Point[];
  holes?: Point[][];
}

export interface Profile {
  parts: ProfilePart[];
}

export type DimensionKind = 'horizontal' | 'vertical' | 'diameter' | 'radius' | 'thread' | 'angle';

/** Числа, напечатанные на чертежах детали */
export type PrintedDimensions = Record<
  string,
  Partial<Record<'drawing' | 'cutout', Partial<Record<DimensionKind, (number | string)[]>>>>
>;
