import { useCatalog } from '@/entities/catalog';
import { FinishDot } from '@/entities/part';
import { FilterGroup } from '@/shared/ui';

import { filterChoices } from '../lib/filter-parts';
import { ANGLES, GLASS, MODELS, MOUNTS } from '../model/field-options';
import { type ModelFilter, usePartFilter } from '../model/filter-store';
import { updateFilter } from '../model/filter-url';

import s from './filter-fields.module.css';

const toOption = (value: string) => [value, value] as const;

export function FilterFields() {
  const catalog = useCatalog();
  const filter = usePartFilter();
  const { types, features } = filterChoices(catalog, filter);
  const finishes = Object.entries(catalog.finishes).map(
    ([id, [name]]) =>
      [
        id,
        <span key={id} className={s.finish}>
          <FinishDot finish={id} />
          {name}
        </span>,
      ] as const
  );

  return (
    <>
      <FilterGroup
        title="Тип"
        options={types.map(toOption)}
        selected={filter.type}
        onChange={(type) => updateFilter({ type })}
      />
      <FilterGroup
        title="Цвет"
        options={finishes}
        selected={filter.finish}
        onChange={(finish) => updateFilter({ finish })}
      />
      <FilterGroup
        title="Толщина стекла"
        options={GLASS}
        selected={filter.glass}
        onChange={(glass) => updateFilter({ glass })}
      />
      <FilterGroup
        title="Соединение"
        options={MOUNTS}
        selected={filter.mount}
        onChange={(mount) => updateFilter({ mount })}
      />
      <FilterGroup
        title="Угол"
        options={ANGLES}
        selected={filter.angle}
        onChange={(angle) => updateFilter({ angle })}
      />
      <FilterGroup
        title="Особенность"
        options={features.map(toOption)}
        selected={filter.feature}
        onChange={(feature) => updateFilter({ feature })}
      />
      <FilterGroup
        title="3D"
        options={MODELS}
        selected={[filter.model]}
        // Галочки исключают друг друга: остаётся последняя
        onChange={(selected) =>
          updateFilter({
            model: (selected.find((id) => id !== filter.model) ?? 'any') as ModelFilter,
          })
        }
      />
    </>
  );
}
