import { CATEGORIES, type FixtureCategory, useFixtures } from '@/entities/fixture';
import { ChipChoice } from '@/shared/ui';

import { updateFixtureFilter, useFixtureFilter } from '../model/filter-store';

const ALL = 'all';

/** Разделы. В адресе их может быть несколько, тогда ни одна кнопка не отмечена */
export function CategoryChips() {
  const fixtures = useFixtures((state) => state.fixtures);
  const selected = useFixtureFilter((state) => state.category);
  const count = (id: string) => fixtures.filter(({ category }) => category === id).length;
  const [only = ALL, ...others] = selected;

  return (
    <ChipChoice
      label="Раздел сантехники"
      options={[
        [
          ALL,
          <>
            Все <small>{fixtures.length}</small>
          </>,
        ],
        ...CATEGORIES.map(
          ([id, title]) =>
            [
              id,
              <>
                {title} <small>{count(id)}</small>
              </>,
            ] as const
        ),
      ]}
      value={others.length ? '' : only}
      onChange={(id) =>
        updateFixtureFilter({
          category: id === ALL ? [] : [id as FixtureCategory],
          mount: [],
          shape: [],
        })
      }
    />
  );
}
