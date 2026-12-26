import type { FixtureCategory, FixtureMount, FixtureShape } from '../model/types';

export const CATEGORIES: readonly (readonly [FixtureCategory, string])[] = [
  ['shower', 'Душ'],
  ['drain', 'Трапы и поддоны'],
  ['bath', 'Ванны'],
  ['toilet', 'Унитазы'],
  ['sink', 'Раковины'],
  ['accessory', 'Аксессуары'],
];

export const FIXTURE_MOUNTS: readonly (readonly [FixtureMount, string])[] = [
  ['wall', 'На стену'],
  ['floor', 'На пол'],
  ['top', 'На столешницу или раковину'],
  ['builtin', 'Встроенная'],
  ['ceiling', 'На потолок'],
];

export const SHAPES: readonly (readonly [FixtureShape, string])[] = [
  ['round', 'Круглая, овальная'],
  ['square', 'Прямоугольная'],
];

export const labelOf = (options: readonly (readonly [string, string])[], id?: string) =>
  options.find(([value]) => value === id)?.[1];
