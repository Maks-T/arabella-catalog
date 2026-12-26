import type { Catalog } from '@/entities/catalog';
import type { ActiveFilter } from '@/shared/ui';

import { ANGLES, GLASS, MODELS, MOUNTS } from '../model/field-options';
import { FIELD_NAMES, type FieldName, type PartFilter } from '../model/filter-store';
import { updateFilter } from '../model/filter-url';

const LABELS: Partial<Record<FieldName, Map<string, string>>> = {
  glass: new Map(GLASS.map(([value, label]) => [value, `Стекло ${label}`])),
  mount: new Map(MOUNTS),
  angle: new Map(ANGLES),
};

/** Выбранное кнопками над списком: нажатие убирает фильтр */
export function activeFilters(catalog: Catalog, filter: PartFilter): ActiveFilter[] {
  const labelOf = (name: FieldName, value: string) =>
    name === 'finish' ? catalog.finishes[value]?.[0] : LABELS[name]?.get(value);

  const active: ActiveFilter[] = FIELD_NAMES.flatMap((name) =>
    filter[name].map((value) => ({
      key: `${name}-${value}`,
      label: labelOf(name, value) ?? value,
      onRemove: () => updateFilter({ [name]: filter[name].filter((item) => item !== value) }),
    }))
  );
  const model = MODELS.find(([id]) => id === filter.model);
  if (model) {
    active.push({ key: 'model', label: model[1], onRemove: () => updateFilter({ model: 'any' }) });
  }
  if (filter.query) {
    active.push({
      key: 'query',
      label: `«${filter.query}»`,
      onRemove: () => updateFilter({ query: '' }),
    });
  }
  return active;
}
