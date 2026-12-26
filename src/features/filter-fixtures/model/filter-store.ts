import { create } from 'zustand';

import { getCatalog } from '@/entities/catalog';
import {
  CATEGORIES,
  type FixtureCategory,
  FIXTURE_MOUNTS,
  forgetFixtureFinishes,
  SHAPES,
} from '@/entities/fixture';
import { currentHash, formatHash, type RouteParams, writeHash } from '@/shared/lib/hash-route';

export const FIXTURES_HASH = 'sanitary';

/** Внутри группы подходит любое из отмеченного, пустая группа не ограничивает */
export interface FixtureFilter {
  category: FixtureCategory[];
  mount: string[];
  shape: string[];
  finish: string[];
  query: string;
}

export const LIST_FIELDS = ['category', 'mount', 'shape', 'finish'] as const;
export type ListField = (typeof LIST_FIELDS)[number];

export const EMPTY_FIXTURE_FILTER: FixtureFilter = {
  category: [],
  mount: [],
  shape: [],
  finish: [],
  query: '',
};

export const useFixtureFilter = create<FixtureFilter>(() => EMPTY_FIXTURE_FILTER);

const { getState, setState } = useFixtureFilter;

/** Адрес раздела с выбранными фильтрами */
export const fixturesHash = ({ query, ...fields }: FixtureFilter) =>
  formatHash(FIXTURES_HASH, { ...fields, q: query ? [query] : [] });

/** Меняет фильтр и адрес. Набор текста в поиске не добавляет шагов кнопке «Назад» */
export function updateFixtureFilter(
  change: Partial<FixtureFilter>,
  mode: 'push' | 'replace' = 'push'
) {
  if (change.finish) forgetFixtureFinishes();
  setState(change);
  if (currentHash() === FIXTURES_HASH) writeHash(fixturesHash(getState()), mode);
}

export const resetFixtureFilter = () => {
  const { category } = getState();
  updateFixtureFilter({ ...EMPTY_FIXTURE_FILTER, category });
};

const idsOf = (options: readonly (readonly [string, string])[]) => options.map(([id]) => id);

/** Фильтр из адреса. Незнакомые значения отбрасываются */
export function readFixtureFilter(params: RouteParams, finishes: string[]): FixtureFilter {
  const pick = (name: ListField, known: string[]) => [
    ...new Set((params[name] ?? []).filter((value) => known.includes(value))),
  ];
  return {
    category: pick('category', idsOf(CATEGORIES)) as FixtureCategory[],
    mount: pick('mount', idsOf(FIXTURE_MOUNTS)),
    shape: pick('shape', idsOf(SHAPES)),
    finish: pick('finish', finishes),
    query: params.q?.join(',') ?? '',
  };
}

export const applyFixtureParams = (params: RouteParams) =>
  setState(readFixtureFilter(params, Object.keys(getCatalog().finishes)));
