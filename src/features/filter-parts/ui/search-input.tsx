import { currentHash, navigate } from '@/shared/lib/hash-route';
import { SearchField } from '@/shared/ui';

import { setFilter, usePartFilter } from '../model/filter-store';
import { PARTS_HASH, partsHash, updateFilter } from '../model/filter-url';

/** Поиск из любого раздела открывает список деталей */
export function SearchInput({ className }: { className?: string }) {
  const query = usePartFilter((state) => state.query);

  const search = (next: string) => {
    if (currentHash() === PARTS_HASH) {
      updateFilter({ query: next }, 'replace');
      return;
    }
    setFilter({ query: next });
    navigate(partsHash(usePartFilter.getState()));
  };

  return (
    <SearchField
      className={className}
      label="Поиск по каталогу"
      placeholder="Артикул или название"
      value={query}
      onChange={search}
    />
  );
}
