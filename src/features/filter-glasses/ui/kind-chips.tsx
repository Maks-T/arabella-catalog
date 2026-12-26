import { GLASS_KINDS, type GlassKind, GLASSES } from '@/entities/glass';
import { ChipChoice } from '@/shared/ui';

import { filterGlasses, updateGlassFilter, useGlassFilter } from '../model/filter-store';

const ALL = 'all';

const label = (title: string, count: number) => (
  <>
    {title} <small>{count}</small>
  </>
);

/** Вид стекла. В адресе их может быть несколько, тогда ни одна кнопка не отмечена */
export function KindChips() {
  const [only = ALL, ...others] = useGlassFilter((state) => state.kind);
  return (
    <ChipChoice
      label="Вид стекла"
      options={[
        [ALL, label('Все', GLASSES.length)],
        ...GLASS_KINDS.map(
          ([id, title]) => [id, label(title, filterGlasses({ kind: [id] }).length)] as const
        ),
      ]}
      value={others.length ? '' : only}
      onChange={(id) => updateGlassFilter(id === ALL ? [] : [id as GlassKind])}
    />
  );
}
