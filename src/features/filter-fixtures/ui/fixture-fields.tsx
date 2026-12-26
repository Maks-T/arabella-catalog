import { useCatalog } from '@/entities/catalog';
import { FIXTURE_MOUNTS, SHAPES, useFixtures } from '@/entities/fixture';
import { ColorDot, FilterGroup } from '@/shared/ui';

import { availableValues } from '../lib/filter-fixtures';
import { type ListField, updateFixtureFilter, useFixtureFilter } from '../model/filter-store';

import s from './fixture-fields.module.css';

export function FixtureFields() {
  const { finishes } = useCatalog();
  const fixtures = useFixtures((state) => state.fixtures);
  const filter = useFixtureFilter();
  const available = <T extends readonly [string, unknown]>(
    field: ListField,
    options: readonly T[]
  ) => {
    const values = availableValues(fixtures, filter, field);
    return options.filter(([id]) => values.has(id));
  };
  const colors = Object.entries(finishes).map(
    ([id, [name, color]]) =>
      [
        id,
        <span key={id} className={s.color}>
          <ColorDot color={color} />
          {name}
        </span>,
      ] as const
  );

  return (
    <>
      <FilterGroup
        title="Установка"
        options={available('mount', FIXTURE_MOUNTS)}
        selected={filter.mount}
        onChange={(mount) => updateFixtureFilter({ mount })}
      />
      <FilterGroup
        title="Форма"
        options={available('shape', SHAPES)}
        selected={filter.shape}
        onChange={(shape) => updateFixtureFilter({ shape })}
      />
      <FilterGroup
        title="Цвет металла"
        options={available('finish', colors)}
        selected={filter.finish}
        onChange={(finish) => updateFixtureFilter({ finish })}
      />
    </>
  );
}
