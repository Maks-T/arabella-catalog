import { CATEGORIES, type Fixture, labelOf } from '@/entities/fixture';
import { normalize, searchWords } from '@/shared/lib/search';

import type { FixtureFilter, ListField } from '../model/filter-store';

const valuesOf = (fixture: Fixture, field: ListField): readonly string[] => {
  if (field === 'finish') return fixture.finishes;
  const value = fixture[field];
  return value ? [value] : [];
};

const matchesField = (fixture: Fixture, field: ListField, selected: readonly string[]) =>
  !selected.length || valuesOf(fixture, field).some((value) => selected.includes(value));

const searchText = ({ name, category, size, brand = '', sku = '' }: Fixture) =>
  normalize([name, labelOf(CATEGORIES, category), size, brand, sku].join(' '));

export const filterFixtures = (
  fixtures: Fixture[],
  { query, category, mount, shape, finish }: FixtureFilter
) =>
  fixtures.filter(
    (fixture) =>
      matchesField(fixture, 'category', category) &&
      matchesField(fixture, 'mount', mount) &&
      matchesField(fixture, 'shape', shape) &&
      matchesField(fixture, 'finish', finish) &&
      searchWords(query).every((word) => searchText(fixture).includes(word))
  );

/** Значения группы, которые что-то найдут при остальных фильтрах. Отмеченное не пропадает */
export function availableValues(fixtures: Fixture[], filter: FixtureFilter, field: ListField) {
  const rest = filterFixtures(fixtures, { ...filter, [field]: [] });
  return new Set([...filter[field], ...rest.flatMap((fixture) => valuesOf(fixture, field))]);
}
