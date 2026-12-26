import { useConfiguration } from '@/entities/configuration';
import { GlassCard } from '@/entities/glass';
import { filterGlasses, KindChips, useGlassFilter } from '@/features/filter-glasses';
import { CardGrid, PageHeading } from '@/shared/ui';
import { GlassDialog } from '@/widgets/glass-dialog';

import s from './glass-page.module.css';

/** «Стёкла»: виды и цвета, выбранное стекло ставится в душевую */
export function GlassPage() {
  const filter = useGlassFilter();
  const current = useConfiguration((state) => state.glassType);
  return (
    <section>
      <div className={s.heading}>
        <PageHeading
          title="Стёкла и цвета"
          hint="Откройте стекло, выберите толщину и поставьте его в душевую."
        />
      </div>
      <KindChips />
      <CardGrid>
        {filterGlasses(filter).map((glass) => (
          <GlassCard key={glass.id} glass={glass} selected={glass.id === current} />
        ))}
      </CardGrid>
      <GlassDialog />
    </section>
  );
}
