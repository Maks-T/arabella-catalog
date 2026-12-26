import { SearchField } from '@/shared/ui';

import { updateFixtureFilter, useFixtureFilter } from '../model/filter-store';

export const FixtureSearch = ({ className }: { className?: string }) => (
  <SearchField
    className={className}
    label="Поиск по сантехнике"
    placeholder="Название или размер"
    value={useFixtureFilter((state) => state.query)}
    onChange={(query) => updateFixtureFilter({ query }, 'replace')}
  />
);
