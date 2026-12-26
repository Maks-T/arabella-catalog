import type { Catalog } from '@/entities/catalog';
import { FIXTURE_MOUNTS, labelOf, SHAPES } from '@/entities/fixture';
import type { ActiveFilter } from '@/shared/ui';

import { type FixtureFilter, updateFixtureFilter } from '../model/filter-store';

const FIELDS = ['mount', 'shape', 'finish'] as const;

/** Выбранное кнопками над списком. Раздел виден в ряду сверху и сюда не попадает */
export function activeFixtureFilters(
  finishes: Catalog['finishes'],
  filter: FixtureFilter
): ActiveFilter[] {
  const labels = {
    mount: (id: string) => labelOf(FIXTURE_MOUNTS, id),
    shape: (id: string) => labelOf(SHAPES, id),
    finish: (id: string) => finishes[id]?.[0],
  };
  const active: ActiveFilter[] = FIELDS.flatMap((field) =>
    filter[field].map((value) => ({
      key: `${field}-${value}`,
      label: labels[field](value) ?? value,
      onRemove: () =>
        updateFixtureFilter({ [field]: filter[field].filter((item) => item !== value) }),
    }))
  );
  if (filter.query) {
    active.push({
      key: 'query',
      label: `«${filter.query}»`,
      onRemove: () => updateFixtureFilter({ query: '' }),
    });
  }
  return active;
}
