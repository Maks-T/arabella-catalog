import { codeOfFinish, fitsGlass, matchesFinish, type Part } from '@/entities/catalog/@x/assembly';
import { formatRange } from '@/shared/lib/format';
import type { Note } from '@/shared/lib/note';

import type { AssemblyInput, PlanItem } from '../model/types';

import { baseType, extraParts, isHingeSlot, isOwnScheme, isSealSlot, widestDoor } from './plan';
import { schemeErrors } from './scheme-errors';

const error = (text: string): Note => ({ level: 'error', text });
const warning = (text: string): Note => ({ level: 'warning', text });

/** Узлы, где толщина стекла не важна */
const GLASS_FREE_SLOTS = new Set(['rod', 'rod_fix_wall']);

function checkHinge(item: PlanItem, part: Part): Note[] {
  const notes: Note[] = [];
  if (item.overloaded) {
    const extra = item.qty > item.slot.qty;
    const hint = extra ? ' Нагрузку для трёх и более петель каталог не указывает.' : '';
    const text = `${part.sku} держит ${part.max_door_weight_kg} кг, а нужно ${item.load.toFixed(0)} кг.${hint}`;
    notes.push(extra ? warning(text) : error(text));
  }
  if (!part.max_door_weight_kg) {
    notes.push(warning(`${part.sku}: допустимый вес двери в каталоге не указан.`));
  }
  return notes;
}

function checkSealLength(input: AssemblyInput, { slot }: PlanItem, part: Part): Note[] {
  if (!isSealSlot(slot) || !part.lengths_mm) return [];
  const longest = Math.max(...part.lengths_mm);
  const needed = slot.slot.startsWith('seal_magnetic')
    ? Number(input.config.doorHeight)
    : widestDoor(input);
  if (longest >= needed) return [];
  return [error(`${part.sku}: самая большая длина ${longest} мм, а нужно ${needed} мм.`)];
}

function checkItem(input: AssemblyInput, item: PlanItem): Note[] {
  const { slot, part, qty } = item;
  if (item.skipped) {
    const text = `${slot.label}: узел исключён из набора.`;
    return [slot.recommended ? warning(text) : error(text)];
  }
  if (!part) {
    const { glass } = input.config;
    return [
      error(
        `${slot.label}: нет детали в этом цвете и для стекла ${glass} мм. Поменяйте цвет или толщину.`
      ),
    ];
  }
  const notes: Note[] = [];
  if (item.replaced && item.replaced.id !== part.id) {
    notes.push(
      warning(
        `${item.replaced.sku} больше не подходит по цвету, стеклу или весу, вместо неё стоит ${part.sku}.`
      )
    );
  }
  if (qty < slot.qty) {
    const text = `${slot.label}: ${qty} шт., а по схеме нужно ${slot.qty}.`;
    notes.push(isHingeSlot(slot) ? error(text) : warning(text));
  }
  if (isHingeSlot(slot)) notes.push(...checkHinge(item, part));
  if (!part.glass_mm && !part.glass_options && !GLASS_FREE_SLOTS.has(slot.slot)) {
    notes.push(warning(`${part.sku}: толщина стекла в каталоге не указана.`));
  }
  return [...notes, ...checkSealLength(input, item, part)];
}

function checkExtras(input: AssemblyInput): Note[] {
  const { glass, finish } = input.config;
  const notes: Note[] = [];
  for (const { id } of extraParts(input)) {
    const part = input.catalog.byId[id];
    if (!fitsGlass(part, glass)) {
      const range = formatRange(part.glass_mm);
      notes.push(error(`${part.sku}: для стекла ${range}, а выбрано ${glass} мм.`));
    }
    if (!matchesFinish(part, finish)) {
      notes.push(warning(`${part.sku}: в выбранном цвете в каталоге нет.`));
    }
  }
  return notes;
}

function checkFinishCodes({ catalog, config }: AssemblyInput, plan: PlanItem[]): Note[] {
  const codes = new Set<string>();
  for (const { part, skipped } of plan) {
    const code = part && !skipped && codeOfFinish(catalog.finishCodes, part, config.finish);
    if (code) codes.add(code);
  }
  if (codes.size < 2) return [];
  const list = [...codes].join(', ');
  return [
    warning(`У деталей одного цвета разные коды покрытия: ${list}. Сверьте оттенок у поставщика.`),
  ];
}

/** Замечания к набору конструктора */
export function checkAssembly(input: AssemblyInput, plan: PlanItem[]): Note[] {
  const notes: Note[] = [];
  const hasDoor = plan.some(({ slot }) => isHingeSlot(slot));
  if (hasDoor && !(widestDoor(input) > 0 && Number(input.config.doorHeight) > 0)) {
    notes.push(error('Укажите ширину и высоту створки, без них не посчитать вес.'));
  }
  for (const item of plan) {
    const node = { slot: item.slot.slot, number: item.number };
    notes.push(...checkItem(input, item).map((note) => ({ ...note, node })));
  }
  notes.push(...checkExtras(input));
  if (isOwnScheme(input)) notes.push(...schemeErrors(input.assembly.scheme).map(error));
  notes.push(...checkFinishCodes(input, plan));
  if (!isOwnScheme(input) && baseType(input).title.includes('Радиус')) {
    notes.push(
      warning(
        'Для гнутого стекла проверьте петли отдельно: в каталоге на радиус рассчитана A-SF-02B.'
      )
    );
  }
  return notes;
}
