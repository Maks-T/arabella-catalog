import { PART_GROUPS, useCatalog } from '@/entities/catalog';
import { ChipChoice } from '@/shared/ui';

import { usePartFilter } from '../model/filter-store';
import { selectGroup } from '../model/filter-url';

export function GroupChips() {
  const { parts } = useCatalog();
  const { group, query } = usePartFilter();
  return (
    <ChipChoice
      label="Раздел каталога"
      options={PART_GROUPS.map(({ id, title, includes }) => [
        id,
        <>
          {title} <small>{parts.filter(includes).length}</small>
        </>,
      ])}
      // Поиск идёт по всему каталогу, поэтому раздел при нём не отмечен
      value={query ? '' : group}
      onChange={selectGroup}
    />
  );
}
