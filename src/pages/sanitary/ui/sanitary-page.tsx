import { useEffect } from 'react';

import { useCatalog } from '@/entities/catalog';
import {
  chooseFixtureFinish,
  ensureFixtures,
  type Fixture,
  FixtureCard,
  fixtureFinish,
  useFixtures,
} from '@/entities/fixture';
import {
  activeFixtureFilters,
  CategoryChips,
  filterFixtures,
  FixtureFields,
  resetFixtureFilter,
  useFixtureFilter,
} from '@/features/filter-fixtures';
import { Button, CardGrid, ColorDots, FilterLayout, Muted, PageHeading } from '@/shared/ui';
import { FixtureDialog } from '@/widgets/fixture-dialog';

import s from './sanitary-page.module.css';

function Tile({ fixture, preferred }: { fixture: Fixture; preferred: string[] }) {
  const { finishes } = useCatalog();
  const finish = useFixtures(({ chosen }) => fixtureFinish(fixture, chosen, preferred));
  return (
    <FixtureCard fixture={fixture} finish={finish}>
      {fixture.finishes.length > 0 && (
        <ColorDots
          colors={fixture.finishes.map((id) => [id, ...finishes[id]])}
          value={finish}
          onChoose={(id) => chooseFixtureFinish(fixture.id, id)}
        />
      )}
    </FixtureCard>
  );
}

function FixtureList({ fixtures }: { fixtures: Fixture[] }) {
  const { finishes } = useCatalog();
  const filter = useFixtureFilter();
  const found = filterFixtures(fixtures, filter);
  return (
    <>
      <CategoryChips />
      <FilterLayout
        filters={<FixtureFields />}
        active={activeFixtureFilters(finishes, filter)}
        onReset={resetFixtureFilter}
        found={
          found.length
            ? `Найдено: ${found.length}`
            : 'Ничего не нашлось. Сбросьте фильтры или измените запрос.'
        }
        submitLabel={found.length ? `Показать ${found.length}` : 'Ничего не нашлось'}
      >
        <CardGrid>
          {found.map((fixture) => (
            <Tile key={fixture.id} fixture={fixture} preferred={filter.finish} />
          ))}
        </CardGrid>
      </FilterLayout>
      <FixtureDialog />
    </>
  );
}

/** «Сантехника»: отдельный каталог, с деталями из PDF не смешивается */
export function SanitaryPage() {
  const { status, fixtures } = useFixtures();
  useEffect(() => void ensureFixtures(), []);

  return (
    <section>
      <div className={s.heading}>
        <PageHeading
          title="Сантехника и аксессуары"
          hint="Типовые модели с обычными размерами, без привязки к бренду."
        />
      </div>
      {status === 'ready' && <FixtureList fixtures={fixtures} />}
      {status === 'loading' && <Muted>Загружаю сантехнику</Muted>}
      {status === 'error' && (
        <div className={s.error}>
          <Muted>Не удалось загрузить сантехнику.</Muted>
          <Button onClick={() => void ensureFixtures()}>Повторить</Button>
        </div>
      )}
    </section>
  );
}
