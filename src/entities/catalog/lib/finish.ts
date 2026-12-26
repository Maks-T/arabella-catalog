import { lowerFirst } from '@/shared/lib/format';

import type { Catalog, Part } from '../model/types';

type Codes = Catalog['finishCodes'];

export const hasFinish = (part: Part, finish: string) =>
  !!part.furniture_type_ids?.includes(finish);

/** Подходит по цвету или цвета не имеет */
export const matchesFinish = (part: Part, finish: string) =>
  !part.furniture_type_ids?.length || part.furniture_type_ids.includes(finish);

/** Цвет по коду покрытия поставщика */
export const finishOfCode = (codes: Codes, code: string) =>
  codes.find((item) => item.code === code)?.furniture_type_id ?? undefined;

/** Код покрытия, в котором деталь есть в этом цвете */
export const codeOfFinish = (codes: Codes, part: Part, finish: string) =>
  part.finishes?.find((code) => finishOfCode(codes, code) === finish) ?? '';

export function finishTitle(codes: Codes, code: string) {
  const found = codes.find((item) => item.code === code);
  return found && found.name !== code ? `${code}, ${lowerFirst(found.name)}` : code;
}

export const finishName = (catalog: Catalog, finish: string) =>
  catalog.finishes[finish][0].toLowerCase();
