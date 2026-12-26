import { create } from 'zustand';

import { groupById } from '@/entities/catalog';
import { persistFields } from '@/shared/lib/saved-state';

export type ModelFilter = 'any' | 'with' | 'without';

/** Группы галочек. Внутри группы подходит любое из отмеченного, пустая группа не ограничивает */
export interface PartFields {
  finish: string[];
  glass: string[];
  mount: string[];
  angle: string[];
  type: string[];
  feature: string[];
}

export type FieldName = keyof PartFields;

export interface PartFilter extends PartFields {
  group: string;
  query: string;
  model: ModelFilter;
}

interface FilterState extends PartFilter {
  /** Сколько плиток показано */
  shown: number;
}

const PAGE_SIZE = 48;

export const FIELD_NAMES: FieldName[] = ['finish', 'glass', 'mount', 'angle', 'type', 'feature'];

const NO_FIELDS: PartFields = {
  finish: [],
  glass: [],
  mount: [],
  angle: [],
  type: [],
  feature: [],
};

export const EMPTY_FILTER: PartFilter = { ...NO_FIELDS, group: 'all', query: '', model: 'any' };

export const usePartFilter = create<FilterState>(() => ({ ...EMPTY_FILTER, shown: PAGE_SIZE }));

const SAVED_MODEL = { any: false, with: true, without: 'no' } as const;

/** Раньше в поле было одно значение, теперь список */
const listField = (key: string) => ({
  key,
  read: (saved: unknown) => [saved].flat().filter(Boolean).map(String),
  write: (values: string[]) => values,
});

persistFields(usePartFilter, {
  group: { key: 'g', read: (id) => groupById(String(id)).id, write: (id) => id },
  query: 'q',
  finish: listField('color'),
  glass: listField('glass'),
  mount: listField('mount'),
  angle: listField('angle'),
  type: listField('type'),
  feature: listField('feat'),
  model: {
    key: 'm3',
    read: (saved) => {
      if (saved === 'no') return 'without';
      return saved ? 'with' : 'any';
    },
    write: (model) => SAVED_MODEL[model],
  },
});

/** Любая смена фильтра возвращает список к началу */
export const setFilter = (change: Partial<PartFilter>) =>
  usePartFilter.setState({ ...change, shown: PAGE_SIZE });

export const showMore = () => usePartFilter.setState(({ shown }) => ({ shown: shown + PAGE_SIZE }));
