import { GLASSES } from '../config/glasses';
import type { Glass } from '../model/types';

/** Незнакомый код из старой ссылки или хранилища заменяет обычное прозрачное стекло */
export const glassById = (id: string) => GLASSES.find((glass) => glass.id === id) ?? GLASSES[0];

export const glassPicture = ({ id }: Glass) => `glass/${id}.webp`;

/** «6, 8 и 10 мм» */
export function thicknessText({ thickness }: Glass) {
  const last = thickness.at(-1);
  return `${thickness.slice(0, -1).join(', ')} и ${last} мм`;
}

export const hasThickness = ({ thickness }: Glass, mm: string) => thickness.includes(Number(mm));
