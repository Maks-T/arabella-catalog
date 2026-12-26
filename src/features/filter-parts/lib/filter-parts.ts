import {
  type Catalog,
  fitsGlass,
  groupById,
  hasFinish,
  type Part,
  typeLabel,
} from '@/entities/catalog';
import { searchWords } from '@/shared/lib/search';

import type { PartFilter } from '../model/filter-store';

/** Поиск идёт по всему каталогу, группа при нём не учитывается */
function matchesPlace(catalog: Catalog, part: Part, { query, group }: PartFilter) {
  if (!query) return groupById(group).includes(part);
  return searchWords(query).every((word) => catalog.searchIndex[part.id].includes(word));
}

const matchesModel = (catalog: Catalog, part: Part, { model }: PartFilter) =>
  model === 'any' || (model === 'with') === part.id in catalog.models;

const anyOf = (selected: string[], matches: (value: string) => boolean) =>
  !selected.length || selected.some(matches);

const matchesFields = (catalog: Catalog, part: Part, filter: PartFilter) =>
  anyOf(filter.finish, (finish) => hasFinish(part, finish)) &&
  anyOf(filter.glass, (glass) => !!part.glass_mm && fitsGlass(part, glass)) &&
  anyOf(filter.mount, (mount) => part.mount === mount) &&
  anyOf(filter.angle, (angle) => part.angle === Number(angle)) &&
  anyOf(filter.type, (type) => typeLabel(part, catalog.typeLabels) === type) &&
  anyOf(filter.feature, (feature) => !!part.features?.includes(feature));

export const filterParts = (catalog: Catalog, filter: PartFilter) =>
  catalog.parts.filter(
    (part) =>
      matchesModel(catalog, part, filter) &&
      matchesPlace(catalog, part, filter) &&
      matchesFields(catalog, part, filter)
  );

const sortedUnique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();

/** Отмеченное остаётся в списке, даже если под остальные фильтры не подходит */
const choices = (values: string[], selected: string[]) => sortedUnique([...values, ...selected]);

/** Значения групп «Тип» и «Особенность» среди деталей, подходящих по остальным фильтрам */
export const filterChoices = (catalog: Catalog, filter: PartFilter) => ({
  types: choices(
    filterParts(catalog, { ...filter, type: [] }).map((part) =>
      typeLabel(part, catalog.typeLabels)
    ),
    filter.type
  ),
  features: choices(
    filterParts(catalog, { ...filter, feature: [] }).flatMap((part) => part.features ?? []),
    filter.feature
  ),
});
