import { create } from 'zustand';

import type { Catalog, Part } from '@/entities/catalog/@x/part';

/** Цвет, выбранный кружочком у детали. Живёт до перезагрузки страницы */
export const useFinishChoice = create<Partial<Record<string, string>>>(() => ({}));

export const chooseFinish = (partId: string, finish: string) =>
  useFinishChoice.setState({ [partId]: finish });

const NO_FINISHES: string[] = [];

/** Цвета, между которыми можно переключаться: нужны картинки с 3D-модели */
export const switchableFinishes = (catalog: Catalog, part: Part) =>
  catalog.models[part.id]?.pic && (part.furniture_type_ids?.length ?? 0) > 1
    ? part.furniture_type_ids!
    : NO_FINISHES;

export function defaultFinish(part: Part) {
  const finishes = part.furniture_type_ids ?? NO_FINISHES;
  return finishes.includes('chrome') ? 'chrome' : finishes[0];
}

export function usePartFinish(part: Part) {
  const chosen = useFinishChoice((state) => state[part.id]);
  return chosen ?? defaultFinish(part);
}
