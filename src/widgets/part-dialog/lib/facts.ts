import { type Catalog, type Part, typeLabel } from '@/entities/catalog';
import { formatRange, lowerFirst } from '@/shared/lib/format';

const MOUNTS: Record<string, string> = {
  'glass-wall': 'стекло-стена',
  'glass-glass': 'стекло-стекло',
  'glass-glass-glass': 'три стекла',
};
const ROD_SHAPES: Record<string, string> = {
  round: 'круглая',
  square: 'квадратная',
  rect: 'прямоугольная',
};
const SEAL_COLORS: Record<string, string> = {
  transparent: 'прозрачный',
  black: 'чёрный матовый',
};

type Value = string | number | false | null | undefined;

const mm = (value: Value) => value && `${value} мм`;
const upTo = (value: Value, unit: string) => value && `до ${value} ${unit}`;
const list = (values?: (string | number)[]) => values?.join(', ');

function glassText(part: Part) {
  const options = part.group === 'shower_sealant' ? part.glass_options : undefined;
  return options?.length ? mm(list(options)) : formatRange(part.glass_mm);
}

function finishText({ finishCodes }: Catalog, code: string) {
  const found = finishCodes.find((item) => item.code === code);
  // PVD: способ нанесения, а не цвет, расшифровка только запутает
  if (!found || found.name === code || code === 'PVD') return code;
  return `${code} (${lowerFirst(found.name)})`;
}

function rodText({ rod_shape, rod_size }: Part) {
  if (!rod_shape) return '';
  return [ROD_SHAPES[rod_shape], mm(rod_size?.replace('x', '×'))].filter(Boolean).join(', ');
}

function weightText(part: Part) {
  const weight = upTo(part.max_door_weight_kg, 'кг');
  const isPair = part.type === 'hinge' && part.group === 'shower_open_system';
  return weight && isPair ? `${weight} на две петли` : weight;
}

function kitFacts({ kit }: Part): [string, Value][] {
  const limits = kit?.limits ?? {};
  return [
    ['Высота душевой', upTo(limits.height_max_mm, 'мм')],
    [
      'Ширина',
      limits.width_options_mm ? mm(list(limits.width_options_mm)) : upTo(limits.width_max_mm, 'мм'),
    ],
    ['Стороны угловой', mm(limits.sides?.replaceAll('x', '×'))],
    [
      'Дверь',
      limits.door_width_max_mm &&
        `до ${limits.door_width_max_mm} × ${limits.door_height_max_mm} мм`,
    ],
  ];
}

/** Характеристики детали, пустые не попадают */
export function partFacts(catalog: Catalog, part: Part): [label: string, value: string][] {
  const facts: [string, Value][] = [
    ['Тип', typeLabel(part, catalog.typeLabels)],
    ['Соединение', part.mount && MOUNTS[part.mount]],
    ['Угол', part.angle && `${part.angle}°`],
    ['Толщина стекла', glassText(part)],
    ['Вес двери', weightText(part)],
    ['Материал', part.material],
    ['Покрытия', list(part.finishes?.map((code) => finishText(catalog, code)))],
    ['Штанга', rodText(part)],
    ['Длины', mm(list(part.lengths_mm))],
    ['Цвет уплотнителя', list(part.seal_colors?.map((color) => SEAL_COLORS[color]))],
    ['Зазор', mm(part.gap_mm)],
    ['Размеры', list(part.sizes)],
    ['Отверстие в стекле', mm(part.hole_in_glass_mm)],
    ['Отверстия в вырезе', part.cutout_holes_mm && `Ø ${list(part.cutout_holes_mm)} мм`],
    ['Особенности', list(part.features)],
    ...kitFacts(part),
    ['Раздел каталога', part.section],
    ['Страница', `${part.pdf_page} в PDF, на печатной странице номер ${part.catalog_page}`],
  ];
  return facts.filter(([, value]) => value).map(([label, value]) => [label, String(value)]);
}
