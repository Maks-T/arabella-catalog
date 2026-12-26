import {
  type Catalog,
  finishName,
  finishOfCode,
  fitsGlass,
} from '@/entities/catalog/@x/specification';
import { glassById } from '@/entities/glass/@x/specification';
import { formatRange } from '@/shared/lib/format';
import type { Note } from '@/shared/lib/note';

import type { Specification } from '../model/types';

/** Из чего собрана спецификация, одной строкой */
export function sourceText(catalog: Catalog, source: Specification['source']) {
  if (!source) return '';
  const glass = [
    `стекло ${source.glass} мм`,
    source.glassType && glassById(source.glassType).short,
  ];
  const look = [`цвет ${finishName(catalog, source.finish)}`, ...glass].filter(Boolean).join(', ');
  const door = `створка ${source.doorWidth} × ${source.doorHeight} мм`;

  const kit = source.kitId && catalog.byId[source.kitId];
  if (kit) return `Комплект ${kit.sku}, ${source.title}, ${look}, ${door}`;
  if (source.typeId === 0) return `Своя схема, ${look}, ${source.title}`;

  const type = catalog.types.find(({ id }) => id === source.typeId);
  if (!type) return '';
  const hasDoor = type.slots.some(({ slot }) => slot.startsWith('hinge'));
  return [type.title, look, hasDoor && door].filter(Boolean).join(', ');
}

/** Замечания к спецификации: свои и сохранённые из набора */
export function checkSpecification(catalog: Catalog, { lines, source }: Specification): Note[] {
  const notes: Note[] = [];
  if (source?.glass) {
    for (const { id } of lines) {
      const part = catalog.byId[id];
      if (fitsGlass(part, source.glass)) continue;
      const range = formatRange(part.glass_mm);
      const text = `${part.sku}: для стекла ${range}, а в наборе ${source.glass} мм.`;
      notes.push({ level: 'error', text });
    }
  }
  const finishes = new Set<string>();
  for (const { code } of lines) {
    const finish = finishOfCode(catalog.finishCodes, code);
    if (finish) finishes.add(finish);
  }
  if (finishes.size > 1) {
    const names = [...finishes].map((finish) => finishName(catalog, finish)).join(', ');
    notes.push({ level: 'warning', text: `В спецификации разные цвета: ${names}.` });
  }
  return [...notes, ...(source?.notes ?? [])];
}
