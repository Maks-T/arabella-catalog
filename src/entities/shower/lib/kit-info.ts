import type { Catalog, KitComponent, KitForm, Part } from '@/entities/catalog/@x/shower';
import { formatRange } from '@/shared/lib/format';
import { normalize } from '@/shared/lib/search';

export const FORM_TITLES: Record<KitForm, string> = {
  set: 'Набор фурнитуры',
  corner: 'Угловая',
  line: 'Прямая',
  door: 'Распашная',
  ushaped: 'П-образная',
};

const largestSide = (sides?: string) =>
  sides ? Math.max(...(sides.match(/\d+/g) ?? []).map(Number)) : 0;

/** Предел ширины для схемы, 0: в каталоге не указан */
export function maxKitWidth(kit: Part, form: KitForm) {
  const limits = kit.kit?.limits ?? {};
  if (form === 'door') return 0;
  return (form === 'corner' && largestSide(limits.sides)) || limits.width_max_mm || 0;
}

/** Ограничения проекта одной строкой */
export function kitLimitsText(kit: Part, form: KitForm) {
  const limits = kit.kit?.limits ?? {};
  const width =
    form === 'corner' && limits.sides
      ? `стороны ${limits.sides.replaceAll('x', '×')} мм`
      : limits.width_max_mm && `ширина до ${limits.width_max_mm} мм`;
  return [
    limits.height_max_mm && `высота до ${limits.height_max_mm} мм`,
    limits.door_width_max_mm && `дверь до ${limits.door_width_max_mm} мм шириной`,
    width,
    kit.glass_mm && `стекло ${formatRange(kit.glass_mm)}`,
    kit.max_door_weight_kg && `дверь до ${kit.max_door_weight_kg} кг`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Готовая душевая из каталога, собранная на этом комплекте */
export const readyShowerOf = (catalog: Catalog, kit: { id: string; form: string }) =>
  catalog.showers.find((shower) => shower.kit_id === kit.id && shower.form === kit.form);

/** Фото детали комплекта: своё в карточке комплекта или из карточки детали */
export function componentPhoto(catalog: Catalog, kit: Part, component: KitComponent) {
  const sku = normalize((component.sku ?? '').replace(/\(.*/, ''));
  const own = sku && kit.ex.find(([label]) => label && normalize(label) === sku);
  if (own) return own[1];
  return component.item_id ? catalog.byId[component.item_id].th : null;
}
