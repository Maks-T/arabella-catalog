import {
  type Catalog,
  finishName,
  fitsGlass,
  hasFinish,
  type KitForm,
  type Part,
} from '@/entities/catalog/@x/shower';
import { type Configuration, doorWeight } from '@/entities/configuration/@x/shower';
import { formatRange } from '@/shared/lib/format';
import type { Note } from '@/shared/lib/note';

import { maxKitWidth } from './kit-info';

const error = (text: string): Note => ({ level: 'error', text });
const warning = (text: string): Note => ({ level: 'warning', text });

function checkWeight(kit: Part, config: Configuration): Note[] {
  if (!(Number(config.doorWidth) > 0 && Number(config.doorHeight) > 0)) {
    return [error('Укажите ширину и высоту створки, без них не посчитать вес.')];
  }
  const limit = kit.max_door_weight_kg;
  if (!limit) return [warning('Допустимый вес двери в каталоге не указан.')];
  const weight = doorWeight(config, config.doorWidth);
  if (weight <= limit) return [];
  return [error(`Створка весит около ${weight.toFixed(0)} кг, комплект держит до ${limit} кг.`)];
}

function checkSize(kit: Part, { doorWidth, doorHeight }: Configuration): Note[] {
  const { door_width_max_mm, door_height_max_mm, height_max_mm } = kit.kit?.limits ?? {};
  const notes: Note[] = [];
  if (door_width_max_mm && Number(doorWidth) > door_width_max_mm) {
    notes.push(error(`Ширина двери до ${door_width_max_mm} мм, а выбрано ${doorWidth} мм.`));
  }
  const height = door_height_max_mm ?? height_max_mm;
  if (height && Number(doorHeight) > height) {
    const what = door_height_max_mm ? 'двери' : 'душевой';
    notes.push(error(`Высота ${what} до ${height} мм, а створка ${doorHeight} мм.`));
  }
  return notes;
}

/** Подходит ли проект из PDF под выбранные цвет, стекло и створку */
export function checkKit(
  catalog: Catalog,
  { part, form }: { part: Part; form: KitForm },
  config: Configuration
): Note[] {
  const notes: Note[] = [];
  if (!hasFinish(part, config.finish)) {
    const available = (part.furniture_type_ids ?? []).map((id) => finishName(catalog, id));
    notes.push(error(`В этом цвете комплекта нет, есть: ${available.join(', ')}.`));
  }
  if (!fitsGlass(part, config.glass)) {
    const range = formatRange(part.glass_mm);
    notes.push(error(`Комплект для стекла ${range}, а выбрано ${config.glass} мм.`));
  }
  notes.push(...checkWeight(part, config), ...checkSize(part, config));
  if (!maxKitWidth(part, form) && form !== 'door') {
    notes.push(warning('Предел ширины душевой в каталоге не указан.'));
  }
  return notes;
}
