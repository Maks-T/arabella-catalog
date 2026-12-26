import { type Catalog, groupById, typeLabel } from '@/entities/catalog';
import { currentHash, formatHash, type RouteParams, writeHash } from '@/shared/lib/hash-route';

import { ANGLES, GLASS, MOUNTS } from './field-options';
import {
  EMPTY_FILTER,
  FIELD_NAMES,
  type FieldName,
  type PartFilter,
  setFilter,
  usePartFilter,
} from './filter-store';

export const PARTS_HASH = 'catalog';

const MODEL_PARAMS = { any: [], with: ['yes'], without: ['no'] } as const;

/** Адрес раздела «Детали» с выбранными фильтрами */
export const partsHash = (filter: PartFilter) =>
  formatHash(PARTS_HASH, {
    group: filter.group === EMPTY_FILTER.group ? [] : [filter.group],
    ...Object.fromEntries(FIELD_NAMES.map((name) => [name, filter[name]])),
    '3d': MODEL_PARAMS[filter.model],
    q: filter.query ? [filter.query] : [],
  });

/** Меняет фильтр и адрес. Набор текста в поиске не добавляет шагов кнопке «Назад» */
export function updateFilter(change: Partial<PartFilter>, mode: 'push' | 'replace' = 'push') {
  setFilter(change);
  if (currentHash() === PARTS_HASH) writeHash(partsHash(usePartFilter.getState()), mode);
}

export const resetFilter = () => {
  const { group } = usePartFilter.getState();
  updateFilter({ ...EMPTY_FILTER, group });
};

/** «Тип» и «Особенность» у каждого раздела свои */
export const selectGroup = (group: string) =>
  updateFilter({ group, query: '', type: [], feature: [] });

const knownValues = ({ parts, finishes, typeLabels }: Catalog): Record<FieldName, Set<string>> => ({
  finish: new Set(Object.keys(finishes)),
  glass: new Set(GLASS.map(([value]) => value)),
  mount: new Set(MOUNTS.map(([value]) => value)),
  angle: new Set(ANGLES.map(([value]) => value)),
  type: new Set(parts.map((part) => typeLabel(part, typeLabels))),
  feature: new Set(parts.flatMap(({ features }) => features ?? [])),
});

/** Фильтр из адреса. Незнакомые значения отбрасываются */
export function readFilter(catalog: Catalog, params: RouteParams): PartFilter {
  const known = knownValues(catalog);
  const fields = Object.fromEntries(
    FIELD_NAMES.map((name) => [
      name,
      (params[name] ?? []).filter((value) => known[name].has(value)),
    ])
  ) as Record<FieldName, string[]>;
  const model = params['3d']?.[0];
  return {
    ...fields,
    group: groupById(params.group?.[0] ?? '').id,
    query: params.q?.join(',') ?? '',
    model: (model === 'yes' && 'with') || (model === 'no' && 'without') || 'any',
  };
}

export const applyParams = (catalog: Catalog, params: RouteParams) =>
  setFilter(readFilter(catalog, params));
