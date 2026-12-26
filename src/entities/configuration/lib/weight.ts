import type { Configuration } from '../model/configuration-store';

/** Квадратный метр стекла толщиной 1 мм весит 2,5 кг */
const GLASS_KG = 2.5;

export function doorWeight({ doorHeight, glass }: Configuration, width: number | string) {
  const area = ((Number(width) || 0) * (Number(doorHeight) || 0)) / 1e6;
  return area * Number(glass) * GLASS_KG;
}
