import { formatRange } from '@/shared/lib/format';

import type { Catalog, Part } from '../model/types';

/** Вид детали словами */
export function typeLabel(part: Part, labels: Catalog['typeLabels']) {
  if (!part.type) return '';
  if (part.group === 'shower_sealant' && part.type === 'hinge') return 'Притвор';
  if (part.group === 'shower_kit' && part.type === 'sliding') return 'Раздвижная';
  return labels[part.type];
}

/** Главное о детали одной строкой */
export const partSummary = (part: Part) =>
  [
    part.glass_mm && `стекло ${formatRange(part.glass_mm)}`,
    part.max_door_weight_kg && `дверь до ${part.max_door_weight_kg} кг`,
    part.rod_size && `штанга ${part.rod_size.replace('x', '×')}`,
  ]
    .filter(Boolean)
    .join(', ');
