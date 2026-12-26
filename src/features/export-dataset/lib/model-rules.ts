import { isHinge, type Part } from '@/entities/catalog';

const EXTRUDED_PROFILES = new Set(['profile', 'joint', 'door_stop', 'corner']);

/** Погонная деталь: одинаковый разрез по всей длине */
export const isExtruded = ({ group, type = '' }: Part) =>
  group === 'shower_sealant' ||
  (group === 'shower_profile' && EXTRUDED_PROFILES.has(type)) ||
  type === 'doorstep' ||
  type === 'crossbar';

/** Что должно быть в модели, по виду детали */
export function modelRules(part: Part): string[] {
  if (isHinge(part)) {
    return [
      'Два узла: `door` (часть на двери) и `wall` (неподвижная часть). Начало координат узла `door` лежит на оси вращения, ось вертикальная, Y.',
      'Дверь должна сгибаться и разгибаться поворотом узла `door` на рабочий угол. Детали при этом не пересекаются.',
      'Если ось не указана на чертеже, выбери место сам и напиши, какое.',
    ];
  }
  if (isExtruded(part)) {
    return [
      'Деталь погонная: форма задаётся разрезом, меняется только длина.',
      'Сделай отрезок 100 мм вдоль оси Y с прямыми торцами. Вытягивание равномерное, без скруглений на концах.',
      'Отдельно дай контур разреза в мм: JSON с точками или DXF.',
    ];
  }
  if (part.group === 'shower_kit') {
    return ['Каждая деталь набора отдельным узлом, имя узла совпадает с артикулом.'];
  }
  if (part.group === 'shower_clamp' || part.group === 'shower_handle') {
    return [
      'Если деталь стоит с двух сторон стекла, раздели её на узлы `front` и `back`. Между ними зазор под стекло 8 мм.',
    ];
  }
  return [];
}

const NOUNS: Record<string, string> = {
  shower_open_system: 'hardware for a sliding glass shower door',
  shower_clamp: 'glass clamp bracket',
  shower_handle: 'glass door handle or knob',
  shower_crossbar: 'support bar fitting',
  shower_sealant: 'transparent PVC glass seal strip',
  shower_profile: 'aluminium glass profile',
  shower_doorstep: 'shower threshold',
  shower_kit: 'shower hardware set',
};

/** Запрос для генератора по картинкам */
export function imagePrompt(part: Part) {
  const noun = isHinge(part)
    ? 'shower glass door hinge'
    : (NOUNS[part.group ?? ''] ?? 'glass hardware part');
  const text = [
    `Single product: ${noun}.`,
    part.group === 'shower_sealant'
      ? 'Clear flexible PVC, constant cross-section.'
      : 'Smooth polished metal, crisp machined edges, small chamfers.',
    isExtruded(part) && 'Straight extruded shape, flat cut ends.',
    isHinge(part) && 'Door leaf and wall plate are separate solid parts.',
    'Hard-surface model, accurate proportions as in the photo. No glass panel, no background, no text, no logo.',
  ];
  return `${text.filter(Boolean).join(' ')}\n`;
}
